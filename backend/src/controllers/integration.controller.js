import jwt from 'jsonwebtoken'

import config from "../config/ENV.config.js";
import { googleOAuthClient, scopes } from "../config/googleOAuth.js";

const connectGoogle = async (req, res) => {
    try {

        const userId = req.user._id;

        const state = jwt.sign({
            userId,
            perpose: "google-oauth"
        }, config.JWT_SECRET, { expiresIn: "10m" })
        const URL = googleOAuthClient.generateAuthUrl({
            access_type: "offline",
            scope: scopes,
            state: state
        })

        return res.status(200).json({
            success: true,
            message: "Google OAuth successfully connected",
            data: url
        })

    } catch (err) {
        console.log(err.message);
        return res.status(500).json({
            success: false,
            message: `Error in Integrations ${err.message}`,
        });
    }
}

const googleCallback = async (req, res) => {
    try {
        
    } catch (error) {
        
    }
}


export default {connectGoogle, googleCallback}                   