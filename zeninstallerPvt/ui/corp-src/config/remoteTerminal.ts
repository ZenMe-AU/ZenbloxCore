/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

// Matches SESSION_TTL in the remote-login runner, so both sides expire together.
export const REMOTE_TERMINAL_TTL_SECONDS = 1800;

export const TERMINAL_COLS = 120;
export const TERMINAL_ROWS = 24;

// The runner names the stages; these are what the card shows for them.
const STAGE_LABELS: Record<string, string> = {
  connecting: "Connecting...",
  "azure-login": "Azure Login",
  "aws-login": "AWS Login",
  "terraform-init": "Terraform Init",
  "terraform-plan": "Terraform Plan",
  done: "Complete",
  error: "Error",
};

// An unknown stage shows as itself rather than blank, so a new runner stage is still readable.
export function stageLabel(stage: string): string {
  return STAGE_LABELS[stage] ?? stage;
}
