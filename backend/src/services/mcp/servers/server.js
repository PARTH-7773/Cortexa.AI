import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { TavilySearch } from "@langchain/tavily";
import mongoose from "mongoose";
import { google } from "googleapis";
import axios from "axios";

import config from "../../../config/ENV.config.js";
import connectDB from "../../../config/db.config.js";
import { verifyAuthMCPToken } from "../../../utils/mcpAuth.js";
import Integration from "../../../models/integration.model.js";
import { decrypt } from "../../../utils/encrypt-decrypt.js";
import { createGoogleOAuthClient } from "../../../config/googleOAuth.js";

// import { fileURLToPath } from "node:url";
// import path from "node:path";
// const _dirname = path.dirname(fileURLToPath(import.meta.url));
// dotenv.config({ path: path.resolve(_dirname, "../../../../.env") });

// const [{ default: connectDB }, { verifyAuthMCPToken }] = Promise.all([
//   import("../../../config/db.config.js"),
//   import("../../../utils/mcpAuth.js"),
//   // import("../../../services/email.service.js"),
// ]);

let dbPromise = null;
async function ensureDB() {
  if (mongoose.connection.readyState === 1) return;
  if (!dbPromise) {
    dbPromise = Promise.resolve(connectDB()).finally(() => {
      dbPromise = null;
    });
  }

  await dbPromise;
}

const getHeader = (headers = [], name = "") => {
  const target = name.toLowerCase();
  return (
    headers.find((header) => header?.name?.toLowerCase() === target)?.value ||
    ""
  );
};

const server = new McpServer({
  name: "cortexa_ai_mcp_server",
  version: "1.0.0",
});

const tavilySearch = new TavilySearch({
  maxResults: 5,
  topic: "general",
  tavilyApiKey: config.TAVILY_API_KEY,
});

const getGoogleAuthClient = async (userId, requiredServices) => {
  await ensureDB();
  const integration = await Integration.findOne({
    userId,
    provider: "google",
    services: requiredServices,
    status: "connected",
  }).select("+tokens.refreshToken");

  if (!integration || !integration.tokens.refreshToken) {
    throw new Error(
      "Google integration not found for the required services. Please connect Google integration.",
    );
  }

  const refresh_token = decrypt(integration?.tokens?.refreshToken);
  const OAuthClient = createGoogleOAuthClient();

  OAuthClient.setCredentials({ refresh_token });
  return OAuthClient;
};

server.registerTool(
  "web_search",
  {
    description: "Serach the web for current information, tutorials, and news.",
    inputSchema: z.object({
      query: z.string(),
    }),
  },
  async ({ query }) => {
    try {
      const result = await tavilySearch.invoke({ query });
      console.error("MCP tool result:", result);
      return {
        content: [
          {
            type: "text",
            text: typeof result === "string" ? result : JSON.stringify(result),
          },
        ],
      };
    } catch (err) {
      console.error("web_search MCP tool error:", err);
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              error: "web search failed",
              details: err.message,
            }),
          },
        ],
      };
    }
  },
);

server.registerTool(
  "send_email",
  {
    description:
      "Send and email through the authenticated user's connected Gmail account, Only execute after explicite user approval",
    inputSchema: z.object({
      authToken: z.string().trim().min(1),
      to: z
        .string()
        .trim()
        .email("Please provide a valid email address")
        .toLowerCase(),
      subject: z
        .string()
        .trim()
        .min(1, "Subject cannot be empty")
        .max(100, "Subject cannot be more than 100 characters"),
      body: z
        .string()
        .min(1, "Body cannot be empty")
        .max(2000, "Body cannot be more than 1000 characters"),
    }),
  },
  async ({ authToken, to, subject, body }) => {
    try {
      const userId = verifyAuthMCPToken(authToken);
      const oauthClient = await getGoogleAuthClient(userId, "gmail");
      const gmail = google.gmail({ version: "v1", auth: oauthClient });

      const base64Subject = Buffer.from(subject, "utf8").toString("base64");
      const encodedSubject = `=?utf-8?B?${base64Subject}?=`;
      const base64Body = Buffer.from(body, "utf8").toString("base64");

      const emailLines = [
        `To: ${to}`,
        `Subject: ${encodedSubject}`,
        `MIME-Version: 1.0`,
        "Content-Type: text/plain; charset=utf-8",
        "Content-Transfer-Encoding: base64",
        "",
        base64Body,
      ];
      const rawEmail = emailLines.join("\r\n");
      const encodedMessage = Buffer.from(rawEmail, "utf8")
        .toString("base64")
        .replace(/\+/g, "-")
        .replace(/\//g, "_")
        .replace(/=+$/, "");

      const response = await gmail.users.messages.send({
        userId: "me",
        requestBody: { raw: encodedMessage },
      });

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              message: "Email send successfully",
              messageId: response?.data?.id,
              recipient: to,
              subject,
            }),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              message: "Failed to send email",
              error: err.message,
            }),
          },
        ],
      };
    }
  },
);

