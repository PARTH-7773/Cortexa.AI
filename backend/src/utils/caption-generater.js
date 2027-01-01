import { HumanMessage } from "@langchain/core/messages";
import GoogleGenAI from "../config/googleLlm.config.js";

const imageBufferAndType = async (url) => {
  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Failed to fetch image. Status ${response.status}`);
    }
    const buffer = await response.arrayBuffer();
    const base64Img = Buffer.from(buffer).toString("base64");
    const mimeType = response.headers.get("content-type") || "";
    return {
      base64Img,
      mimeType,
    };
  } catch (err) {
    console.log("error in image buffer and type", err.message);
    throw new Error("Failed to fetch image.");
  }
};

export const generateCaption = async (imgUrl) => {
  try {
    const { base64Img, mimeType } = await imageBufferAndType(imgUrl);
    const message = HumanMessage({
      content: [
        {
          type: "text",
          text: "Analyze this image and generate a catchy social media caption with relevant hashtags. STRICT RULE: Do not include any greetings, introductory text, explanations, or conversational filter (like 'Sure, here is...', 'Here is a caption'). Output ONLY the caption and hashtags.",
        },
        {
          type: "image_url",
          image_url: `data:${mimeType};base64:${base64Img}`,
        },
      ],
    });

    const response = await GoogleGenAI.invoke(message);
    console.log(
      "response for gemini model:- Image captions",
      response.content.trim(),
    );
    return response.content.trim();
  } catch (err) {
    console.log("error in caption generation", err.message);
    throw new Error("Failed to generate caption.");
  }
};
