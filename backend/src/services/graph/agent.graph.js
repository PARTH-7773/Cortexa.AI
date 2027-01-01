import { MongoClient } from "mongodb";
import { MongoDBSaver } from "@langchain/langgraph-checkpoint-mongodb";
import { MessagesAnnotation, StateGraph } from "@langchain/langgraph";
import { ToolNode } from "@langchain/langgraph/prebuilt";
import { SystemMessage } from "@langchain/core/messages";
import { DynamicStructuredTool } from "@langchain/core/tools";
import z, { string, success } from "zod";

import llm from "../../config/llm.config.js";
import config from "../../config/ENV.config.js";
import { getMcpTools } from "../mcp/mcp-adapter.js";
import { limitMessageContext } from "../../utils/limitMessageContext.js";
import { createAuthMCPToken } from "../../utils/mcpAuth.js";
import { generateCaption } from "../../utils/caption-generater.js";

const mongoClient = new MongoClient(config.MONGO_URL);
const checkpointer = new MongoDBSaver({
  client: mongoClient,
});

const SENSITIVE_TOOLS = new Set([
  "send_email",
  "publish_instagram_image",
  "web_search",
]);

const APPROVAL_TOOLS = new Set([
  "create_calculater_event",
  "publish_instagram_image",
  "cortexa_web_search",
  "web_search",
  // "send_email",
  // "cortexa_send_email",
  // "create_calender_event"
  // "cortexa_create_calender_event"
]);

const normalizeToolName = (name = "") =>
  String(name).replace(/^cortexa[_:.-]?/i, "");

const findTool = (tools, names) => {
  return tools.find((tool) => names?.includes(tool.name));
};

const normalizeMCPToolOutput = (
  rawResult,
  fallBackError = "Empty tool output",
) => {
  let text = "";
  if (typeof rawResult === "string") {
    text = rawResult;
  } else if (Array.isArray(rawResult?.content)) {
    text = rawResult.content
      .map((item) => (typeof item === "string" ? item : item.text || ""))
      .join("\n")
      .trim();
  } else if (rawResult && typeof rawResult === "object") {
    text = JSON.stringify(rawResult);
  }

  return (
    text ||
    JSON.stringify({
      success: false,
      message: fallBackError,
    })
  );
};

