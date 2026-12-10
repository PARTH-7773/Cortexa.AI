import jwt from "jsonwebtoken";
import axios from "axios";

import config from "../config/ENV.config.js";
import { googleOAuthClient, scopes } from "../config/googleOAuth.js";
import { google } from "googleapis";
import Integration from "../models/integration.model.js";
import { encrypt } from "../utils/encrypt-decrypt.js";

const connectGoogle = async (req, res) => {
    try {
        const userId = req.user?._id;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        const state = jwt.sign(
            {
                userId: String(userId),
                purpose: "google-oauth",
            },
            config.JWT_SECRET,
            { expiresIn: "10m" },
        );
        const URL = googleOAuthClient.generateAuthUrl({
            access_type: "offline",
            prompt: "consent",
            scope: scopes,
            state: state,
        });

        return res.status(200).json({
            success: true,
            message: "Google OAuth URL generated",
            data: URL,
        });
    } catch (err) {
        console.log("[connectGoogle] Error:", err.message);
        return res.status(500).json({
            success: false,
            message: `Failed to initiate Google OAuth`,
        });
    }
};

const googleCallback = async (req, res) => {
    try {
        const { code, state, error } = req.query;
        if (error) {
            return res.status(400).json({
                success: false,
                message: "Google Authentication failed",
            });
        }

        // if (error) {
        //     return res.redirect(
        //         `${config.FRONTEND_URL}/integration?google=error&reason=${encodeURIComponent(String(error))}`,
        //     );
        // }

        if (!code || !state || typeof state !== "string") {
            return res.status(400).json({
                success: false,
                message: "Missing OAuth code or state",
            });
        }

        const decoded = jwt.verify(state, config.JWT_SECRET);
        if (decoded.purpose !== "google-oauth" || !decoded.userId) {
            return res.status(400).json({
                success: false,
                message: "Invalid Google auth state",
            });
        }

        const { tokens } = await googleOAuthClient.getToken(code);
        googleOAuthClient.setCredentials(tokens);

        const oauth2 = google.oauth2({
            version: "v2",
            auth: googleOAuthClient,
        });

        const { data: profile } = await oauth2.userinfo.get();
        if (!profile.id || !profile.email) {
            return res.status(400).json({
                success: false,
                message: "Unable to retrieve Google account profile",
            });
        }

        const filter = {
            userId: decoded.userId,
            provider: "google",
            providerAccountId: profile.id,
        };
        let connection = await Integration.findOne(filter).select(
            "+tokens.accessToken +tokens.refreshToken +tokens.expiresAt",
        );
        if (!connection) {
            connection = new Integration({
                ...filter,
                services: [],
                tokens: {},
            });
        }

        connection.services = [
            ...new Set([
                ...(connection.services || []),
                "gmail",
                "google_calendar",
            ]),
        ];

        connection.account = {
            ...connection.account?.toObject?.(),
            email: profile.email,
            displayName: profile.name || "",
            avatarUrl: profile.picture || "",
        };

        connection.scopes = tokens.scope ? tokens.scope.split(" ") : scopes;

        if (tokens.access_token) {
            connection.tokens.accessToken = encrypt(tokens.access_token);
        }
        if (tokens.refresh_token) {
            connection.tokens.refreshToken = encrypt(tokens.refresh_token);
        }
        if (tokens.expiry_date) {
            connection.tokens.expiresAt = new Date(tokens.expiry_date);
        }

        connection.status = "connected";
        connection.connectedAt = new Date();
        await connection.save();

        return res.redirect(`${config.FRONTEND_URL}/integration?google=connected`);
    } catch (err) {
        console.error("[googleCallback] Error:", err.message);
        return res.status(500).json({
            success: false,
            message: "Google callback error" + err,
        });
    }
};

const INSTAGRAM_SCOPES = ["instagram_basic", "instagram_content_publish"];

const connectInstagram = async (req, res) => {
    try {
        const userId = req.user._id;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const state = jwt.sign(
            {
                userId: String(userId),
                purpose: "instagram-oauth",
            },
            config.JWT_SECRET,
            { expiresIn: "10m" },
        );

        const params = new URLSearchParams({
            client_id: config.INSTAGRAM_APP_ID,
            config_id: config.INSTAGRAM_CONFIG_ID,
            display: "popup",
            override_default_response_type: true,
            redirect_uri: config.INSTAGRAM_REDIRECT_URI,
            response_type: "code",
            state: state,
            prompt: "login",
        });

        const URL = `https://www.facebook.com/dialog/oauth?${params.toString()}`;

        return res.status(200).json({
            success: true,
            message: "Instagram OAuth URL generated",
            data: URL,
        });
    } catch (err) {
        console.error("[connectInstagram] Error:", err.message);
        return res.status(500).json({
            success: false,
            message: "Failed to initiate Instagram OAuth",
        });
    }
};

