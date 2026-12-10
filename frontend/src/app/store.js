import { configureStore } from "@reduxjs/toolkit";
import authReducer from "@/features/auth/authSlice";
import agentReducer from "@/features/agent/agentSlice";
import chatReducer from "@/features/chat/chatSlice";
import integrationsReducer from "@/features/integration/integrationSlice";
const store = configureStore({
  reducer: {
    auth: authReducer,
    agent: agentReducer,
    chat: chatReducer,
    integrations: integrationsReducer
  },
});

export default store;
