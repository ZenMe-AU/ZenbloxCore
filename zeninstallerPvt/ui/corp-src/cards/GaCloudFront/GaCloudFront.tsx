/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import BaseGithubActions, { BaseGithubActionsEntrypointProps } from "../../components/baseGithubActions/BaseGithubActions";
import { GA_CLOUDFRONT_STAGE } from "./config";

type Props = Omit<BaseGithubActionsEntrypointProps, "stageDef">;

export default function GaCloudFront(props: Props) {
  return <BaseGithubActions {...props} stageDef={GA_CLOUDFRONT_STAGE} />;
}