const instagramCallback = async (req, res) => {
    try {
        const { code, state, error } = req.query;
        if (error) {
            return res.status(400).json({
                success: false,
                message: "Instagram Authentication failed",
            });
        }

        if (!code || !state || typeof state !== "string") {
            return res.status(400).json({
                success: false,
                message: "Missing Instagram code or state",
            });
        }
        const decoded = jwt.verify(state, config.JWT_SECRET);
        if (decoded.purpose !== "instagram-oauth" || !decoded.userId) {
            return res.status(400).json({
                success: false,
                message: "Invalid Instagram auth state",
            });
        }
        const tokenResponse = await axios.get(
            `https://graph.facebook.com/${config.INSTAGRAM_GRAPH_VERSION}/oauth/access_token`,
            {
                params: {
                    client_id: config.INSTAGRAM_APP_ID,
                    client_secret: config.INSTAGRAM_APP_SECRET,
                    redirect_uri: config.INSTAGRAM_REDIRECT_URI,
                    code: code,
                },
                timeout: 15000,
            },
        );
        console.log(tokenResponse);
        const userAccessToken = tokenResponse.data.access_token;

        const assignedAccount = await axios.get(
            `https://graph.facebook.com/${config.INSTAGRAM_GRAPH_VERSION}/me/assigned_instagram_accounts`,
            {
                params: {
                    fields: "id,username",
                    access_token: userAccessToken,
                },
                timeout: 15000,
            },
        );

        const instagramAccounts = assignedAccount.data.data;
        if (!instagramAccounts || instagramAccounts.length === 0) {
            console.log("No assigned Instagram account found for this user.");
            return res.redirect(`${config.FRONTEND_URL}/integration/instagram=error_no_account`);
        }
        const dynamicAccountId = instagramAccounts[0];

        const profile = await axios.get(
            `https://graph.facebook.com/${config.INSTAGRAM_GRAPH_VERSION}/${dynamicAccountId}`,
            {
                params: {
                    fields: "id,username,name",
                    access_token: userAccessToken,
                },
                timeout: 15000,
            },
        );

        const filter = {
            userId: decoded.userId,
            provider: "instagram",
            providerAccountId: profile.id,
        };

        let connection = await Integration.findOne(filter).select(
            "+tokens.accessToken",
        );

        if (!connection) {
            connection = new Integration({
                ...filter,
                services: [],
                tokens: {},
            });
        }

        connection.services = [
            ...new Set([...(connection.services || []), "instagram"]),
        ];

        connection.account = {
            ...connection.account?.toObject?.(),
            username: profile.username,
            displayName: profile.name || profile.username,
            avatarUrl: profile.picture || "",
        };

        connection.scopes = INSTAGRAM_SCOPES;

        if (userAccessToken) {
            connection.tokens.accessToken = encrypt(userAccessToken);
        }

        if (tokenResponse.data.expiry_date) {
            connection.tokens.expiresAt = null;
        }
        connection.status = "connected";
        connection.connectedAt = new Date();
        await connection.save();

        return res.redirect(
            `${config.FRONTEND_URL}/integration?instagram=connected`,
        );
    } catch (err) {
        console.error("[instagramCallback] Error:", err.message);
        return res.status(500).json({
            success: false,
            message: "Instagram callback error" + err,
        });
    }
};

const getIntegrations = async (req, res) => {
    try {
        const userId = req.user._id;

        const integration = await Integration.find({
            userId,
            status: "connected",
        }).select("-tokens");
        const googleIntegrations = integration.find((i) => i.provider === "google");
        const instagramIntegrations = integration.find(
            (i) => i.provider === "instagram",
        );

        return res.status(200).json({
            success: true,
            integrations: {
                gmail: {
                    connected: googleIntegrations?.services?.includes("gmail") || false,
                    email: googleIntegrations?.account?.email || null,
                    displayName: googleIntegrations?.account?.displayName || null,
                },
                google_calendar: {
                    connected: googleIntegrations?.services?.includes("google_calendar") || false,
                    email: googleIntegrations?.account?.email || null,
                    displayName: googleIntegrations?.account?.displayName || null
                },
                instagram: {
                    connected: instagramIntegrations?.services?.includes("instagram") || false,
                    username: instagramIntegrations?.account?.username || null,
                    displayName: instagramIntegrations?.account?.displayName || null,
                }
            }
        })
    } catch (err) {
        console.error("[getIntegrations] Error:", err.message);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve integrations",
        });
    }
};


const disConnectGoogle = async (req, res) => {
    try {
        const userId = req.user._id;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const deleted = await Integration.findOneAndDelete({ userId, provider: "google" });
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "No active Google integration found to disconnect"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Google disconnected successfully"
        })
    } catch (err) {
        console.error("[disConnectGoogle] Error:", err.message);
        return res.status(500).json({
            success: false,
            message: "Failed to Disconnect a Google"
        })
    }
}

const disConnectInstagram = async (req, res) => {
    try {
        const userId = req.user._id;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const deleted = await Integration.findOneAndDelete({ userId, provider: "instagram" });
        if (!deleted) {
            return res.status(404).json({
                success: false,
                message: "No active Instagram integration found to disconnect"
            })
        }

        return res.status(200).json({
            success: true,
            message: "Instagram disconnected successfully"
        })
    } catch (err) {
        console.error("[disConnectInstagram] Error:", err.message);
        return res.status(500).json({
            success: false,
            message: "Failed to Disconnect Instagram"
        })
    }
}

export default {
    connectGoogle,
    googleCallback,
    connectInstagram,
    instagramCallback,
    getIntegrations,
    disConnectGoogle,
    disConnectInstagram
};
