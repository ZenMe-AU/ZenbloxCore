/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// The reads and each item's change. No React.

import { closeHost, connectHost, listBreakGlassAccounts, listEnabledPolicyIds, readAlert, readAuthorizationPolicy, readHost, readSecurityDefaults, turnOffSecurityDefaults, turnOnPolicy, updateAuthorizationPolicy, writeAlert, type AlertCall, type AzureCall } from "./api";
import { HOST_KEYS, type Names } from "./config";
import { NO_BREAK_GLASS, alertQuery, friendlyError, newCorrelationId, restrict, type LockAction, type LockItem, type Operation, type Tenant } from "./logic";

export type Target = Omit<AzureCall, "correlationId" | "hostPool"> & { coreGroup: string; names: Names | null }; // Null while the hosts can't be locked.

async function explain<Result>(operation: Operation, correlationId: string, work: () => Promise<Result>): Promise<Result> {
  try {
    return await work();
  } catch (error) {
    throw friendlyError(error, operation, correlationId);
  }
}

type Call = AzureCall & AlertCall;

async function readSavedAlert(call: Call): Promise<Tenant["alert"]> {
  if (!call.coreGroup) return "no-core-group";
  try {
    return await readAlert(call);
  } catch (error) {
    // The rest of the list doesn't need it.
    friendlyError(error, "alert", call.correlationId);
    return "unread";
  }
}

async function read(call: Call, names: Names | null): Promise<Tenant> {
  const [[securityDefaultsOn, enabledPolicyIds, authorization, breakGlass], hosts, alert] = await Promise.all([
    explain("read", call.correlationId, () => Promise.all([readSecurityDefaults(call), listEnabledPolicyIds(call), readAuthorizationPolicy(call), listBreakGlassAccounts(call)])),
    explain("readHosts", call.correlationId, () => Promise.all(names ? HOST_KEYS.map((key) => readHost(call, key, names[key])) : [])),
    readSavedAlert(call),
  ]);
  return { securityDefaultsOn, enabledPolicyIds, authorization, breakGlass, hosts, alert };
}

const newCall = ({ names, ...identity }: Target): Call => ({ ...identity, hostPool: names?.hostPool ?? "", correlationId: newCorrelationId() });

export const readTenant = (target: Target) => read(newCall(target), target.names);

// What an item changed, to put on top of any read.
export type Change = (tenant: Tenant) => Tenant;

export type LockRun = {
  target: Target;
  itemKey: string;
  // The checklist for what was just read; what is ticked may be out of date.
  itemsOf: (tenant: Tenant) => LockItem[];
  // Adds what other items changed since the read began.
  catchUp: Change;
  onRead: (tenant: Tenant) => void;
};

// Does one item and returns its change.
export async function lock({ target, itemKey, itemsOf, catchUp, onRead }: LockRun): Promise<Change> {
  const call = newCall(target);
  const tenant = catchUp(await read(call, target.names));
  onRead(tenant);
  if (!tenant.breakGlass.length) throw new Error(NO_BREAK_GLASS);
  const item = itemsOf(tenant).find(({ key }) => key === itemKey);
  if (!item) throw new Error("This item is no longer on the list. Refresh it.");
  if (item.locked) return (current) => current;
  if (item.waitsFor) throw new Error(item.waitsFor);
  return explain(item.action.type, call.correlationId, () => apply(call, tenant, item.action));
}

async function apply(call: Call, tenant: Tenant, action: LockAction): Promise<Change> {
  switch (action.type) {
    case "restrict":
      await updateAuthorizationPolicy(call, restrict(tenant.authorization, action.setting));
      return (current) => ({ ...current, authorization: restrict(current.authorization, action.setting) });
    case "defaults":
      await turnOffSecurityDefaults(call);
      return (current) => ({ ...current, securityDefaultsOn: false });
    case "alert": {
      const alert = { query: alertQuery(tenant.breakGlass), recipients: action.recipients };
      await writeAlert(call, alert);
      return (current) => ({ ...current, alert: { ...alert, enabled: true } });
    }
    case "policy":
      await turnOnPolicy(call, action.id);
      return (current) => ({ ...current, enabledPolicyIds: [...current.enabledPolicyIds, action.id] });
    case "connect":
    case "close": {
      await (action.type === "connect" ? connectHost : closeHost)(call, tenant.hosts.find(({ key }) => key === action.host)!);
      const done = action.type === "connect" ? { connected: true } : { closed: true };
      return (current) => ({ ...current, hosts: current.hosts.map((host) => (host.key === action.host ? { ...host, ...done } : host)) });
    }
  }
}

// These share one policy or one subnet, so writing at once would clash.
const IN_TURN: readonly LockAction["type"][] = ["restrict", "connect"];

// The items being done together.
export type Batch = {
  running: Set<string>;
  changes: Change[]; // Finished while others still run.
  turns: Partial<Record<LockAction["type"], Promise<unknown>>>; // The last one queued.
};

export const newBatch = (): Batch => ({ running: new Set(), changes: [], turns: {} });

export const catchUpWith = ({ changes }: Batch): Change => (tenant) => changes.reduce((current, change) => change(current), tenant);

export async function lockInBatch(batch: Batch, type: LockAction["type"], run: Omit<LockRun, "catchUp">): Promise<Change> {
  const work = async () => {
    const change = await lock({ ...run, catchUp: catchUpWith(batch) });
    batch.changes.push(change);
    return change;
  };
  batch.running.add(run.itemKey);
  try {
    if (!IN_TURN.includes(type)) return await work();
    const turn = (batch.turns[type] ?? Promise.resolve()).then(work);
    batch.turns[type] = turn.catch(() => undefined); // A failure doesn't stop the next.
    return await turn;
  } finally {
    batch.running.delete(run.itemKey);
    if (!batch.running.size) batch.changes = [];
  }
}
