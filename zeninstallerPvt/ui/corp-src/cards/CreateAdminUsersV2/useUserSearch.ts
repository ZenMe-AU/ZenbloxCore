/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { useEffect, useState } from "react";
import type { EntraUser } from "../../api/azureGraph";

// The Entra users matching what was typed, looked up once typing pauses; none until two characters are typed.
export function useUserSearch(search: (query: string) => Promise<EntraUser[]>) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; users: EntraUser[] }>({ query: "", users: [] });
  const typed = query.trim();
  useEffect(() => {
    if (typed.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => search(typed).then((users) => !cancelled && setFound({ query: typed, users }), () => !cancelled && setFound({ query: typed, users: [] })), 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [typed, search]);
  return { setQuery, foundUsers: typed.length >= 2 && found.query === typed ? found.users : [] };
}