server.registerTool(
  "list_emails",
  {
    description:
      "List or Search emails from the authenticated user's Gmail accont",
    inputSchema: z.object({
      authToken: z.string().trim().min(1),
      query: z
        .string()
        .trim()
        .min(1, "Query cannot be empty")
        .max(500, "Query cannot be longer than 500 characters")
        .default("in:inbox"),
      maxResults: z
        .number()
        .int()
        .min(1, "Max results must be at least 1")
        .max(25, "Max results cannot be more than 100")
        .default(10),
    }),
  },
  async ({ authToken, query, maxResults }) => {
    try {
      const userId = verifyAuthMCPToken(authToken);
      const oauthClient = await getGoogleAuthClient(userId, "gmail");

      const gmail = google.gmail({ version: "v1", auth: oauthClient });

      const response = await gmail.users.messages.list({
        userId: "me",
        q: query,
        maxResults: maxResults,
      });

      const messageRef = response.data.messages || [];

      const emails = await Promise.all(
        messageRef.map(async (ref) => {
          const res = await gmail.users.messages.get({
            id: ref.id,
            userId: "me",
            format: "metadata",
            metadataHeaders: ["From", "To", "Subject", "Date"],
          });
          const message = res.data;
          const hearders = message?.payload?.headers || [];

          return {
            id: message.id,
            threadId: message.threadId,
            from: getHeader(hearders, "From"),
            to: getHeader(hearders, "To"),
            subject: getHeader(hearders, "Subject") || "(No Subject)",
            date: getHeader(hearders, "Date"),
            snippet: message?.snippet || "",
            unread: (message?.labelIds || []).includes("UNREAD"),
          };
        }),
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              message: "Email listed successfully",
              count: emails.length,
              query: query,
              nextPageToken: response.data.nextPageToken,
              emails: emails,
            }),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              message: "Failed to list emails",
              error: err.message,
            }),
          },
        ],
      };
    }
  },
);

server.registerTool(
  "create_calender_event",
  {
    description:
      "Create an event in the authenticated user's primary Google Calendar. Resolve relative dates using current date. Default timezone: Asia/Kolkata.",
    inputSchema: z.object({
      authToken: z.string().trim().min(1),
      summary: z.string().trim().min(1).max(200),
      description: z.string().trim().max(500).optional(),
      startDateTime: z.string().datetime({ offset: true }),
      endDateTime: z.string().datetime({ offset: true }),
      timeZone: z.string().trim().min(1).default("Asia/Kolkata"),
    }),
  },

  async ({
    authToken,
    summary,
    description,
    startDateTime,
    endDateTime,
    timeZone,
  }) => {
    try {
      const userId = verifyAuthMCPToken(authToken);
      const oauthClient = await getGoogleAuthClient(userId, "google_calender");
      const startDate = new Date(startDateTime);
      const endDate = new Date(endDateTime);

      if (endDate <= startDate) {
        return {
          content: [
            {
              type: "text",
              text: "The event end time must be later than its start time.",
            },
          ],
        };
      }

      if (startDate <= new Date()) {
        return {
          content: [
            {
              type: "text",
              text: "The event start time must be in the future.",
            },
          ],
        };
      }
      const calender = google.calendar({ version: "v3", auth: oauthClient });
      const response = await calender.events.insert({
        calendarId: "primary",
        requestBody: {
          summary,
          ...(description ? { description } : {}),
          start: { dateTime: startDate.toISOString(), timeZone },
          end: { dateTime: endDate.toISOString(), timeZone },
        },
      });

      console.error("Google Calender Event Response: ", response.data);

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: response.data.status === "confirmed",
              message: "Calendar event created successfully",
              event: {
                id: response.data?.id,
                summary: response.data?.summary,
                start: response.data?.start,
                end: response.data?.end,
                htmlLink: response.data?.htmlLink,
              },
            }),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              message: "Failed to set calendar event",
              error: err.message,
            }),
          },
        ],
      };
    }
  },
);

