/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ComponentProps } from "react";
import BaseGithubActions from "../../components/baseGithubActions/BaseGithubActions";
import { GA_CLOUDFRONT_STAGE } from "./config";

type Props = Omit<ComponentProps<typeof BaseGithubActions>, "stageDef">;

export default function GaCloudFront(props: Props) {
  return <BaseGithubActions {...props} stageDef={GA_CLOUDFRONT_STAGE} />;
}
