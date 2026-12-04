import { ChatGroq } from "@langchain/groq";
import config from "./ENV.config.js";

const llm = new ChatGroq({
  apiKey: config.GROQ_API_KEY,
  model: "openai/gpt-oss-120b",
  temperature: 0.7,
});

export default llm;