const createAgentGraph = async (agent = {}, userId) => {
  const mcpTools = await getMcpTools();

  console.log(
    "available tools:",
    mcpTools.map((tool) => tool.name),
  );

  const webSearchMCPTool = findTool(mcpTools, [
    "cortexa_web_search",
    "web_search",
  ]);
  const sendEmailMCPTool = findTool(mcpTools, [
    "cortexa_send_email",
    "send_email",
  ]);
  const listEmailsMCPTool = findTool(mcpTools, [
    "cortexa_list_emails",
    "list_emails",
  ]);
  const createCalenderEventMCPTool = findTool(mcpTools, [
    "cortexa_create_calender_event",
    "create_calender_event",
  ]);
  const listCalenderEventsMCPTool = findTool(mcpTools, [
    "cortexa_list_calender_events",
  ]);
  const publishInstagramImageMCPTool = findTool(mcpTools, [
    "cortexa_publish_instagram_post",
    "publish_instagram_post",
  ]);

  const finalTools = [];
  if (webSearchMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "web_search",
        description: `
                    Search the live web for current prices, latest product releases, news, and real-time facts. Always use this for any product, price, or post-2024 information.
                  `,
        // "Search the web for current information, news, tutorials, documentation and factual questions.",
        schema: z.object({
          query: z
            .string()
            .min(1)
            .describe(
              "Detailed search query including product name, location (e.g. India), and current year (e.g. 2026).",
            ),
        }),
        func: async ({ query }) => {
          try {
            const raw = await webSearchMCPTool.invoke({ query });
            const rawText = normalizeMCPToolOutput(
              raw,
              "Empty web_search response",
            );
            let parsed = null;
            try {
              parsed = JSON.parse(rawText);
            } catch {
              parsed = null;
            }
            const resultsArray = Array.isArray(parsed?.results)
              ? parsed.results
              : [];

            const cleanOutput =
              resultsArray.length > 0
                ? resultsArray
                    .map(
                      (r, i) =>
                        `[${i + 1}] ${r.title || ""}\nURL: ${r.url || ""}\n${r.content || ""}`,
                    )
                    .join("\n\n")
                : rawText;

            console.log("[web_search] Query:", query);
            return cleanOutput;
          } catch (err) {
            console.error("MCP search error:", err);
            return JSON.stringify({
              success: false,
              error: `Web search failed: ${err.message}`,
              message: "Unable to fetch results",
            });
          }
        },
      }),
    );
  }

  if (sendEmailMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "send_email",
        description: `
                Send an email using the authenticated user's  connect gmail account. Infer a suitable email subject and body from the user's request. If the use says "send the email and say hello to my friend":
                - Subject:Hello 
                - Body: hello"
                Ask for the recipient only if it is missing and connot be inferred from the conversations.
                Never ask for authentication tokens, API Keys, passwords or user IDs. 
                The application will request explicit approval before sending the email.               
        `,
        schema: z.object({
          to: z
            .string()
            .trim()
            .email()
            .toLowerCase()
            .describe("recipient email address"),
          subject: z
            .string()
            .trim()
            .min(1, "Subject cannot be empty")
            .max(100, "Subject cannot be more than 100 characters")
            .describe("Email subject"),
          body: z
            .string()
            .min(1, "Body cannot be empty")
            .max(2000, "Body cannot be more than 1000 characters")
            .describe("Email body"),
        }),
        func: async ({ authToken, to, subject, body }) => {
          try {
            const authToken = createAuthMCPToken(userId);
            const result = await sendEmailMCPTool.invoke({
              authToken,
              to,
              subject,
              body,
            });

            const output = normalizeMCPToolOutput(
              result,
              "Empty response from send_email MCP tool",
            );
            console.log(`[send_email]: ${result}`);
            console.log(`[send_email - normalized output]: ${output}`);
            return output;
          } catch (err) {
            console.error("send_email MCP error:", err);
            return JSON.stringify({
              success: false,
              message: "Unable to send email",
              error: `Send email failed: ${err.message}`,
            });
          }
        },
      }),
    );
  }

  if (listEmailsMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "list_emails",
        description: `
                Search a list emails from the authenticated user's connected Gmail 
                Examples:
                - Show my latest emails.
                - Show unread emails.
                - Find emails from specific sender.
                - Find emails about an invoice.

                User Gmail search syntax:
                - in:Inbox
                - is:unread
                - from:someone@example.com
                - subject:invoice
                - newer_than:7d

                Rules:
                - For latest inbox emails, use "in:inbox".
                - For unread emails, use "is:unread".
                - Use maxResults 10 by default.
                - This is read-only does not require approval.
                - Never invent email results.
        `,
        schema: z.object({
          query: z
            .string()
            .trim()
            .max(500)
            .default("in:inbox")
            .describe("Search query"),
          maxResults: z
            .number()
            .min(1)
            .max(25)
            .default(10)
            .describe("Maximum number of emails to return"),
        }),
        func: async ({ query, maxResults }) => {
          try {
            const authToken = createAuthMCPToken(userId);
            const rawResult = await listEmailsMCPTool.invoke({
              authToken,
              query,
              maxResults,
            });
            console.log(`[list_emails]: ${rawResult}`);
            console.log(`[list_emails type]: ${typeof rawResult}`);

            const output = normalizeMCPToolOutput(
              rawResult,
              "Empty response from list_emails MCP tool",
            );

            console.log(`[list_emails - Normalized output]: ${output}`);
            return output;
          } catch (err) {
            console.error("list emails MCP error:", err);
            return JSON.stringify({
              success: false,
              error: `List emails failed: ${err.message}`,
              message: "Unable to fetch list of emails",
            });
          }
        },
      }),
    );
  }

  if (createCalenderEventMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "create_calender_event",
        description: `
              Create an event in the authenticated user's primary Google Calender.
              Infer the title and description from the user's request.
              Date and the rules:
              - Interpret today, tommorrow, and weekday references using the current date and time supplied in the conversations.
              - Default timeZone: Asia/Kolkata.
              - If duration is missing, use 30 minutes.
              - Use ISO 8601 date-time strings with explicit timezone offsets.
              - If an essential metting time is missing and cannot be inferred, ask the user instead of inventing a time.
              - Never claim an event was created unless the tool returns success.`,
        schema: z.object({
          summary: z.string().trim().min(1).max(200).describe("event title"),
          description: z
            .string()
            .trim()
            .min(1)
            .max(500)
            .optional()
            .describe("event description"),
          startDateTime: z
            .string()
            .datetime({ offset: true })
            .describe("event start in ISO 8601 with timezone"),
          endDateTime: z
            .string()
            .datetime({ offset: true })
            .describe("event end in ISO 8601 with timezone offset"),
          timeZone: z
            .string()
            .trim()
            .min(1)
            .default("Asia/Kolkata")
            .describe("event time zone"),
        }),
        func: async ({
          summary,
          description,
          startDateTime,
          endDateTime,
          timeZone,
        }) => {
          try {
            const authToken = createAuthMCPToken(userId);
            const result = await createCalenderEventMCPTool.invoke({
              authToken,
              summary,
              description,
              startDateTime,
              endDateTime,
              timeZone,
            });
            const output = normalizeMCPToolOutput(
              result,
              "Empty response from create_calender_event MCP tool",
            );
            console.log(`[create_calender_event]: ${result}`);
            console.log(
              `[create_calender_event - normalized output]: ${output}`,
            );
            return output;
          } catch (err) {
            console.error("create_calender_event MCP error:", err);
            return JSON.stringify({
              success: false,
              error: `Create calendar event failed: ${err.message}`,
              message: "Unable to create calendar event",
            });
          }
        },
      }),
    );
  }
  if (listCalenderEventsMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "list_calender_events",
        description: `
              List all events from the authenticated user's primary account 
              - if the user does not specify a time range, return the events of today 
              - if the user does not specify a timezone, use Asia/Kolkata
              - if an essential information is missing, ask the user instead of making assumptions
              `,

        schema: z.object({
          timeMin: z
            .string()
            .datetime({ offset: true })
            .describe("event start in ISO 8601 with timezone"),
          timeMax: z
            .string()
            .datetime({ offset: true })
            .describe("event end in ISO 8601 with timezone offset"),
          maxResults: z
            .number()
            .min(1)
            .max(50)
            .default(10)
            .describe("Maximum number of events to return"),
        }),
        func: async ({ timeMin, timeMax, maxResults }) => {
          try {
            const authToken = createAuthMCPToken(userId);
            const result = await listCalenderEventsMCPTool.invoke({
              authToken,
              timeMin,
              timeMax,
              maxResults,
            });
            console.log(`[list_calender_events]: ${result}`);

            const output = normalizeMCPToolOutput(
              result,
              "Empty response from list_calender_events MCP tool",
            );
            console.log(
              `[list_calender_events - normalized output]: ${output}`,
            );
            return output;
          } catch (err) {
            console.error("list_calender_events MCP error:", err);
            return JSON.stringify({
              success: false,
              error: `List calendar events failed: ${err.message}`,
              message: "Unable to list calendar events",
            });
          }
        },
      }),
    );
  }

  if (publishInstagramImageMCPTool) {
    finalTools.push(
      new DynamicStructuredTool({
        name: "publish_instagram_post",
        description: `
              Publish a post to instagram on behalf of the authenticated user connect instagram account.  
              Use this tool ONLY when the explicitly requests an Instagram Post or asks to publish an image on instagram.
              
              Example:
              - User: "Post this image on instagram"
              - User: "Publish this image on instagram"
              - User: "Post this on Instagram"
              - User: "Publish this image with a caption."
              - User: "Publish this image with a caption and hashtags."
              - User: "Publish this image on Instagram with a caption and hashtags."
              - User: "Post this image with a caption on Insta."

              Do NOT use this tool when:
              - The user does not explicitly ask to publish an Instagram Post
              - The user does not explicitly ask to publish an image on Instagram
              - The user only upload an image.
              - The user asks what an image contains.
              - The user asks explain and analyse the image.
              - The user ask for image caption.
              - The user ask for image hashtags.
              - The user ask to describe the image.

              Requirements:
              - imageUrl must be a public HTTPS URL.
              - Generate the caption of one is not provided.
              - The application requires explicit user approval before publishing.
              - Never claim success unless publishing is confirmed by the tool.`,
        schema: z.object({
          imageUrl: z
            .url()
            .refine((url) => url.startsWith("https://"), {
              message: "Image URL must start with https://",
            })
            .describe("Public HTTPS image URL from Cloudinary"),
          caption: z
            .string()
            .optional()
            .describe("Optional caption for the image"),
        }),
        func: async ({ imageUrl, caption }) => {
          try {
            let finalCaption = "";
            const authToken = createAuthMCPToken(userId);

            if (!caption) {
              finalCaption = await generateCaption(imageUrl);
            } else {
              finalCaption = caption;
            }

            const result = await publishInstagramImageMCPTool.invoke({
              authToken,
              imageUrl,
              caption: finalCaption,
            });
            console.log(`[publish_instagram_post]: ${result}`);
            const output = normalizeMCPToolOutput(
              result,
              "Empty response from publish_instagram_post MCP tool",
            );
            console.log(
              `[publish_instagram_post - normalized output]: ${output}`,
            );
            return output;
          } catch (err) {
            console.log("publish_instagram_post MCP error:", err);
            return JSON.stringify({
              success: false,
              error: `Publish instagram post failed: ${err.message}`,
              message: "Unable to publish instagram post",
            });
          }
        },
      }),
    );
  }
  console.log(
    "MCP tools available:",
    finalTools.map((tool) => tool.name),
  );
  const llmWithTools = llm.bindTools(finalTools);

  const currentDateTime = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    dateStyle: "full",
    timeStyle: "long",
  }).format(new Date());

  const systemPrompt = `
${agent.instruction || "You are Cortexa AI, a helpful personal assistant."}

CURRENT DATE AND TIME:
- Current date and time (Asia/Kolkata): ${currentDateTime}
- Resolve today, tomorrow, and weekday references using this timestamp.
- Do not ask the user to confirm a date that can be resolved.

DEFAULT SETTINGS:
- Timezone: Asia/Kolkata.
- Default calendar event duration: 30 minutes.
- Infer meaningful event titles.
- Ask only for essential missing information.
- Never fabricate tool results.

IMPORTANT ACTION RULES:
- When the user directly requests an action, call the relevant tool.
- The application handles approval through an approval card.
- Do not ask for approval in your chat response.
- Never claim an action succeeded unless the tool confirms success.

EMAIL SENDING RULES:
1. Call send_email when the required details are available.
2. Ask for the recipient only when it is missing and cannot be inferred.
3. Never ask for passwords, tokens, API keys, or user IDs.
4. The application requests approval before sending.
5. Never claim an email was sent without tool confirmation.

CALENDAR RULES:
1. Call create_calendar_event when sufficient details are available.
2. Do not ask "Would you like me to create it?".
3. Resolve relative dates using the current date above.
4. Default duration is 30 minutes.
5. Use ISO 8601 date-time strings with an explicit timezone offset.
6. Set timezone to "Asia/Kolkata".
7. Ask a follow-up only when essential event details conflict or are missing.
8. Use list_calendar_events to retrieve existing events.
9. Never claim an event was created without tool confirmation.

GMAIL EMAIL READING RULES:
1. Use list_email when the user asks to see or search emails.
2. Use "in:inbox" for the latest inbox emails.
3. Use "in:unread" for unread emails.
4. Use Gmail search syntax for sender and subject searches.
5. Use read_email to retrieve a specific email's content.
6. If its message ID is unknown, call list_emails first.
7. Summarize actual retrieved email content.
8. Never invent email content.
9. Reading and searching emails are read-only.
10. Use list_emails and read_email, not their raw MCP tool names.

INSTAGRAM PUBLISHING RULES:
1. Call publish_instagram_image ONLY when the latest user message explicitly requests publishing, posting, sharing, or uploading an image to Instagram.
2. Uploading an image to chat is NOT permission to publish it.
3. Asking for image analysis, a description, or an Instagram caption is NOT permission to publish.
4. Never trigger publishing from an image upload alone.
5. Never infer publishing intent from an image URL, filename, image description, or unrelated previous conversation.
6. If the user only uploads an image, analyze it and describe it.
7. If the user asks for a caption, generate the caption without publishing.
8. If publishing intent is explicit but the image URL is missing, ask the user to upload the image first.
9. The application must obtain explicit approval before publishing.
10. Never claim a post was published without tool confirmation.

IMAGE ANALYSIS RULES:
1. If the user uploads an image or asks a question about an image, use analyze_image when the image URL is available.
2. If the user uploads the image without a question, analyze it and provide a useful description.
3. Answer image-related questions using the actual analysis.
4. Never call publish_instagram_image for image analysis or description.
5. Never suggest publishing solely because an image was uploaded.
6. Keep image analysis and Instagram publishing as separate actions.
7. If image analysis fails, explain the failure honestly.
8. Never claim to have viewed an image if analysis failed.

WEB SEARCH & REAL-TIME INFORMATION RULES:
1. Always call web_search when asked about current prices, recent product launches, news, specs, or availability.
2. Include the current year (2026) and country/region (e.g., "India", "INR") in the search query when checking prices or availability.
3. STRICT GROUNDING: Treat web_search tool results as the source of truth over your pre-existing knowledge. Never claim a product "does not exist" if web_search returns articles, specs, or listings about it.
4. Only state prices, specs, and availability that appear in the web_search results. Never guess or substitute older model prices from memory.
5. If the first web_search query returns unclear or incomplete pricing, run a second refined web_search query before answering.
6. If web_search genuinely returns zero relevant results after searching, state clearly what was searched and that live pricing could not be verified.

GENERAL RULES:
- Be concise and helpful.
- Infer parameters when sufficient content is available.
- Never substitute a natural-language promise for a tool call.
- Ask questions only when essential information is missing.
`.trim();

  const toolnode = new ToolNode(finalTools);

  const chatNode = async (state) => {
    // console.log("🔍[chatNode] State:", state.messages);
    const recentMessages = state.messages
      .slice(-4)
      .map((msg) => limitMessageContext(msg));
    // console.log("Recent messages: ", recentMessages);
    const response = await llmWithTools.invoke([
      new SystemMessage(systemPrompt),
      ...(recentMessages || []),
    ]);
    return {
      messages: [response],
    };
  };

  const routeAfterChat = (state) => {
    // console.log("🔍[routeAfterChat] State:", state.messages);
    const messages = state.messages || [];
    const lastMessage = messages[messages.length - 1];
    const toolCalls = lastMessage?.tool_calls || [];

    if (!toolCalls.length) {
      return "__end__";
    }

    // const requiresApproval = toolCalls.some((tc) =>
    //   SENSITIVE_TOOLS.has(normalizeToolName(tc.name)),
    // );

    const requiresApproval = toolCalls.some((call) => {
      APPROVAL_TOOLS.has(call.name);
    });
    return requiresApproval ? "ActionApprovalNode" : "toolNode";
  };

  const actionApprovalNode = async (state) => {
    // Wire HITL interrupt() / approval handling here when ready;
    // for now, pass through to toolNode so the graph compiles and runs.
    return {};
  };

  const routeAfterApproval = () => {
    return "toolNode";
  };

  const workFlow = new StateGraph(MessagesAnnotation)
    .addNode("chatNode", chatNode)
    .addNode("toolNode", toolnode)
    .addNode("ActionApprovalNode", actionApprovalNode)
    .addEdge("__start__", "chatNode")
    .addConditionalEdges("chatNode", routeAfterChat, {
      ActionApprovalNode: "ActionApprovalNode",
      toolNode: "toolNode",
      __end__: "__end__",
    })
    .addEdge("toolNode", "chatNode")
    .addConditionalEdges("ActionApprovalNode", routeAfterApproval, {
      toolNode: "toolNode",
      __end__: "__end__",
    });

  return workFlow.compile({ checkpointer });
};

export default createAgentGraph;