server.registerTool(
  "list_calender_events",
  {
    description:
      "Retrive events from the authenticated user's primary Google Calendar",
    inputSchema: z.object({
      authToken: z.string().trim().min(1),
      timeMin: z.string().datetime({ offset: true }),
      timeMax: z.string().datetime({ offset: true }),
      maxResults: z
        .number()
        .int()
        .min(1, "Must be at least 1")
        .max(50, "Must be between 1 and 50")
        .default(10),
    }),
  },
  async ({ authToken, timeMin, timeMax, maxResults }) => {
    try {
      const userId = verifyAuthMCPToken(authToken);
      const oauthClient = await getGoogleAuthClient(userId, "google_calender");
      const startDate = new Date(timeMin);
      const endDate = new Date(timeMax);

      if (endDate <= startDate) {
        return {
          content: [
            {
              type: "text",
              text: "The event end time must be later than its start time ",
            },
          ],
        };
      }

      const calender = google.calendar({ version: "v3", auth: oauthClient });
      const response = await calender.events.list({
        calendarId: "primary",
        timeMin: startDate.toISOString(),
        timeMax: endDate.toISOString(),
        maxResults: maxResults,
        singleEvents: true,
        orderBy: "startTime",
      });

      const events = (response.data.items || []).map((event) => ({
        id: event.id,
        summary: event.summary,
        description: event.description,
        start: event.start?.dateTime || event.start?.date || null,
        end: event.end?.dateTime || event.end?.date || null,
        htmlLink: event.htmlLink || null,
        status: event.status,
      }));

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              message: "Calendar events listed successfully",
              count: events.length,
              events: events,
            }),
          },
        ],
      };
    } catch (err) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              message: "Failed to list calendar events",
              error: err.message,
            }),
          },
        ],
      };
    }
  },
);

server.registerTool(
  "publish_instagram_post",
  {
    description: `Publish an image to the authenticated user's connected Instgram account`,
    inputSchema: z.object({
      authToken: z.string().trim().min(1),
      imageUrl: z
        .string()
        .url()
        .refine((url) => url.startsWith("https://")),
      caption: z.string().trim().max(2200).optional(),
    }),
  },
  async ({ authToken, imageUrl, caption }) => {
    try {
      const userId = verifyAuthMCPToken(authToken);

      const integration = await Integration.findOne({
        userId,
        provider: "instagram",
        status: "connected",
        $or: [
          { services: "instagram" },
          { services: "instagram_publish" },
          { services: { $exists: false } },
          { services: { $size: 0 } },
        ],
      }).select(
        "+tokens.accessToken +tokens.expiresAt +providerAccountId +account.username ",
      );

      if (
        !integration?.tokens?.accessToken ||
        !integration?.providerAccountId
      ) {
        throw new Error(
          "Instgram is not connected or its access token is unavailable",
        );
      }

      const access_token = decrypt(integration?.tokens?.accessToken);
      const GRAPH_VERSION = config.GRAPH_VERSION;
      const graphUrl = `https://instagram.com${GRAPH_VERSION}`;

      const response = await axios.post(
        `${graphUrl}/${integration.providerAccountId}/media`,
        null,
        {
          params: { imag_url: imageUrl, caption, access_token: access_token },
        },
      );
      console.log("Instagram Media Creation Response: ", response);
      const creationId = response.data?.id;
      let isReady = false;
      for (let attempt = 0; attempt < 10; attempt++) {
        const statusResponse = await axios.post(
          `${graphUrl}/${creationId}`,
          null,
          {
            params: { fields: "status_code", access_token: access_token },
          },
        );

        if (statusResponse.data.status_code === "FINISHED") {
          isReady = true;
          break;
        }
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }

      if (!isReady) {
        return {
          content: [
            {
              type: "text",
              text: JSON.stringify({
                success: false,
                message:
                  "Instagram media processing timeout, Please try again later.",
              }),
            },
          ],
        };
      }

      const publishResponse = await axios.post(
        `${graphUrl}/${integration.providerAccountId}/media_publish`,
        null,
        {
          params: { creation_id: creationId, access_token: access_token },
        },
      );

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: true,
              message: "Instagram post published successfully",
              mediaId: publishResponse.data?.id,
              caption: caption || null,
              permalink: publishResponse.data?.permalink || null,
            }),
          },
        ],
      };
    } catch (error) {
      return {
        content: [
          {
            type: "text",
            text: JSON.stringify({
              success: false,
              message: "Failed to post on Instagram",
              error: error.message,
            }),
          },
        ],
      };
    }
  },
);

