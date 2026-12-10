import { createSlice } from '@reduxjs/toolkit';

const defaultIntegrationState = (extra = {}) => ({
    connected: false,
    ...extra
})

const initialState = {
    integrations: {
        gmail: defaultIntegrationState({
            email: null,
            displayName: null,
        }),
        google_calendar: defaultIntegrationState({
            email: null,
            displayName: null
        }),
        instagram: defaultIntegrationState({
            username: null,
            displayName: null,
            avatarUrl: null
        })
    },
    loading: false,
    error: null,
    connectingProvider: null, // "google" | "instagram" | null
    disconnectingProvider: null, // "google" | "instagram" | null
    notice: null
}



const integrationsSlice = createSlice({
    name: 'integrations',
    initialState,
    reducers: {
        setIntegrationsLoading(state, action) {
            state.loading = Boolean(action.payload);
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
            if (payload.gmail) {
                state.integrations.gmail = {
                    ...state.integrations.gmail,
                    ...payload.gmail,
                    connected: Boolean(payload.gmail.connected)
                }
            }
            if (payload.google_calendar) {
                state.integrations.google_calendar = {
                    ...state.integrations.google_calendar,
                    ...payload.google_calendar,
                    connected: Boolean(payload.google_calendar.connected)
                }
            }
            if (payload.instagram) {
                state.integrations.instagram = {
                    ...state.integrations.instagram,
                    ...payload.instagram,
                    connected: Boolean(payload.instagram.connected)
                }
            }
        },
        markProviderDisconnected(state, action) {
            const provider = action.payload;
            if (provider === "google") {
                state.integrations.gmail = defaultIntegrationState({
                    email: null,
                    displayName: null
                })
                state.integrations.google_calendar = defaultIntegrationState({
                    email: null,
                    displayName: null,
                });
            }else if (provider === "instagram") {
                state.integrations.instagram = defaultIntegrationState({
                    username: null,
                    displayName: null,
                    avatarUrl: null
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
            state.loading = false
            state.connectingProvider = null;
            state.disconnectingProvider = null;
            state.error = null;
            state.notice = null;
        }
    }
})

export const {
    setIntegrationsLoading,setIntegrationsError,setIntegrations,setIntegrationNotice,setDisconnectingProvider,setConnectingProvider,resetIntegrationsState,markProviderDisconnected,clearIntegrationNotice
} = integrationsSlice.actions

export default integrationsSlice.reducer