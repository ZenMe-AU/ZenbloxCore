/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import type { ComponentProps } from "react";
import BaseGithubActions from "../../components/baseGithubActions/BaseGithubActions";
import { GA_SUBSCRIPTION_BUDGET_STAGE } from "./config";

type Props = Omit<ComponentProps<typeof BaseGithubActions>, "stageDef">;

export default function GaSubscriptionBudget(props: Props) {
  return <BaseGithubActions {...props} stageDef={GA_SUBSCRIPTION_BUDGET_STAGE} />;
}
