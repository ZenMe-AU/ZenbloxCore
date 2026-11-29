/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { Box, Typography } from "@mui/material";
import type { ReactElement } from "react";
import type { AppContext } from "../../appContext";
import BaseCard from "../../components/BaseCard";
import { PrivAvdDeployContent } from "../../components/PrivAvdDeployCard";
import { PRIVAVD_PAW_DESCRIPTION, PRIVAVD_PAW_RESOURCES } from "./config";
import { usePawDeployV2, type UsePawDeployV2 } from "./usePawDeployV2";

function Intro() {
  return <Typography variant="body1" color="text.secondary" sx={{ lineHeight: 1.7 }}>{PRIVAVD_PAW_DESCRIPTION}</Typography>;
}

function CardContentMain({ baseCardContext, privateContext }: UsePawDeployV2) {
  void baseCardContext;
  const { deployment, variables, selectedEnv, fetchLog } = privateContext;
  const target = variables.target;
  return (
    <PrivAvdDeployContent
      description={PRIVAVD_PAW_DESCRIPTION}
      resources={PRIVAVD_PAW_RESOURCES}
      privAvd={deployment}
      account={target?.account ?? null}
      repoName={target?.repository.name ?? ""}
      selectedEnv={selectedEnv}
      variables={variables}
      fetchLog={fetchLog}
      saveVariable={async (key, value, savedValue) => {
        const api = variables.api;
        if (!api || !target) throw new Error("Connect to GitHub and select an environment before saving variables");
        await (savedValue ? api.updateVariable : api.createVariable)(
          target.account, target.repository.name, key, value, target.environment.name,
        );
      }}
    />
  );
}

function CardEntrypoint(appCtx: AppContext): ReactElement {
  const card = usePawDeployV2(appCtx);
  return (
    <BaseCard baseCardContext={card.baseCardContext} appContext={card.privateContext.appContext} blockedIntro={<Intro />}>
      <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
        <CardContentMain baseCardContext={card.baseCardContext} privateContext={card.privateContext} />
      </Box>
    </BaseCard>
  );
}

export default CardEntrypoint;
