/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Autocomplete, TextField } from "@mui/material";
import type { AdminPair, EntraUser } from "../../api/azureGraph";
import { managerLoop, resolveAdmin, type AdminRow, type ManagerChoice } from "./logic";
import { useUserSearch } from "./useUserSearch";

function managerLabel(m: ManagerChoice, admins: AdminRow[], privileged: boolean): string {
  if (m.kind === "entra") return m.displayName;
  const row = admins.find((o) => o.key === m.key);
  if (!row) return "Removed user";
  const r = resolveAdmin(row);
  return (privileged ? r.privilegedDisplayName : r.displayName.trim()) || "New user";
}

// What an empty pick means: the signed-in user, or this admin's user account. id is the Entra user it is, so it isn't listed twice.
export type ManagerFallback = { label: string; group: string; id?: string };

// The fallback stands in for a null pick.
type Option = ManagerChoice | { kind: "fallback" };
const FALLBACK: Option = { kind: "fallback" };

const sameManager = (a: Option, b: Option) =>
  a.kind === b.kind && (a.kind === "fallback" || (a.kind === "row" ? a.key === (b as typeof a).key : a.id === (b as typeof a).id));

// The fallback, another admin in the list or already in Entra, or an Entra user found by name or UPN, of the same kind (adm_ or not).
export default function ManagerPicker({ label, self, privileged, value, fallback, admins, existing, search, onChange, disabled }: {
  label: string;
  self: string;
  privileged: boolean;
  value: ManagerChoice | null;
  fallback: ManagerFallback | null; // Null until it's known.
  admins: AdminRow[];
  existing: AdminPair[];
  search: (query: string) => Promise<EntraUser[]>;
  onChange: (manager: ManagerChoice | null) => void;
  disabled: boolean;
}) {
  const { setQuery, foundUsers } = useUserSearch(search);
  // An existing admin's account of the same kind.
  const listed = existing.map((x) => (privileged ? x.privileged : x.user)).filter((u) => u.id !== fallback?.id);
  const listedIds = new Set([...listed.map((u) => u.id), ...(fallback?.id ? [fallback.id] : [])]);
  // const above = admins.slice(0, Math.max(0, admins.findIndex((o) => o.key === self))); // Deprecated: the run makes managers first, whatever the order; kept for reference.
  // Any other admin in the list. One who already reports to this one can be picked too, but then the field warns.
  const others = admins.filter((other) => other.key !== self);
  const selfRow = admins.find((admin) => admin.key === self);
  const loop = selfRow ? managerLoop(admins, selfRow) : null;
  const options: Option[] = [
    ...(fallback ? [FALLBACK] : []),
    // ...above.map((o) => ({ kind: "row" as const, key: o.key })), // Deprecated: the run makes managers first, whatever the order; kept for reference.
    ...others.map((other) => ({ kind: "row" as const, key: other.key })),
    ...listed.map(({ id, displayName, userPrincipalName }) => ({ kind: "entra" as const, id, displayName, userPrincipalName })),
    ...foundUsers
      .filter((u) => /^adm_/i.test(u.userPrincipalName) === privileged && !listedIds.has(u.id))
      .map((u) => ({ kind: "entra" as const, ...u })),
  ];
  const inList = (m: Option) => m.kind !== "entra" || listedIds.has(m.id);
  // Keeps a picked Entra user listed after the search results change.
  if (value && !options.some((o) => sameManager(o, value))) options.push(value);
  const text = (m: Option) =>
    m.kind === "fallback" ? (fallback?.label ?? "") : m.kind === "entra" ? `${m.displayName} (${m.userPrincipalName})` : managerLabel(m, admins, privileged);
  return (
    <Autocomplete
      size="small"
      options={options}
      value={value ?? (fallback ? FALLBACK : null)}
      onChange={(_, m) => onChange(m && m.kind !== "fallback" ? m : null)}
      disableClearable={!value} // Clearing goes back to the fallback.
      onInputChange={(_, v, reason) => setQuery(reason === "input" ? v : "")}
      groupBy={(m) => (m.kind === "fallback" ? (fallback?.group ?? "") : inList(m) ? "In this list" : "Entra users")}
      getOptionLabel={text}
      isOptionEqualToValue={sameManager}
      filterOptions={(opts, { inputValue }) => opts.filter((m) => !inList(m) || text(m).toLowerCase().includes(inputValue.trim().toLowerCase()))}
      noOptionsText="Type a name or UPN to search Entra"
      disabled={disabled}
      // renderInput={(params) => <TextField {...params} placeholder="Signed-in user" inputProps={{ ...params.inputProps, "aria-label": label, "data-sensitive": true }} />} // Deprecated: the field now warns about a loop; kept for reference.
      renderInput={(params) => <TextField {...params} placeholder="Signed-in user" error={!!loop} helperText={loop} inputProps={{ ...params.inputProps, "aria-label": label, "data-sensitive": true }} />}
    />
  );
}

// Picks any number of Entra users.
export function MemberPicker({ label, value, signedInUser, search, onChange, disabled }: {
  label: string;
  value: EntraUser[];
  signedInUser: EntraUser | null; // Always offered.
  search: (query: string) => Promise<EntraUser[]>;
  onChange: (users: EntraUser[]) => void;
  disabled: boolean;
}) {
  const { setQuery, foundUsers } = useUserSearch(search);
  const text = (user: EntraUser) => `${user.displayName} (${user.userPrincipalName})`;
  const others = [...value, ...foundUsers.filter((user) => !value.some((picked) => picked.id === user.id))].filter((user) => user.id !== signedInUser?.id);
  return (
    <Autocomplete
      multiple
      size="small"
      options={[...(signedInUser ? [signedInUser] : []), ...others]}
      value={value}
      onChange={(_, users) => onChange(users)}
      onInputChange={(_, text, reason) => setQuery(reason === "input" ? text : "")}
      groupBy={(user) => (user.id === signedInUser?.id ? "Signed-in user" : "Entra users")}
      getOptionLabel={text}
      isOptionEqualToValue={(option, picked) => option.id === picked.id}
      // Entra already matched the found users.
      filterOptions={(shown, { inputValue }) => shown.filter((user) => user.id !== signedInUser?.id || text(user).toLowerCase().includes(inputValue.trim().toLowerCase()))}
      filterSelectedOptions
      noOptionsText="Type a name or UPN to search Entra"
      disabled={disabled}
      renderInput={(params) => <TextField {...params} placeholder="Search Entra users" inputProps={{ ...params.inputProps, "aria-label": label, "data-sensitive": true }} />}
    />
  );
}
