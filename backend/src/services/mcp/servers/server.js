import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";
import { TavilySearch } from "@langchain/tavily";
// import dotenv from "dotenv";
// import { fileURLToPath } from "node:url";
// import path from "node:path";
import config from "../../../config/ENV.config.js";

// const _dirname = path.dirname(fileURLToPath(import.meta.url));

// dotenv.config({ path: path.resolve(_dirname, "../../../../.env") });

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
      console.error(err);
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

const main = async () => {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP server started successfully.");
};

main().catch((err) => {
  console.error("MCP server error", err);
});
