/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useCallback, useEffect, useLayoutEffect, useReducer, useRef, useState } from "react";
import { Terminal } from "@xterm/xterm";
import { triggerRemoteLogin } from "../baseGithubActions/api";
import { deleteSession, fetchRunSession, negotiateSession, reconnectSession, registerSession } from "./api";
import type { GithubSession } from "../baseGithubActions/api";
import type { AzureTokenGetter } from "../../auth/msal";
import { TERMINAL_COLS, TERMINAL_ROWS } from "../../config/remoteTerminal";
import { createSessionCredentials, parseSocketEvent, parseWebPubSubUrl } from "../../logic/remoteTerminal";
import type { RunnerMessage } from "../../logic/remoteTerminal";
import { hasEnded, initialState, reducer, type State, type TerminalError } from "./stateMachine";
import type { Account, GhEnv } from "../baseGithubActions/types";

const MAX_RECONNECT_ATTEMPTS = 10;
const RECONNECT_BASE_MS = 1000;
const RECONNECT_MAX_MS = 10000;
const FIND_SESSION_MS = 10_000;

// accessToken is null for a session this browser joined rather than started.
type Session = { sessionId: string; accessToken: string | null; apiUrl: string; getAzureToken?: AzureTokenGetter };

export interface UseRemoteTerminal extends State {
  terminal: Terminal | null;
  canStop: boolean;
  start: (isCurrent?: () => boolean, onDispatched?: (runId: string | null) => void) => Promise<boolean>;
  stop: () => void;
  clear: () => void; // Removes an ended session's transcript; a session still starting or running is kept.
  resize: (cols: number, rows: number) => void;
  sendInput: (text: string) => boolean;
}

