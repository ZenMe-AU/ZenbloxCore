/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ReactNode } from "react";
import { Link } from "@mui/material";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";

type Props = {
  href: string;
  label: string;
  children: ReactNode;
};

export default function ExternalLink({ href, label, children }: Props) {
  return (
    <Link href={href} target="_blank" rel="noopener noreferrer" aria-label={`${label} (opens in new tab)`}>
      {children}
      <OpenInNewIcon aria-hidden="true" sx={{ typography: "caption", ml: 0.25, verticalAlign: "text-bottom", fontSize: "inherit" }} />
    </Link>
  );
}