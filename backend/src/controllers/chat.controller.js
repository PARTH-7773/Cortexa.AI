import { HumanMessage } from "@langchain/core/messages";
import { Command } from "@langchain/langgraph";

import Graph from "../services/chatGraph.js";
import Agent from "../models/agent.model.js";
import createAgentGraph from "../services/graph/agent.graph.js";

const chat = async (req, res) => {
  try {
    const { message } = req.body;
    if (!message) {
      return res.status(400).json({
        success: false,
        message: "Message is required",
      });
    }
    const treadId = String(req.user._id);
    const data = await Graph.invoke(
      {
        messages: [new HumanMessage(message)],
      },
      {
        configurable: {
          thread_id: treadId,
        },
      },
    );

    const lastMessages = data.messages[data.messages.length - 1].content;

    return res.status(200).json({
      success: true,
      message: "Ai chat success",
      aiMessage: lastMessages,
    });
  } catch (error) {
    console.log(error.message);
    return res.status(500).json({
      success: false,
      message: "Error in chat agent",
    });
  }
};

const agentChat = async (req, res) => {
  try {
    const { message, agent } = req.body;
    if (!message || !agent) {
      return res.status(400).json({
        success: false,
        message: "Message or Agent fields is required",
      });
    }

    const existingAgent = await Agent.findOne({ name: agent });
    if (!existingAgent) {
      return res.status(400).json({
        success: false,
        message: "Agent not found.",
      });
    }
    const threadId = `${req.user?._id.toString()}:${existingAgent?._id}`;
    const graph = await createAgentGraph(existingAgent, req.user._id);
    const result = await graph.invoke(
      {
        messages: [new HumanMessage(message)],
      },
      {
        configurable: { thread_id: threadId },
        recursionLimit: 5,
      },
    );

    const response = result.messages[result.messages.length - 1].content;
    return res.status(200).json({
      success: true,
      messgae: "Agent graph run's succedded.",
      aiMessage: response,
    });
  } catch (err) {
    console.log(err.message);
    return res.status(500).json({
      success: false,
      message: `Error in Invoke the agent ${err.message}`,
    });
  }
};

const resumeAgentChat = async (req, res) => {
  try {
    const { threadId, agent, decision } = req.body; // decision: { type: "approve" | "reject", message?: string }
    const existingAgent = await Agent.findOne({ name: agent });
    if (!existingAgent) {
      return res
        .status(404)
        .json({ success: false, message: "Agent not found." });
    }

    // Re-create graph with req.user._id so the tool wrapper mints a FRESH authToken now
    const graph = await createAgentGraph(existingAgent, req.user._id);

    const result = await graph.invoke(new Command({ resume: decision }), {
      configurable: { thread_id: threadId },
      recursionLimit: 15,
    });

    const response = result.messages[result.messages.length - 1].content;
    return res.status(200).json({
      success: true,
      status: result.__interrupt__?.length ? "approval_required" : "completed",
      interrupt: result.__interrupt__?.[0]?.value || null,
      aiMessage: response,
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export default { chat, agentChat, resumeAgentChat };
