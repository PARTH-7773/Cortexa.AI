import { google } from "googleapis";
import { createGoogleOAuthClient } from "../config/googleOAuth.js";
import Integration from "../models/integration.model.js";
import { decrypt, encrypt } from "../utils/encrypt-decrypt.js";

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

  oauthClient.on("tokens", async (tokens) => {
    try {
      const update = {};
      if (tokens.access_token) {
        update["tokens.accessToken"] = encrypt(tokens.access_token);
      }
      if (tokens.refresh_token) {
        update["tokens.refreshToken"] = encrypt(tokens.refresh_token);
      }
      if (tokens.expiry_date) {
        update["tokens.expiresAt"] = new Date(tokens.expiry_date);
      }
      if (Object.keys(update).length > 0) {
        await Integration.updateOne({ _id: connection._id }, { $set: update });
      }
    } catch (persistErr) {
      console.error(
        "[gmail.service] Failed to persist refreshed tokens:",
        persistErr.message,
      );
    }
  });

  return {
    gmail: google.gmail({ version: "v1", auth: oauthClient }),
    senderEmail: connection?.account?.email,
  };
}
