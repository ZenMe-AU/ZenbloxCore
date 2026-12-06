/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ReactElement } from "react";
import BaseGithubActions, { type CardEntrypointProps } from "../../components/baseGithubActions/BaseGithubActions";
import { GA_CLOUDFRONT_STAGE } from "./config";

function CardEntrypoint({ appCtx }: CardEntrypointProps): ReactElement {
  return <BaseGithubActions appCtx={appCtx} stageDef={GA_CLOUDFRONT_STAGE} />;
}

export default CardEntrypoint;