const main = async () => {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP server started successfully.");
};

main().catch((err) => {
  console.error("MCP server error", err);
});

// import { McpServer } from "@modelcontextprotocol/server";
// import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
// import { z } from "zod";
// import { TavilySearch } from "@langchain/tavily";
// import mongoose from "mongoose";
// import { google } from "googleapis";

// import config from "../../../config/ENV.config.js";
// import connectDB from "../../../config/db.config.js";
// import { verifyAuthMCPToken } from "../../../utils/mcpAuth.js";
// import Integration from "../../../models/integration.model.js";
// import { decrypt } from "../../../utils/encrypt-decrypt.js";
// import { createGoogleOAuthClient } from "../../../config/googleOAuth.js";

// // import { fileURLToPath } from "node:url";
// // import path from "node:path";
// // const _dirname = path.dirname(fileURLToPath(import.meta.url));
// // dotenv.config({ path: path.resolve(_dirname, "../../../../.env") });

// // const [{ default: connectDB }, { verifyAuthMCPToken }] = Promise.all([
// //   import("../../../config/db.config.js"),
// //   import("../../../utils/mcpAuth.js"),
// //   // import("../../../services/email.service.js"),
// // ]);

// let dbPromise = null;
// async function ensureDB() {
//   if (mongoose.connection.readyState === 1) return;
//   if (!dbPromise) {
//     dbPromise = Promise.resolve(connectDB()).finally(() => {
//       dbPromise = null;
//     });
//   }

//   await dbPromise;
// }

// const server = new McpServer({
//   name: "cortexa_ai_mcp_server",
//   version: "1.0.0",
// });

// const tavilySearch = new TavilySearch({
//   maxResults: 5,
//   topic: "general",
//   tavilyApiKey: config.TAVILY_API_KEY,
// });

// const getGoogleAuthClient = async (userId, requiredServices) => {
//   await ensureDB();
//   const integration = await Integration.findOne({
//     userId,
//     provider: "google",
//     services: requiredServices,
//     status: "connected",
//   }).select("+tokens.refreshToken");

//   if (!integration || !integration.tokens.refreshToken) {
//     throw new Error(
//       "Google integration not found for the required services. Please connect Google integration.",
//     );
//   }

//   const refresh_token = decrypt(integration?.tokens?.refreshToken);
//   const OAuthClient = createGoogleOAuthClient();

//   OAuthClient.setCredentials({ refresh_token });
//   return OAuthClient;
// };

// server.registerTool(
//   "web_search",
//   {
//     description: "Serach the web for current information, tutorials, and news.",
//     inputSchema: z.object({
//       query: z.string(),
//     }),
//   },
//   async ({ query }) => {
//     try {
//       const result = await tavilySearch.invoke({ query });
//       console.error("MCP tool result:", result);
//       return {
//         content: [
//           {
//             type: "text",
//             text: typeof result === "string" ? result : JSON.stringify(result),
//           },
//         ],
//       };
//     } catch (err) {
//       console.error("web_search MCP tool error:", err);
//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               error: "web search failed",
//               details: err.message,
//             }),
//           },
//         ],
//       };
//     }
//   },
// );

