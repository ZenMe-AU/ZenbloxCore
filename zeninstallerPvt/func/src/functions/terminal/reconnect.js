/**
 * @license SPDX-FileCopyrightText: © 2026 Zenme Pty Ltd <info@zenme.com.au>
 * @license SPDX-License-Identifier: MIT
 */

import { app } from "@azure/functions";
import { requireAuth } from "../../utils/auth.js";
import { corsWrapper } from "../../utils/cors.js";
import { HttpError, MissingParam, logError } from "../../error/index.js";
import { deleteSessionEntity, getTableClient, readSession } from "../../utils/sessionTable.js";
import { getPubSubClient, normalizeTokenResponse } from "../../utils/webPubSub.js";

// For a browser that has only the session id, read from the GitHub run: anyone signed in to this tenant who knows it can join.
// TODO: Merge with negotiate.js, which repeats the expiry check and the URL request.
app.http("reconnect", {
  methods: ["POST"],
  route: "terminal/reconnect",
  authLevel: "anonymous",
  handler: corsWrapper(
    requireAuth({ ms: true })(async (request) => {
      const sessionId = request.query.get("session");

      if (!sessionId) {
        throw MissingParam({ meta: { required: ["session"] } });
      }

      const tableClient = getTableClient();
      const session = await readSession(tableClient, sessionId);

      if (Date.now() > session.expiresAt) {
        // Tell the caller the session expired even if this cleanup fails.
        await deleteSessionEntity(tableClient, sessionId).catch(logError);
        throw new HttpError(410, "Session expired");
      }

      const tokenResponse = await getPubSubClient().getClientAccessToken({
        roles: [`webpubsub.joinLeaveGroup.${sessionId}`, `webpubsub.sendToGroup.${sessionId}`],
        expiresInMinutes: 30,
      });

      return { jsonBody: { url: normalizeTokenResponse(tokenResponse) } };
    })
  ),
});
