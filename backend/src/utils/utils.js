import jwt from "jsonwebtoken";
import config from "../config/ENV.config";

export const createAuthMCPToken = (userId) => {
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

  return payload.sub;
};
