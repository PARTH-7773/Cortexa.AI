import dotenv from "dotenv";
dotenv.config();

const requiredKeys = [
  "FRONTEND_URL",
  "MONGO_URL",
  "JWT_SECRET",
  "GROQ_API_KEY",
  "TAVILY_API_KEY",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GOOGLE_REDIRECT_URI",
  "ENCRYPTION_KEY"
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
  TAVILY_API_KEY: process.env.TAVILY_API_KEY,
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,
  GOOGLE_REDIRECT_URI: process.env.GOOGLE_REDIRECT_URI,
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY,
};

export default config;
