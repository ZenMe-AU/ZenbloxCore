/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ReactElement } from "react";
import BaseGithubActions, { type CardEntrypointProps } from "../../components/baseGithubActions/BaseGithubActions";
import { GA_CLOUDFRONT_DEFINITION } from "./config";

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  return <BaseGithubActions appCtx={appCtx} cardDef={GA_CLOUDFRONT_DEFINITION} />;
}

export default CardEntrypoint;
