import { google } from "googleapis";
import { createGoogleOAuthClient } from "../config/googleOAuth.js";
import Integration from "../models/integration.model.js";
import { decrypt, encrypt } from "../utils/encrypt-decrypt.js";

async function getAuthorizedCalendarClient(userId) {
  if (!userId) {
    throw new Error("userId is required to access Google Calendar");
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
        "[calendar.service] Failed to persist refreshed tokens:",
        persistErr.message,
      );
    }
  });

  return google.calendar({ version: "v3", auth: oauthClient });
}

export async function createCalendarEvent(
  userId,
  {
    summary,
    description = "",
    location = "",
    startDateTime,
    endDateTime,
    timeZone = "Asia/Kolkata",
    attendees = [],
  },
) {
  const calendar = await getAuthorizedCalendarClient(userId);

  const res = await calendar.events.insert({
    calendarId: "primary",
    sendUpdates: attendees.length > 0 ? "all" : "none",
    requestBody: {
      summary,
      description: description || undefined,
      location: location || undefined,
      start: { dateTime: startDateTime, timeZone },
      end: { dateTime: endDateTime, timeZone },
      attendees:
        attendees.length > 0
          ? attendees.map((email) => ({ email }))
          : undefined,
    },
  });

  return {
    eventId: res.data.id,
    htmlLink: res.data.htmlLink,
    summary: res.data.summary,
    start: res.data.start,
    end: res.data.end,
    status: res.data.status,
  };
}

export async function listCalendarEvents(
  userId,
  { timeMin, timeMax, maxResults = 10, timeZone = "Asia/Kolkata" } = {},
) {
  const calendar = await getAuthorizedCalendarClient(userId);

  const params = {
    calendarId: "primary",
    maxResults: Math.min(Math.max(Number(maxResults) || 10, 1), 50),
    singleEvents: true,
    orderBy: "startTime",
    timeZone,
  };

  if (timeMin) {
    const start = new Date(timeMin);
    if (Number.isNaN(start.getTime())) {
      throw new Error("Invalid timeMin ISO 8601 date-time");
    }
    params.timeMin = start.toISOString();
  }

  if (timeMax) {
    const end = new Date(timeMax);
    if (Number.isNaN(end.getTime())) {
      throw new Error("Invalid timeMax ISO 8601 date-time");
    }
    params.timeMax = end.toISOString();
  }

  if (params.timeMin && params.timeMax && params.timeMax <= params.timeMin) {
    throw new Error("timeMax must be later than timeMin");
  }

  const res = await calendar.events.list(params);
  const items = res.data.items || [];

  const events = items.map((event) => ({
    id: event.id,
    summary: event.summary || "(No Title)",
    description: event.description || "",
    location: event.location || "",
    start: event.start?.dateTime || event.start?.date || null,
    end: event.end?.dateTime || event.end?.date || null,
    htmlLink: event.htmlLink || null,
    status: event.status || "confirmed",
    attendees: (event.attendees || []).map((a) => ({
      email: a.email,
      responseStatus: a.responseStatus,
    })),
  }));

  return {
    count: events.length,
    nextPageToken: res.data.nextPageToken || null,
    events,
  };
}