// server.registerTool(
//   "send_email",
//   {
//     description:
//       "Send and email through the authenticated user's connected Gmail account, Only execute after explicite user approval",
//     inputSchema: z.object({
//       authToken: z.string().trim().min(1),
//       to: z
//         .string()
//         .trim()
//         .email("Please provide a valid email address")
//         .toLowerCase(),
//       subject: z
//         .string()
//         .trim()
//         .min(1, "Subject cannot be empty")
//         .max(100, "Subject cannot be more than 100 characters"),
//       body: z
//         .string()
//         .min(1, "Body cannot be empty")
//         .max(2000, "Body cannot be more than 1000 characters"),
//     }),
//   },
//   async ({ authToken, to, subject, body }) => {
//     try {
//       const userId = verifyAuthMCPToken(authToken);
//       const oauthClient = await getGoogleAuthClient(userId, "gmail");
//       const gmail = google.gmail({ version: "v1", auth: oauthClient });

//       const base64Subject = Buffer.from(subject, "utf8").toString("base64");
//       const encodedSubject = `=?utf-8?B?${base64Subject}?=`;
//       const base64Body = Buffer.from(body, "utf8").toString("base64");

//       const emailLines = [
//         `To: ${to}`,
//         `Subject: ${encodedSubject}`,
//         `MIME-Version: 1.0`,
//         "Content-Type: text/plain; charset=utf-8",
//         "Content-Transfer-Encoding: base64",
//         "",
//         base64Body,
//       ];
//       const rawEmail = emailLines.join("\r\n");
//       const encodedMessage = Buffer.from(rawEmail, "utf8")
//         .toString("base64")
//         .replace(/\+/g, "-")
//         .replace(/\//g, "_")
//         .replace(/=+$/, "");

//       const response = await gmail.users.messages.send({
//         userId: "me",
//         requestBody: { raw: encodedMessage },
//       });

//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: true,
//               message: "Email send successfully",
//               messageId: response?.data?.id,
//               recipient: to,
//               subject,
//             }),
//           },
//         ],
//       };
//     } catch (err) {
//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: false,
//               message: "Failed to send email",
//               error: err.message,
//             }),
//           },
//         ],
//       };
//     }
//   },
// );

// server.registerTool(
//   "list_emails",
//   {
//     description:
//       "List or Search emails from the authenticated user's Gmail accont",
//     inputSchema: z.object({
//       authToken: z.string().trim().min(1),
//       query: z
//         .string()
//         .trim()
//         .min(1, "Query cannot be empty")
//         .max(500, "Query cannot be longer than 500 characters")
//         .default("in:inbox"),
//       maxResults: z
//         .number()
//         .int()
//         .min(1, "Max results must be at least 1")
//         .max(25, "Max results cannot be more than 100")
//         .default(10),
//     }),
//   },
//   async ({ authToken, query, maxResults }) => {
//     try {
//       const userId = verifyAuthMCPToken(authToken);
//       const oauthClient = await getGoogleAuthClient(userId, "gmail");

//       const gmail = google.gmail({ version: "v1", auth: oauthClient });

//       const response = await gmail.users.messages.list({
//         userId: "me",
//         q: query,
//         maxResults: maxResults,
//       });

//       const messageRef = response.data.messages || [];

//       const emails = new Promise.all(
//         messageRef.map(async (ref) => {
//           const res = await gmail.users.messages.get({
//             id: ref.id,
//             userId: "me",
//             format: "metadata",
//             metadataHeaders: ["From", "To", "Subject", "Date"],
//           });
//           const message = res.data;
//           const hearders = res.payload?.headers || [];

//           return {
//             id: message.id,
//             threadId: message.threadId,
//             from: getHeader(hearders, "From"),
//             to: getHeader(hearders, "To"),
//             subject: getHeader(hearders, "Subject") || "(No Subject)",
//             date: getHeader(hearders, "Date"),
//             snippet: message?.snippet || "",
//             unread: (message?.labelIds || []).includes("UNREAD"),
//           };
//         }),
//       );

//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: true,
//               message: "Email listed successfully",
//               count: emails.length,
//               query: query,
//               nextPageToken: response.data.nextPageToken,
//               emails: emails,
//             }),
//           },
//         ],
//       };
//     } catch (err) {
//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: false,
//               message: "Failed to list emails",
//               error: err.message,
//             }),
//           },
//         ],
//       };
//     }
//   },
// );

// server.registerTool(
//   "create_calender_event",
//   {
//     description:
//       "Create an event in the authenticated user's primary Google Calendar. Resolve relative dates using current date. Default timezone: Asia/Kolkata.",
//     inputSchema: z.object({
//       authToken: z.string().trim().min(1),
//       summary: z.string().trim().min(1).max(200),
//       description: z.string().trim().max(500).optional(),
//       startDateTime: z.string().datetime({ offset: true }),
//       endDateTime: z.string().datetime({ offset: true }),
//       timeZone: z.string().trim().min(1).default("Asia/Kolkata"),
//     }),
//   },

