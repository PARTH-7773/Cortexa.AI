import { useCallback, useEffect } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";

import useAuth from "@/features/auth/hooks/useAuth";
import {
  selectAuthInitialized,
  selectAuthLoading,
  selectUser,
  setInitialized,
  setLoading,
  setUser,
} from "@/features/auth/authSlice";
import Protectedroute from "@/components/ProtectedRoute";
import CortexaLoader from "@/components/CortexaLoader";
import Agents from "@/pages/Agents";
import OldAgents from "@/pages/AI-UI-Pages/Agents";
import Integrations from "@/pages/Integrations";
import CreateAgent from "@/pages/CreateAgent";
import Login from "@/pages/Login";
import NotFound from "@/pages/NotFound";
import NewHome from "./pages/NewHome";
import {
  clearAgents,
  setAgentError,
  setAgentLoading,
  setAgents,
} from "./features/agent/agentSlice";
import useAgent from "./features/agent/hooks/useAgent";
import Home from "./pages/Home";

import AIIntegration from "@/pages/AI-UI-Pages/Integrations copy";
import {
  resetIntegrationsState,
  setIntegrations,
  setIntegrationsError,
  setIntegrationsLoading,
} from "./features/integration/integrationSlice";
import useIntegration from "./features/integration/hooks/useIntegration";

const protectedRoute = [
  "/",
  "/home",
  "/agents",
  "/agents/new",
  "/agents/old",
  "/agent/new",
  "/integration",
];

function App() {
  const { getMe } = useAuth();
  const { getAllAgent } = useAgent();
  const { getAllIntegrations } = useIntegration();
  const dispatch = useDispatch();
  const location = useLocation();

  const user = useSelector(selectUser);
  const initialized = useSelector(selectAuthInitialized);
  const loading = useSelector(selectAuthLoading);

  useEffect(() => {
    if (location.pathname === "/login" && initialized) {
      return;
    }

    if (initialized && user) return;

    let isMounted = true;

    async function fetchUser() {
      dispatch(setLoading(true));
      try {
        const res = await getMe();
        if (!isMounted) return;
        dispatch(setUser(res?.user ?? null));
      } catch (error) {
        if (!isMounted) return;
        dispatch(setUser(null));
      } finally {
        if (!isMounted) return;
        dispatch(setLoading(false));
        dispatch(setInitialized());
      }
    }

    fetchUser();

    return () => {
      isMounted = false;
    };
  }, [location.pathname, initialized, user, getMe, dispatch]);

  const fetchAllAgent = useCallback(async () => {
    try {
      dispatch(setAgentLoading(true));
      const result = await getAllAgent();
      const list = result?.agent ?? result?.agents ?? result ?? [];
      dispatch(setAgents(list));
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        error?.response?.statusText ||
        error?.message ||
        "Failed to load agents";
      dispatch(setAgentError(message));
    } finally {
      dispatch(setAgentLoading(false));
    }
  }, [dispatch, getAllAgent]);

  const fetchAllIntegrations = useCallback(async () => {
    try {
      dispatch(setIntegrationsLoading(true));
      const result = await getAllIntegrations();
      console.log(result);
      const payload =
        result?.integrations ?? result?.data?.integrations ?? result ?? {};
      dispatch(setIntegrations(payload));
    } catch (error) {
      const message =
        error?.response?.data?.message ||
        error?.response?.statusText ||
        error?.message ||
        "Failed to load integrations";
      dispatch(setIntegrationsError(message));
    } finally {
      dispatch(setIntegrationsLoading(false));
    }
  }, [dispatch, getAllIntegrations]);

  useEffect(() => {
    if (!user) {
      dispatch(clearAgents());
      dispatch(resetIntegrationsState());
      return;
    }
    fetchAllAgent();
  }, [user, fetchAllAgent, dispatch]);

  if (protectedRoute.includes(location.pathname) && (!initialized || loading)) {
    return (
      <CortexaLoader
        label="Verifying session"
        sublabel="Securing your Cortexa workspace"
      />
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Protected Studio Routes */}
      <Route element={<Protectedroute />}>
        <Route path="/" element={<Home />} />
        <Route path="/home" element={<Home />} />
        <Route path="/new/home" element={<NewHome />} />
        <Route path="/old/home" element={<Navigate to="/" replace />} />
        <Route path="/agents/old" element={<Agents />} />
        <Route path="/agents" element={<OldAgents />} />
        <Route path="/agents/new" element={<CreateAgent />} />
        <Route path="/agent/new" element={<CreateAgent />} />
        <Route path="/ai-integration" element={<Integrations />} />
        <Route path="/integration" element={<AIIntegration />} />
      </Route>

      {/* 404 Not Found */}
      <Route path="*" element={<NotFound />} />
    </Routes>
  );
}

export default App;
