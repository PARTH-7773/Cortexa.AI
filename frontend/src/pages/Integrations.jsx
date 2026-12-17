import { ArrowLeft, ArrowUpRight, Check, Mail, Unplug } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { SlCalender } from "react-icons/sl";
import { FaInstagram } from "react-icons/fa";
import { Separator } from "@/components/ui/separator";
import Logo from "@/assets/Orbiting Circuit C Emblem.png";

import useIntegration from "@/features/integration/hooks/useIntegration";
import {
  markProviderDisconnected,
  setConnectingProvider,
  setDisconnectingProvider,
  setIntegrations,
  setIntegrationsError,
  setIntegrationsLoading,
  setSuccessMsg,
} from "@/features/integration/integrationSlice";
import {
  Card,
  CardContent,
  CardDescription,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const integrationsList = [
  {
    id: "email",
    name: "Email",
    description: "Send and manage emails through your AI agent.",
    icon: Mail,
    provider: "google",
  },
  {
    id: "google_calender",
    name: "Google Calender",
    description: "Manage your calender events using the AI agent.",
    icon: SlCalender,
    provider: "google",
  },
  {
    id: "instagram",
    name: "Instagram",
    description: "Publish images with AI-generated captions and hashtags",
    icon: FaInstagram,
    provider: "instagram",
  },
];

function Integrations() {
  const dispatch = useDispatch();
  const [headerHidden, setHeaderHidden] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  // const [success, setSuccess] = useState("");
  const [scrollProgress, setScrollProgress] = useState(0);
  const {
    error,
    notice,
    loading,
    integrations,
    successMsg,
    connectingProvider,
    disconnectingProvider,
  } = useSelector((state) => state.integrations);
  const {
    startConnectGoogle,
    startConnectInstagram,
    getAllIntegrations,
    DisconnectProvider,
    ConnectProvider,
  } = useIntegration();

  const mainRef = useRef(null);

  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;
    let rafId = null;

    const handleScroll = () => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        const currentY = el.scrollTop;
        const prevY = lastScrollTopRef.current;
        const maxScroll = el.scrollHeight - el.clientHeight;

        setScrollY(currentY);
        setScrollProgress(
          maxScroll > 0 ? Math.min(currentY / maxScroll, 1) : 0,
        );

        if (currentY <= 24) {
          setHeaderHidden(false);
        } else if (currentY > prevY + 4 && currentY > 64) {
          setHeaderHidden(true);
        } else if (currentY < prevY - 4) {
          setHeaderHidden(false);
        }

        lastScrollTopRef.current = currentY;
        rafId = null;
      });
    };

    el.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", handleScroll);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, []);

  const handleProviderConnect = async (_id) => {
    const id =
      _id == "email" || _id == "google_calender" ? "google" : "instagram";

    try {
      dispatch(setIntegrationsLoading(true));
      dispatch(setConnectingProvider(_id));
      if (
        String(_id) === "google" ||
        String(_id) === "email" ||
        String(_id) === "google_calender" ||
        String(_id) === "instagram"
      ) {
        const res = await ConnectProvider(id);
        if (!res.data) {
          throw new Error(`${String(_id)} authorization URL not received.`);
        }
        if (!res?.success) {
          dispatch(
            setIntegrationsError(
              res?.response?.data?.message ||
                "Something went wrong with Integration",
            ),
          );
          dispatch(setConnectingProvider(null));
        }

        window.location.assign(res.data);
        return;
      }
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.statusText ||
        err?.message ||
        "Somthing went wrong with Integrations";
      dispatch(setIntegrationsError(message));
    } finally {
      dispatch(setIntegrationsLoading(false));
    }
  };

  const lastScrollTopRef = useRef(0);

  const handleDisconnect = async (_id) => {
    const provider =
      _id === "email" || _id === "google_calender" ? "google" : "instagram";

    const confirmed = window.confirm(
      `Are you sure you want to disconnect ${provider.toUpperCase()}?`,
    );
    if (!confirmed) {
      return;
    }
    try {
      dispatch(setIntegrationsError(""));
      dispatch(setIntegrationsLoading(true));
      dispatch(setDisconnectingProvider(_id));

      const res = await DisconnectProvider(String(provider));
      if (res.success) {
        dispatch(markProviderDisconnected(provider));
        dispatch(
          setSuccessMsg(
            res?.data?.message ||
              res?.message ||
              `${provider.toUpperCase()} disconnected successfully`,
          ),
        );
      } else {
        dispatch(
          setIntegrationsError(
            res?.response?.data?.message ||
              "Something went wrong with Integration",
          ),
        );
      }
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.statusText ||
        err?.message ||
        "Something went wrong while disconnecting";
      dispatch(setIntegrationsError(message));
    } finally {
      dispatch(setDisconnectingProvider(null));
      dispatch(setIntegrationsLoading(false));
    }
  };

  useEffect(() => {
    if (!successMsg && !error) return;
    const timer = setTimeout(() => {
      if (successMsg) dispatch(setSuccessMsg(""));
      if (error) dispatch(setIntegrationsError(""));
    }, 3000);
    return () => clearTimeout(timer);
  }, [successMsg, error, dispatch]);

  const fetchAllIntegrations = async () => {
    try {
      const provider_res = await getAllIntegrations();
      if (provider_res.success) {
        dispatch(setIntegrations(provider_res.integrations));
      }
    } catch (err) {
      const message =
        err?.response?.data?.message ||
        err?.response?.statusText ||
        err?.message ||
        "Somthing went wrong";
      dispatch(setIntegrationsError(message));
    }
  };

  useEffect(() => {
    fetchAllIntegrations();
  }, []);

  return (
    <div className="h-screen min-w-screen overflow-auto bg-[#121317] bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,#2b2f3a_0%,#191b21_55%,#121317_100%)] text-white">
      <header
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className={`sticky top-0 z-30 flex shrink-0 items-center justify-between transition-all duration-300 will-change-transform ${
          headerHidden
            ? "pointer-events-none -translate-y-full opacity-0"
            : "translate-y-0 opacity-100"
        } ${
          scrollY > 20
            ? "h-14 border-b border-white/[0.09] bg-[#16181d]/80 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:px-6"
            : "h-16 bg-transparent px-4 sm:px-6"
        }`}
      >
        <div
          style={{
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            transitionDelay: headerHidden ? "0ms" : "40ms",
          }}
          className={`transition-all duration-500 will-change-transform ${
            headerHidden
              ? "-translate-y-2.5 opacity-0 blur-[2px]"
              : "translate-y-0 opacity-100 blur-0"
          }`}
        >
          <Link
            to={"/"}
            className="group flex items-center gap-1 rounded-xl py-1 pr-2 transition-colors"
          >
            {/* <span className="relative grid size-10 place-items-center rounded-lg bg-white text-zinc-900 shadow-[0_0_20px_rgba(255,255,255,0.14)] transition-all duration-300 ease-out group-hover:-rotate-6 group-hover:scale-105 group-hover:shadow-[0_0_24px_rgba(255,255,255,0.28)] active:scale-95">
                          <Workflow
                            size={17}
                            className="transition-transform duration-300 group-hover:rotate-12"
                          />
                        </span> */}
            <span className="relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-xl ">
              <img
                src={Logo}
                alt="Automation AI"
                className="size-5 h-full w-full object-contain transition-transform duration-300 ease-out group-hover:scale-95"
              />
            </span>

            <span className="font-brand text-xl tracking-widest text-zinc-100 transition-colors duration-200 group-hover:text-white">
              Cortexa
            </span>
          </Link>
        </div>

        <div
          style={{
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
            transitionDelay: headerHidden ? "0ms" : "110ms",
          }}
          className={`transition-all duration-500 will-change-transform ${
            headerHidden
              ? "-translate-y-2.5 opacity-0 blur-[2px]"
              : "translate-y-0 opacity-100 blur-0"
          }`}
        >
          <Link
            to={"/"}
            className="group flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/[0.1] hover:text-white active:scale-95"
          >
            <ArrowLeft
              size={14}
              className="transition-transform duration-200 ease-out group-hover:-translate-x-1"
            />
            <span>Back to chat</span>
          </Link>
        </div>
      </header>

      <div className="relative z-10 mx-auto max-w-3xl space-y-8">
        <div className="space-y-2">
          {/* <p className="text-xs font-medium uppercase tracking-[0.18em] text-violet-300/80">
                Settings/Integrations
              </p> */}
          <h1 className="text-3xl font-semibold tracking-tight">
            Integrations
          </h1>
          <p className="text-sm text-zinc-500">
            Connect your accounts and let Automate AI handle tasks for you.
          </p>
        </div>
        <Separator />
        {error && (
          <div className="flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs border-red-500/20 bg-red-500/[0.08]">
            <p className="text-sm text-red-300">{error}</p>
          </div>
        )}

        {successMsg && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs border-emerald-400/30 bg-emerald-500/10 text-emerald-200"`}
          >
            {/* : "border-red-400/30 bg-red-500/10 text-red-200" */}
            <p className="text-sm text-green-300">{successMsg}</p>
          </div>
        )}

        <div className="space-y-4">
          {integrationsList?.map((item) => {
            const integration = integrations[item?.id];
            const connected = Boolean(integration?.connected);
            const Icon = item.icon;
            const isConnecting = connectingProvider == item?.id;
            const isDisconnecting = disconnectingProvider == item?.id;
            return (
              <Card
                key={item.id}
                className={`rounded-2xl border border-white/10 bg-white/[0.04] text-white shadow-[0_20px_60px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl transition hover:border-white/25 hover:bg-white/[0.06]`}
              >
                <CardContent
                  className={`flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:justify-between`}
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white text-zinc-900 shadow-[0_8px_24px_rgba(255,255,255,0.1)]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-medium text-white">{item.name}</h2>

                        {connected && (
                          <Badge
                            variant="secondary"
                            className={`gap-1 border-emerald-400/20 bg-emerald-400/10 font-normal text-emerald-300`}
                          >
                            <Check className="h-3 w-3" />
                            Connected
                          </Badge>
                        )}

                        {/* {connected ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-green-500"></span>
                            <span className="text-xs text-green-300">
                              Connected
                            </span>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2">
                            <span className="h-2 w-2 rounded-full bg-red-500"></span>
                            <span className="text-xs text-red-300">
                              Disconnected
                            </span>
                          </div>
                        )} */}
                      </div>

                      <CardTitle className={`sr-only`}>{item.name}</CardTitle>
                      <CardDescription className="max-w-md leading-relaxed text-zinc-500">
                        {item.description}
                      </CardDescription>

                      {connected && (
                        <p className="pt-1 text-xs text-zinc-500">
                          {integration?.email ||
                            integration?.username ||
                            integration?.displayName}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 gap-2">
                    {connected ? (
                      <Button
                        variant="outline"
                        disabled={isDisconnecting}
                        onClick={() => handleDisconnect(item.id)}
                        className={`p-5 rounded-xl border-red-400/20 bg-red-400/[0.06] text-red-300 hover:bg-red-400/10 hover:text-red-200 `}
                      >
                        <Unplug className="mr-2 h-4 w-4" />
                        {isConnecting ? "Disconnecting.." : "Disconnect"}
                      </Button>
                    ) : (
                      <Button
                        disabled={isConnecting}
                        onClick={() => handleProviderConnect(item.id)}
                        className={
                          "p-2 flex items-center justify-center gap-1 rounded-xl border-0 bg-white text-zinc-900 hover:bg-zinc-200 hover:text-zinc-900"
                        }
                      >
                        {isConnecting ? "Connecting..." : "Connect"}
                        {!isConnecting && <ArrowUpRight className="h-4 w-4" />}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
              // <div key={item.id}>
              //   <h2>{item.name}</h2>
              //   <p>{item.description}</p>
              // </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default Integrations;
