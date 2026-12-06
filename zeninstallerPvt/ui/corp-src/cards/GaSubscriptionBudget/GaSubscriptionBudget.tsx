/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import BaseGithubActions, { type BaseGithubActionsEntrypointProps } from "../../components/baseGithubActions/BaseGithubActions";

type Props = BaseGithubActionsEntrypointProps;

export default function GaSubscriptionBudget(props: Props) {
  return <BaseGithubActions {...props} />;
}
