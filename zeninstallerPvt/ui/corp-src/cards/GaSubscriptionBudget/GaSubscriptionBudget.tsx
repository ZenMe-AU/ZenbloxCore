/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import BaseGithubActions, { BaseGithubActionsEntrypointProps } from "../../components/baseGithubActions/BaseGithubActions";
import { GA_SUBSCRIPTION_BUDGET_STAGE } from "./config";

type Props = Omit<BaseGithubActionsEntrypointProps, "stageDef">;

export default function GaSubscriptionBudget(props: Props) {
  return <BaseGithubActions {...props} stageDef={GA_SUBSCRIPTION_BUDGET_STAGE} />;
}
