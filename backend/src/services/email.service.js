import { google } from "googleapis";
import { createGoogleOAuthClient } from "../config/googleOAuth.js";
import Integration from "../models/integration.model.js";
import { decrypt, encrypt } from "../utils/encrypt-decrypt.js";

function encodeBase64Url(input) {
  return Buffer.from(input, "utf8")
    .toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function buildRawEmail({ from, to, subject, text }) {
  const safeSubject = subject.replace(/[\r\n]+/g, " ").trim();
  const headers = [
    ...(from ? [`From: ${from}`] : []),
    `To: ${to}`,
    `Subject: ${safeSubject}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: 8bit",
  ];

  return encodeBase64Url(`${headers.join("\r\n")}\r\n\r\n${text}`);
}

function extractPlainText(payload) {
  if (!payload) return "";

  if (payload.body?.data) {
    return Buffer.from(payload.body.data, "base64url").toString("utf8");
  }

  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === "text/plain" && part.body?.data) {
        return Buffer.from(part.body.data, "base64url").toString("utf8");
      }
    }
    for (const part of payload.parts) {
      const nested = extractPlainText(part);
      if (nested) return nested;
    }
  }

  return "";
}

async function getAuthorizedGmailClient(userId) {
  if (!userId) {
    throw new Error("userId is required to access Gmail");
  }

  const connection = await Integration.findOne({
    userId,
    provider: "google",
    status: "connected",
  }).select("+tokens.accessToken +tokens.refreshToken +tokens.expiresAt");

  if (!connection) {
    throw new Error("No connected Google integration found for this user");
  }

  const accessToken = connection.tokens?.accessToken
    ? decrypt(connection.tokens.accessToken)
    : undefined;
  const refreshToken = connection.tokens?.refreshToken
    ? decrypt(connection.tokens.refreshToken)
    : undefined;

  if (!accessToken && !refreshToken) {
    throw new Error("Stored Google OAuth tokens are missing or unreadable");
  }

  const oauthClient = createGoogleOAuthClient();
  oauthClient.setCredentials({
    access_token: accessToken,
    refresh_token: refreshToken,
    expiry_date: connection.tokens?.expiresAt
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
    senderEmail: connection.account?.email || "",
  };
}

export async function listAndReadEmails(
  userId,
  { maxResults = 5, query = "" } = {},
) {
  const { gmail } = await getAuthorizedGmailClient(userId);

  const listRes = await gmail.users.messages.list({
    userId: "me",
    maxResults: Math.min(Math.max(Number(maxResults) || 5, 1), 20),
    q: query || undefined,
  });

  const messageRefs = listRes.data.messages || [];
  const messages = await Promise.all(
    messageRefs.map(async ({ id }) => {
      const detail = await gmail.users.messages.get({
        userId: "me",
        id,
        format: "full",
      });
      const headers = detail.data.payload?.headers || [];
      const getHeader = (name) =>
        headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())
          ?.value || "";

      return {
        id: detail.data.id,
        threadId: detail.data.threadId,
        from: getHeader("From"),
        to: getHeader("To"),
        subject: getHeader("Subject"),
        date: getHeader("Date"),
        snippet: detail.data.snippet || "",
        body: extractPlainText(detail.data.payload).slice(0, 4000),
      };
    }),
  );

  return { count: messages.length, messages };
}

export async function sendEmail(userId, { to, subject, text }) {
  const { gmail, senderEmail } = await getAuthorizedGmailClient(userId);

  const raw = buildRawEmail({
    from: senderEmail,
    to,
    subject,
    text,
  });

  const res = await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw },
  });

  return {
    messageId: res.data.id,
    threadId: res.data.threadId,
    to,
    subject,
  };
}