export function useRemoteTerminal(opts: {
  apiUrl: string | undefined;
  account: Account | null;
  repoName: string;
  workflowId: string;
  dir: string;
  planRunId: string | undefined;
  selectedEnv: GhEnv | null;
  activeRunId?: string | null; // An unfinished deploy run; its terminal is joined when none is open here.
  githubSession?: GithubSession | null;
  getAzureToken?: AzureTokenGetter; // The relay checks the Microsoft identity; called per request, so reconnects hours later get a live token.
}): UseRemoteTerminal {
  const optsRef = useRef(opts);
  useLayoutEffect(() => {
    optsRef.current = opts;
  });

  const [terminal, setTerminal] = useState<Terminal | null>(null);
  const [state, dispatch] = useReducer(reducer, initialState);

  const termRef = useRef<Terminal | null>(null);
  const outputSeenRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);
  const credsRef = useRef<Session | null>(null);
  const stoppedRef = useRef(true);
  const joinedRef = useRef(false);
  const answeredRef = useRef(false); // The runner has sent something to this browser.
  const attemptsRef = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const connectRef = useRef<() => Promise<void>>(async () => {});

  const sendToGroup = useCallback((payload: object) => {
    const ws = wsRef.current;
    const creds = credsRef.current;
    if (!ws || !creds || ws.readyState !== WebSocket.OPEN || !joinedRef.current) return false;
    ws.send(
      JSON.stringify({
        type: "sendToGroup",
        group: creds.sessionId,
        dataType: "text",
        noEcho: true,
        data: JSON.stringify(payload),
      })
    );
    return true;
  }, []);

  const resize = useCallback((cols: number, rows: number) => sendToGroup({ type: "resize", cols, rows }), [sendToGroup]);
  const sendInput = useCallback((text: string) => {
    if (state.status !== "connected" || !state.runnerJoined) return false;
    try {
      return sendToGroup({ type: "input", data: `${text}\r` });
    } catch {
      return false;
    }
  }, [sendToGroup, state.status, state.runnerJoined]);

  const closeSocket = useCallback((delayMs = 0) => {
    const ws = wsRef.current;
    wsRef.current = null;
    if (!ws) return;
    ws.onmessage = null;
    ws.onerror = null;
    ws.onclose = null;
    if (delayMs > 0) setTimeout(() => ws.close(), delayMs);
    else ws.close();
  }, []);

  // Shared by every exit: stop reconnecting, drop the socket, and forget the session server-side unless it can still be joined.
  const disconnect = useCallback(
    (closeDelayMs: number, forget = true) => {
      stoppedRef.current = true;
      joinedRef.current = false;
      attemptsRef.current = 0;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      reconnectTimer.current = null;
      closeSocket(closeDelayMs);
      const creds = credsRef.current;
      credsRef.current = null;
      if (creds && forget) void deleteSession(creds.apiUrl, creds.sessionId, creds.getAzureToken);
    },
    [closeSocket]
  );

  // A closed session's terminal is a transcript, not a prompt.
  const freezeTerminal = () => {
    const term = termRef.current;
    if (!term) return;
    term.options.cursorBlink = false;
    term.options.disableStdin = true;
  };

  // Any failure that ends the session: hang up, keeping the transcript and the reason on screen.
  const fail = useCallback((error: TerminalError) => {
    console.error("Remote terminal session failed:", error);
    disconnect(0, !!credsRef.current?.accessToken);
    freezeTerminal();
    dispatch({ type: "fail", error });
  }, [disconnect]);

  /*
   * Full teardown, including the xterm instance. Only for the two cases where this session is
   * genuinely being replaced or thrown away — a new start(), or the card unmounting — since
   * leaving a Terminal behind either way would leak it. Only the browser that started a session deletes it.
   */
  const teardown = useCallback((forget = true) => {
    disconnect(0, forget && !!credsRef.current?.accessToken);
    termRef.current?.dispose();
    termRef.current = null;
    outputSeenRef.current = false;
    setTerminal(null);
    dispatch({ type: "reset" });
  }, [disconnect]);

  /*
   * The End session button. Hangs up but leaves the transcript on screen — the output is the record
   * of what happened. The terminal stays mounted and read-only.
   */
  const stop = useCallback(() => {
    if (stoppedRef.current) return;
    sendToGroup({ type: "endSession" });
    // Delayed so the frame above leaves before the socket does.
    disconnect(250);
    freezeTerminal();
    dispatch({ type: "stop" });
  }, [disconnect, sendToGroup]);

  // A joined session is only left, since the browser that started it may still be using it.
  useEffect(() => {
    if (credsRef.current && !credsRef.current.accessToken) teardown();
    else stop();
  }, [stop, teardown, opts.githubSession, opts.account?.id, opts.repoName, opts.selectedEnv?.id, opts.apiUrl]);

  const ended = hasEnded(state);
  // A session that has ended (closed or failed) is thrown away, so a refresh doesn't leave its transcript behind.
  const clear = useCallback(() => {
    if (ended) teardown();
  }, [ended, teardown]);

  const handleRunnerMessage = (message: RunnerMessage) => {
    const ending = message.type === "sessionClosed" || message.type === "endSession";
    answeredRef.current = true;
    if (message.type === "terminal" && message.data) {
      const term = termRef.current;
      term?.write(message.data, () => {
        if (termRef.current !== term || outputSeenRef.current) return;
        const buffer = term.buffer.active;
        for (let index = 0; index < buffer.length; index++) {
          if (buffer.getLine(index)?.translateToString(true).trim()) {
            outputSeenRef.current = true;
            dispatch({ type: "output" });
            break;
          }
        }
      });
    }
    if (message.type === "stage" && !["connecting", "azure-login", "aws-login", "terraform-init", "terraform-plan", "done", "error"].includes(message.stage)) {
      console.warn("Unknown remote terminal stage received.");
    }
    if (message.type === "loginFailed" || message.type === "terraformFailed") {
      console.error("Remote terminal runner failed:", { kind: message.type, exitCode: message.exitCode });
    }
    if (ending) {
      disconnect(0);
      freezeTerminal();
    }
    dispatch({ type: "runner-message", message });
  };

  const scheduleReconnect = () => {
    if (stoppedRef.current) return;
    if (attemptsRef.current >= MAX_RECONNECT_ATTEMPTS) {
      fail({ kind: "connection-lost" });
      return;
    }
    attemptsRef.current += 1;
    dispatch({ type: "connection-lost" });
    const delay = Math.min(RECONNECT_BASE_MS * attemptsRef.current, RECONNECT_MAX_MS);
    reconnectTimer.current = setTimeout(() => void connectRef.current(), delay);
  };

  const connect = async () => {
    const creds = credsRef.current;
    if (!creds || stoppedRef.current) return;

    dispatch({ type: "negotiate" });
    const { sessionId, accessToken } = creds;
    let clientUrl: string | null;
    try {
      clientUrl = accessToken
        ? await negotiateSession(creds.apiUrl, { sessionId, accessToken }, creds.getAzureToken)
        : await reconnectSession(creds.apiUrl, sessionId, creds.getAzureToken);
    } catch (e) {
      console.error("Failed to negotiate the terminal session:", e);
      if (credsRef.current === creds) scheduleReconnect();
      return;
    }
    if (stoppedRef.current || credsRef.current !== creds) return;

    if (clientUrl === null) {
      teardown();
      return;
    }
    const webPubSubUrl = parseWebPubSubUrl(clientUrl);
    if (!webPubSubUrl) {
      fail({ kind: "invalid-relay-url" });
      return;
    }

    dispatch({ type: "connect" });
    const ws = new WebSocket(webPubSubUrl, "json.webpubsub.azure.v1");
    wsRef.current = ws;
    joinedRef.current = false;

    ws.onmessage = (event) => {
      const parsed = parseSocketEvent(String(event.data), creds.sessionId);
      if (!parsed) return;
      if (parsed.kind === "connected") {
        ws.send(JSON.stringify({ type: "joinGroup", group: creds.sessionId, ackId: 1 }));
        return;
      }
      if (parsed.kind === "ack") {
        if (!parsed.success) {
          fail({ kind: "join-failed" });
          return;
        }
        joinedRef.current = true;
        attemptsRef.current = 0;
        dispatch({ type: "joined" });
        const term = termRef.current;
        sendToGroup({ type: "resize", cols: term?.cols ?? TERMINAL_COLS, rows: term?.rows ?? TERMINAL_ROWS });
        return;
      }
      handleRunnerMessage(parsed.message);
    };

    ws.onerror = () => {
      console.error("Terminal connection error");
      dispatch({ type: "connection-error" });
    };
    ws.onclose = () => {
      joinedRef.current = false;
      if (wsRef.current === ws) wsRef.current = null;
      scheduleReconnect();
    };
  };
  useLayoutEffect(() => {
    connectRef.current = connect;
  });

  // Opens this browser's side of a session; the caller connects it.
  const open = useCallback((session: Session) => {
    termRef.current = new Terminal({
      cols: TERMINAL_COLS,
      rows: TERMINAL_ROWS,
      cursorBlink: false,
      disableStdin: true,
      scrollback: 5000,
    });
    credsRef.current = session;
    setTerminal(termRef.current);
    stoppedRef.current = false;
    answeredRef.current = false;
  }, []);

  const activeRunId = opts.activeRunId;
  useEffect(() => {
    const { apiUrl, account, repoName, selectedEnv, githubSession, getAzureToken } = optsRef.current;
    if (!activeRunId || !apiUrl?.trim() || !account || !repoName || !selectedEnv || !githubSession) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A session already open here, or an ended one's transcript, is left alone.
    const busy = () => cancelled || !stoppedRef.current || !!termRef.current;
    const find = async () => {
      if (busy()) return;
      try {
        const found = await fetchRunSession(githubSession.token.reveal(), account, repoName, activeRunId);
        if (busy()) return;
        if (found.status === "pending") timer = setTimeout(() => void find(), FIND_SESSION_MS);
        if (found.status !== "found") return;
        open({ sessionId: found.sessionId, accessToken: null, apiUrl, getAzureToken });
        dispatch({ type: "rejoin", sessionId: found.sessionId });
        await connectRef.current();
      } catch (error) {
        console.warn("Couldn't look for the running deploy's terminal:", error);
      }
    };
    void find();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      if (!answeredRef.current && credsRef.current && !credsRef.current.accessToken) teardown();
    };
  }, [activeRunId, open, teardown, opts.githubSession, opts.account?.id, opts.repoName, opts.selectedEnv?.id, opts.apiUrl]);

  const start = useCallback(async (isCurrent: () => boolean = () => true, onDispatched?: (runId: string | null) => void): Promise<boolean> => {
    const { apiUrl, account, repoName, workflowId, dir, planRunId, selectedEnv, githubSession, getAzureToken } = optsRef.current;
    if (!account || !repoName || !selectedEnv) return false;

    teardown();
    if (!apiUrl?.trim()) {
      console.error("Failed to start the remote login session: Core Infra API URL is unavailable.");
      dispatch({ type: "fail", error: { kind: "api-url-unavailable" } });
      return false;
    }
    const creds = { ...createSessionCredentials(), apiUrl, getAzureToken };
    dispatch({ type: "start", sessionId: creds.sessionId });

    open(creds);

    try {
      await registerSession(creds.apiUrl, creds, creds.getAzureToken);
      if (credsRef.current !== creds || stoppedRef.current || !isCurrent()) {
        if (credsRef.current === creds) stop();
        else await deleteSession(creds.apiUrl, creds.sessionId, creds.getAzureToken);
        return false;
      }
      dispatch({ type: "registered" });
      const runId = await triggerRemoteLogin(account, repoName, {
        workflowId,
        githubEnvName: selectedEnv.name,
        ref: selectedEnv.name,
        sessionId: creds.sessionId,
        dir,
        planRunId,
      }, githubSession);
      onDispatched?.(runId);
    } catch (e) {
      console.error("Failed to start the remote login session:", e);
      if (credsRef.current !== creds || stoppedRef.current) return false;
      fail({ kind: "start-failed" });
      return false;
    }

    if (credsRef.current !== creds || stoppedRef.current) return false;
    await connectRef.current();
    return true;
  }, [fail, open, stop, teardown]);

  // The session is kept, so its run can be joined again when the card comes back.
  useEffect(() => () => teardown(false), [teardown]);

  const canStop = !!terminal && state.status !== "idle" && state.status !== "closed" && state.status !== "error";
  return { ...state, terminal, canStop, start, stop, clear, resize, sendInput };
}
