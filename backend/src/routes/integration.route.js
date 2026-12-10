import express from "express";

import authMiddleware from '../middlewares/auth.middleware.js'
import integrationController from '../controllers/integration.controller.js'

const integrationRouter = express.Router();

integrationRouter.get('/google/connect', authMiddleware, integrationController.connectGoogle);
integrationRouter.get("/google/callback", integrationController.googleCallback)

integrationRouter.get("/instagram/connect", authMiddleware, integrationController.connectInstagram)
integrationRouter.get("/instagram/callback",  integrationController.instagramCallback)

integrationRouter.get("/google/disconnect", authMiddleware, integrationController.disConnectGoogle);
integrationRouter.get("/instagram/disconnect", authMiddleware, integrationController.disConnectInstagram);

integrationRouter.get('/all', authMiddleware, integrationController.getIntegrations)

export default integrationRouter