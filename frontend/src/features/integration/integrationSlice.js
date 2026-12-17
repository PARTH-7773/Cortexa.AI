import { createSlice } from "@reduxjs/toolkit";

const defaultIntegrationState = (extra = {}) => ({
  connected: false,
  ...extra,
});

const initialState = {
  integrations: {
    email: defaultIntegrationState({
      email: null,
      displayName: null,
    }),
    google_calender: defaultIntegrationState({
      email: null,
      displayName: null,
    }),
    instagram: defaultIntegrationState({
      username: null,
      displayName: null,
      avatarUrl: null,
    }),
  },
  successMsg: null,
  loading: false,
  error: null,
  connectingProvider: null, // "google" | "instagram" | null
  disconnectingProvider: null, // "google" | "instagram" | null
  notice: null,
};

const integrationsSlice = createSlice({
  name: "integrations",
  initialState,
  reducers: {
    setIntegrationsLoading(state, action) {
      state.loading = Boolean(action.payload);
      if (action.payload) {
        state.error = null;
      }
    },
    setSuccessMsg(state, action) {
      state.successMsg = action.payload || null;
      if (action.payload) {
        state.error = null;
      }
    },
    setConnectingProvider(state, action) {
      state.connectingProvider = action.payload || null;
      if (action.payload) {
        state.error = null;
      }
    },
    setDisconnectingProvider(state, action) {
      state.disconnectingProvider = action.payload || null;
      if (action.payload) {
        state.error = null;
      }
    },
    setIntegrationsError(state, action) {
      state.error = action.payload || "Somthing went wrong with Integrations";
      state.loading = false;
      state.connectingProvider = null;
      state.disconnectingProvider = null;
    },
    setIntegrations(state, action) {
      const payload = action.payload || {};
      if (payload.email) {
        state.integrations.email = {
          ...state.integrations.email,
          ...payload.email,
          connected: Boolean(payload.email.connected),
        };
      }
      if (payload.google_calender) {
        state.integrations.google_calender = {
          ...state.integrations.google_calender,
          ...payload.google_calender,
          connected: Boolean(payload.google_calender.connected),
        };
      }
      if (payload.instagram) {
        state.integrations.instagram = {
          ...state.integrations.instagram,
          ...payload.instagram,
          connected: Boolean(payload.instagram.connected),
        };
      }
    },
    markProviderDisconnected(state, action) {
      const provider = action.payload;
      if (provider === "google") {
        state.integrations.email = defaultIntegrationState({
          email: null,
          displayName: null,
        });
        state.integrations.google_calender = defaultIntegrationState({
          email: null,
          displayName: null,
        });
      } else if (provider === "instagram") {
        state.integrations.instagram = defaultIntegrationState({
          username: null,
          displayName: null,
          avatarUrl: null,
        });
      }
      state.disconnectingProvider = null;
      state.error = null;
    },
    setIntegrationNotice(state, action) {
      state.notice = action.payload || null;
    },
    clearIntegrationNotice(state) {
      state.notice = null;
      state.error = null;
    },
    resetIntegrationsState(state) {
      state.integrations = initialState.integrations;
      state.loading = false;
      state.connectingProvider = null;
      state.disconnectingProvider = null;
      state.error = null;
      state.notice = null;
    },
  },
});

export const {
  setIntegrationsLoading,
  setSuccessMsg,
  setIntegrationsError,
  setIntegrations,
  setIntegrationNotice,
  setDisconnectingProvider,
  setConnectingProvider,
  resetIntegrationsState,
  markProviderDisconnected,
  clearIntegrationNotice,
} = integrationsSlice.actions;

export default integrationsSlice.reducer;
