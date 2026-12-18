import { createGoogleOAuthClient } from "../config/googleOAuth";
import Integration from "../models/integration.model";

import { decrypt } from "../utils/encrypt-decrypt";

async function getAuthorizedEmailClient(userId) {
  if (!userId) {
    throw new Error("userId is required to access Gmail");
  }

  const connection = await Integration.findOne({
    userId,
    provider: "google",
  }).select("+tokens.accessToken +tokens.refreshToken +tokens.expiresAt");

  if (!connection) {
    throw new Error("No connected Google integration found for this user");
  }

  const accessToken = connection.tokens.accessToken
    ? decrypt(connection.tokens.accessToken)
    : undefined;
  const refreshToken = connection.tokens.refreshToken
    ? decrypt(connection.tokens.refreshToken)
    : undefined;

  if (!accessToken || !refreshToken) {
    throw new Error(
      "Missing access or refresh token. Please reconnect Google integration.",
    );
  }

  const oauthClient = createGoogleOAuthClient();
  oauthClient.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: connection.tokens.expiresAt
      ? new Date(connection.tokens.expiresAt).getTime()
      : undefined,
  });
}
