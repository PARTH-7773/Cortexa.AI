import jwt from "jsonwebtoken";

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
                userId,
                purpose: "google-oauth",
            },
            config.JWT_SECRET,
            { expiresIn: "10m" },
        );
        const URL = googleOAuthClient.generateAuthUrl({
            access_type: "offline",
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
                message: "Invalid auth state",
            });
        }

        const oauthClient = googleOAuthClient()
        const { tokens } = oauthClient = await googleOAuthClient.getToken(code);
        oauthClient.setCredentials(tokens);
        // const { tokens } = await googleOAuthClient.getToken(code);
        // googleOAuthClient.setCredentials(tokens);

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
                ...Integration(connection.services || []),
                "gmail",
                "google_calendar",
            ])
        ]

        connection.account = {
            ...connection.account?.toObject?.(),
            email: profile.email,
            displayName: profile.name || "",
        }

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
        await connection.save()

        return res.redirect(`${config.FRONTEND_URL}/integration?google=connected`)
    } catch (err) {
        return res.status(500).json({
            success: false,
            message: "Google callback error" + err
        })
    }
};

export default { connectGoogle, googleCallback };
