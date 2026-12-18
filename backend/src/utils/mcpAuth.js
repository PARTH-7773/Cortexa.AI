import jwt from "jsonwebtoken";
import config from "../config/ENV.config.js";

export const createAuthMCPToken = (userId) => {
  if (!userId) {
    throw new Error("userId is required to create MCP auth token");
  }
  return jwt.sign({}, config.MCP_AUTH_SECRET, {
    algorithm: "HS256",
    subject: String(userId),
    expiresIn: "2m",
    issuer: "Cortexa-Backend",
    audience: "Cortexa-mcp",
  });
};

export const verifyAuthMCPToken = (token) => {
  const payload = jwt.verify(token, config.MCP_AUTH_SECRET, {
    algorithms: ["HS256"],
    issuer: "Cortexa-Backend",
    audience: "Cortexa-mcp",
  });

  if (!payload?.sub || typeof payload.sub !== "string") {
    throw new Error("Invalid MCP token subject");
  }

  return payload.sub;
};
