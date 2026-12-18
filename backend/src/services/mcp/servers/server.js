import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { TavilySearch } from "@langchain/tavily";
import mongoose from "mongoose";

import config from "../../../config/ENV.config.js";
import connectDB from "../../../config/db.config.js";
import { verifyAuthMCPToken } from "../../../utils/mcpAuth.js";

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

const server = new McpServer({
  name: "cortexa_ai_mcp_server",
  version: "1.0.0",
});

const tavilySearch = new TavilySearch({
  maxResults: 5,
  topic: "general",
  tavilyApiKey: config.TAVILY_API_KEY,
});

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
      await ensureDB();
    } catch (err) {}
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
