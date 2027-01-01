import dotenv from "dotenv";
dotenv.config();

const requiredKeys = [
  "FRONTEND_URL",
  "MONGO_URL",
  "JWT_SECRET",
  "GROQ_API_KEY",
  "GOOGLE_API_KEY",
  "TAVILY_API_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REDIRECT_URI",
  "ENCRYPTION_KEY",
  "INSTAGRAM_REDIRECT_URI",
  "INSTAGRAM_CONFIG_ID",
  "INSTAGRAM_APP_ID",
  "INSTAGRAM_APP_SECRET",
  "INSTAGRAM_GRAPH_VERSION",
  "MCP_AUTH_SECRET",
];

for (const key of requiredKeys) {
  if (!process.env[key]) {
    throw new Error(`${key} is missing in environment variables.`);
  }
}

const config = {
  FRONTEND_URL: process.env.FRONTEND_URL,
  PORT: process.env.PORT || 5000,
  MONGO_URL: process.env.MONGO_URL,
  JWT_SECRET: process.env.JWT_SECRET,
  GROQ_API_KEY: process.env.GROQ_API_KEY,
  GOOGLE_API_KEY: process.env.GOOGLE_API_KEY,
  TAVILY_API_KEY: process.env.TAVILY_API_KEY,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
  INSTAGRAM_REDIRECT_URI: process.env.INSTAGRAM_REDIRECT_URI,
  INSTAGRAM_CONFIG_ID: process.env.INSTAGRAM_CONFIG_ID,
  INSTAGRAM_APP_ID: process.env.INSTAGRAM_APP_ID,
  INSTAGRAM_APP_SECRET: process.env.INSTAGRAM_APP_SECRET,
  INSTAGRAM_GRAPH_VERSION: process.env.INSTAGRAM_GRAPH_VERSION,
  MCP_AUTH_SECRET: process.env.MCP_AUTH_SECRET,
};

export default config;