//   async ({
//     authToken,
//     summary,
//     description,
//     startDateTime,
//     endDateTime,
//     timeZone,
//   }) => {
//     try {
//       const userId = verifyAuthMCPToken(authToken);
//       const oauthClient = await getGoogleAuthClient(userId, "google_calender");
//       const startDate = new Date(startDateTime);
//       const endDate = new Date(endDateTime);

//       if (endDate <= startDate) {
//         return {
//           content: [
//             {
//               type: "text",
//               text: "The event end time must be later than its start time.",
//             },
//           ],
//         };
//       }

//       if (startDate <= new Date()) {
//         return {
//           content: [
//             {
//               type: "text",
//               text: "The event start time must be in the future.",
//             },
//           ],
//         };
//       }
//       const calender = google.calendar({ version: "v3", auth: oauthClient });
//       const response = await calender.events.insert({
//         calendarId: "primary",
//         requestBody: {
//           summary,
//           ...(description ? { description } : {}),
//           start: { dateTime: startDate.toISOString(), timeZone },
//           end: { dateTime: endDate.toISOString(), timeZone },
//         },
//       });

//       console.error("Google Calender Event Response: ", response.data);

//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: response.data.status === "confirmed",
//               message: "Calendar event created successfully",
//               event: {
//                 id: response.data?.id,
//                 summary: response.data?.summary,
//                 start: response.data?.start,
//                 end: response.data?.end,
//                 htmlLink: response.data?.htmlLink,
//               },
//             }),
//           },
//         ],
//       };
//     } catch (err) {
//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: false,
//               message: "Failed to set calendar event",
//               error: err.message,
//             }),
//           },
//         ],
//       };
//     }
//   },
// );

// server.registerTool(
//   "list_calender_events",
//   {
//     description:
//       "Retrive events from the authenticated user's primary Google Calendar",
//     inputSchema: z.object({
//       authToken: z.string().trim().min(1),
//       timeMin: z.string().datetime({ offset: true }),
//       timeMax: z.string().datetime({ offset: true }),
//       maxResults: z
//         .number()
//         .int()
//         .min(1, "Must be at least 1")
//         .max(50, "Must be between 1 and 50")
//         .default(10),
//     }),
//   },
//   async ({ authToken, timeMin, timeMax, maxResults }) => {
//     try {
//       const userId = verifyAuthMCPToken(authToken);
//       const oauthClient = getGoogleAuthClient(userId, "google_calender");
//       const startDate = new Date(timeMin);
//       const endDate = new Date(timeMax);

//       if (endDate <= startDate) {
//         return {
//           content: [
//             {
//               type: "text",
//               text: "The event end time must be later than its start time ",
//             },
//           ],
//         };
//       }

//       const calender = google.calendar({ version: "v3", auth: oauthClient });
//       const response = await calender.events.list({
//         calendarId: "primary",
//         timeMin: startDate.toISOString(),
//         timeMax: endDate.toISOString(),
//         maxResults: maxResults,
//         singleEvents: true,
//         orderBy: "startTime",
//       });

//       const events = (response.data.items || []).map((event) => ({
//         id: event.id,
//         summary: event.summary,
//         description: event.description,
//         start: event.start?.dateTime || event.start?.date || null,
//         end: event.end?.dateTime || event.end?.date || null,
//         htmlLink: event.htmlLink || null,
//         status: event.status,
//       }));

//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: true,
//               message: "Calendar events listed successfully",
//               count: events.length,
//               events: events,
//             }),
//           },
//         ],
//       };
//     } catch (err) {
//       return {
//         content: [
//           {
//             type: "text",
//             text: JSON.stringify({
//               success: false,
//               message: "Failed to list calendar events",
//               error: err.message,
//             }),
//           },
//         ],
//       };
//     }
//   },
// );

// const main = async () => {
//   const transport = new StdioServerTransport();
//   await server.connect(transport);
//   console.error("MCP server started successfully.");
// };

// main().catch((err) => {
//   console.error("MCP server error", err);
// });
