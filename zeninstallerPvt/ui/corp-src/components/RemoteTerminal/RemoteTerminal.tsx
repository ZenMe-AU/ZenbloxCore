/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { Box, Button, IconButton, Menu, MenuItem, TextField, Typography } from "@mui/material";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import { FitAddon } from "@xterm/addon-fit";
import { WebLinksAddon } from "@xterm/addon-web-links";
import { useColorScheme, useTheme } from "@mui/material/styles";
import type { Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import type { UseRemoteTerminal } from "./useRemoteTerminal";

function TerminalInput({ session }: { session: UseRemoteTerminal }) {
  const [text, setText] = useState("");
  const [history, setHistory] = useState<string[]>([]);
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [failed, setFailed] = useState(false);
  const enabled = session.status === "connected" && session.runnerJoined;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!enabled) return;
    if (!session.sendInput(text)) {
      setFailed(true);
      return;
    }
    if (text) setHistory((previous) => [text, ...previous]);
    setText("");
    setFailed(false);
  };

  return (
    <Box component="form" onSubmit={submit} data-sensitive="true" sx={{ display: "flex", alignItems: "center", flexWrap: "wrap", gap: 0.5, flex: "1 1 260px", minWidth: 0 }}>
      <TextField
        label="Message to terminal"
        size="small"
        value={text}
        onChange={(event) => setText(event.target.value)}
        disabled={!enabled}
        autoComplete="off"
        sx={{ flex: "1 1 120px", minWidth: 0 }}
      />
      <IconButton
        aria-label="Previous terminal inputs"
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor) && enabled}
        disabled={!enabled || history.length === 0}
        onClick={(event) => setAnchor(event.currentTarget)}
        size="small"
      >
        <ArrowDropDownIcon />
      </IconButton>
      <Menu anchorEl={anchor} open={Boolean(anchor) && enabled} onClose={() => setAnchor(null)} data-sensitive="true">
        {history.map((item, index) => (
          <MenuItem key={index} sx={{ whiteSpace: "normal", overflowWrap: "anywhere" }} onClick={() => { setText(item); setAnchor(null); }}>{item}</MenuItem>
        ))}
      </Menu>
      <Button type="submit" size="small" variant="outlined" disabled={!enabled}>Send</Button>
      {failed && <Typography role="alert" color="error">Unable to send terminal input. Try again when connected.</Typography>}
    </Box>
  );
}

function SignInCode({ code }: { code?: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    if (!code) return;
    navigator.clipboard
      ?.writeText(code)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  };

  if (!code) return null;

  return (
    <>
      <Typography component="code" variant="technicalBody" color="text.primary" sx={{ px: 1.5, py: 0.5 }}>
        {code}
      </Typography>
      <Button variant="outlined" aria-label="Copy sign-in code" onClick={handleCopy} size="small">
        {copied ? "Copied!" : "Copy"}
      </Button>
    </>
  );
}

function AzureDeviceCodePanel({ url, code }: { url: string; code?: string }) {
  return (
    <Box component="section" aria-label="Azure device code login" sx={{ flex: "1 1 300px", minWidth: 0, px: 1.5, py: 1.25, textAlign: "center" }}>
      <Typography variant="sectionLabel" color="primary" sx={{ mb: 1 }}>Azure Device Code Login</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        Enter the code on the Microsoft page — it cannot be pre-filled from the link.
      </Typography>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1, flexWrap: "wrap" }}>
        <SignInCode code={code} />
        <Button href={url} target="_blank" rel="noopener noreferrer" aria-label="Open Microsoft device login (opens in new tab)" size="small" variant="contained" endIcon={<OpenInNewIcon />}>
          Open Microsoft Device Login
        </Button>
      </Box>
    </Box>
  );
}

function AwsSignInPanel({ url, code }: { url: string; code?: string }) {
  return (
    <Box component="section" aria-label="AWS console sign-in" sx={{ flex: "1 1 300px", minWidth: 0, px: 1.5, py: 1.25, textAlign: "center" }}>
      <Typography variant="sectionLabel" color="primary" sx={{ mb: 1 }}>AWS Console Sign-In</Typography>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1, flexWrap: "wrap" }}>
        <SignInCode code={code} />
        <Button href={url} target="_blank" rel="noopener noreferrer" aria-label="Open AWS sign-in (opens in new tab)" size="small" variant="contained" endIcon={<OpenInNewIcon />}>
          Open AWS Sign-In
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
        Sign in, then paste the authorization code it gives you into the terminal input.
      </Typography>
    </Box>
  );
}

