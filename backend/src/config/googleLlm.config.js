import { ChatGoogleGenerativeAI } from "@langchain/google-genai";

const GoogleGenAI = new ChatGoogleGenerativeAI({
  apiKey: process.env.GOOGLE_API_KEY,
  model: "gemini-2.5-flash",
  temperature: 0,
  maxRetries: 2,
});

export default GoogleGenAI;
