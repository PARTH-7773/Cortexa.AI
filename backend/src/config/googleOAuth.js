import { google } from "googleapis";
import config from "./ENV.config.js";

export function createGoogleOAuthClient() {
  return new google.auth.OAuth2(
    config.GOOGLE_CLIENT_ID,
    config.GOOGLE_CLIENT_SECRET,
    config.GOOGLE_REDIRECT_URI,
  );
}

export const googleOAuthClient = new google.auth.OAuth2(
  config.GOOGLE_CLIENT_ID,
  config.GOOGLE_CLIENT_SECRET,
  config.GOOGLE_REDIRECT_URI,
);

export const scopes = [
  "openid",
  "profile",
  "email",
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.readonly",
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.send",
];

// import { google } from "googleapis";
// import config from "./ENV.config.js";

// export const scopes = [
//   "openid",
//   "profile",
//   "email",
//   "https://www.googleapis.com/auth/calendar.events",
//   "https://www.googleapis.com/auth/calendar.readonly",
//   "https://www.googleapis.com/auth/gmail.readonly",
//   "https://www.googleapis.com/auth/gmail.send",
// ];

// export const createGoogleOAuthClient = () =>
//   new google.auth.OAuth2(
//     config.GOOGLE_CLIENT_ID,
//     config.GOOGLE_CLIENT_SECRET,
//     config.GOOGLE_REDIRECT_URI,
//   );

// export const googleOAuthClient = createGoogleOAuthClient();