export default function RemoteTerminal({ session }: { session: UseRemoteTerminal }) {
  const { terminal, resize } = session;
  const hasContent = session.hasOutput || !!session.deviceCode;
  const theme = useTheme();
  const { mode, systemMode } = useColorScheme();
  const terminalMode = (mode === "system" ? systemMode : mode)
    ?? (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fittedRef = useRef<{ terminal: Terminal; fit: FitAddon } | null>(null);
  const refitRef = useRef<(() => void) | null>(null);

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || !terminal) return;
    if (fittedRef.current?.terminal !== terminal) {
      const fit = new FitAddon();
      terminal.loadAddon(fit);
      terminal.loadAddon(new WebLinksAddon());
      fittedRef.current = { terminal, fit };
    }
    if (terminal.element) el.appendChild(terminal.element);
    else terminal.open(el);
    const refit = () => refitRef.current?.();
    const observer = new ResizeObserver(refit);
    observer.observe(el);
    window.addEventListener("resize", refit);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", refit);
    };
  }, [terminal, resize, session.hasOutput]);

  useLayoutEffect(() => {
    const el = containerRef.current;
    const fitted = fittedRef.current;
    if (!el || !terminal || fitted?.terminal !== terminal) return;
    const palette = theme.colorSchemes[terminalMode]?.palette ?? theme.palette;
    const tone = terminalMode === "dark" ? "main" : "dark";
    const brightTone = terminalMode === "dark" ? "light" : "main";
    const refit = () => {
      const style = getComputedStyle(el);
      const fontSize = parseFloat(style.fontSize);
      fitted.terminal.options = {
        fontFamily: style.fontFamily,
        fontSize,
        lineHeight: parseFloat(style.lineHeight) / fontSize,
        fontWeight: Number(style.fontWeight),
        minimumContrastRatio: 4.5,
        theme: {
          background: palette.background.paper,
          foreground: palette.text.primary,
          cursor: palette.primary.main,
          cursorAccent: palette.background.paper,
          selectionBackground: palette.primary.main,
          selectionInactiveBackground: palette.primary.main,
          selectionForeground: palette.primary.contrastText,
          black: palette.common.black,
          red: palette.error[tone],
          green: palette.success[tone],
          yellow: palette.warning[tone],
          blue: palette.primary[tone],
          white: palette.common.white,
          brightBlack: palette.text.secondary,
          brightRed: palette.error[brightTone],
          brightGreen: palette.success[brightTone],
          brightYellow: palette.warning[brightTone],
          brightBlue: palette.primary[brightTone],
          brightWhite: palette.text.heading,
        },
      };
      fitted.fit.fit();
      resize(terminal.cols, terminal.rows);
    };
    refitRef.current = refit;
    refit();
    return () => { refitRef.current = null; };
  }, [terminal, terminalMode, theme, resize, session.hasOutput]);

  if (!terminal || !hasContent) return null;

  return (
    <Box
      className="remote-terminal"
      border={1}
      borderColor="divider"
      borderRadius={1}
      bgcolor="background.paper"
      sx={{ overflow: "hidden", minWidth: 0 }}
    >
      {session.deviceCode && (
        <Box bgcolor="background.default" borderBottom={1} borderColor="divider" sx={{ display: "flex", flexWrap: "wrap" }}>
          {session.deviceCode.cloud === "azure" && <AzureDeviceCodePanel url={session.deviceCode.url} code={session.deviceCode.code} />}
          {session.deviceCode.cloud === "aws" && (
            <>
              <AwsSignInPanel url={session.deviceCode.url} code={session.deviceCode.code} />
              <Box component="section" aria-label="Terminal input" sx={{ flex: "1 1 300px", minWidth: 0, px: 1.5, py: 1.25 }}>
                <Typography variant="sectionLabel" color="primary" sx={{ mb: 1 }}>Terminal Input</Typography>
                <TerminalInput key={`${session.sessionId}:${session.status === "closed" || session.status === "error"}`} session={session} />
              </Box>
            </>
          )}
        </Box>
      )}
      {session.hasOutput && (
        <Typography component="div" variant="technicalBody" color="text.primary" ref={containerRef} sx={{ height: "18rem", p: 0.75 }} />
      )}
    </Box>
  );
}
