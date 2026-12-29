import {
  ArrowUp,
  Bot,
  Check,
  ChevronUp,
  Loader2,
  LogOut,
  Plus,
  Search,
  Send,
  Settings2,
  Sparkles,
  UserRound,
  Workflow,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useLenis } from "lenis/react";
import "lenis/dist/lenis.css";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import useAuth from "@/features/auth/hooks/useAuth";
import { setError, setUser } from "@/features/auth/authSlice";
import useAgent from "@/features/agent/hooks/useAgent";
import {
  clearAgents,
  setAgents,
  setSelectedAgentId,
} from "@/features/agent/agentSlice";
import useChat from "@/features/chat/hooks/useChat";
import { setNewMessage } from "@/features/chat/chatSlice";
import Logo from "@/assets/Orbiting Circuit C Emblem.png";
import MarkdownMessage from "@/components/MarkdownMessage";

const STARTER_PROMPTS = [
  "Send an email to rahul@example.com about the project update",
  "Compare top tech stacks for a real-time dashboard",
  "Break down a weekly sprint plan with clear milestones",
];

function getAgentId(agent) {
  return agent?._id || agent?.id || "";
}

function ModernReveal({
  children,
  delay = 0,
  y = 18,
  scale = 0.985,
  blur = 6,
  className = "",
}) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const id = requestAnimationFrame(() => setVisible(true));
    return () => cancelAnimationFrame(id);
  }, []);

  return (
    <div
      className={className}
      style={{
        opacity: visible ? 1 : 0,
        filter: visible ? "blur(0px)" : `blur(${blur}px)`,
        transform: visible
          ? "translate3d(0, 0, 0) scale(1)"
          : `translate3d(0, ${y}px, 0) scale(${scale})`,
        transition: `opacity 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, transform 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, filter 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms`,
        willChange: "opacity, transform, filter",
      }}
    >
      {children}
    </div>
  );
}

function Home() {
  const { logout } = useAuth();
  const { getAllAgent } = useAgent();
  const { chat, agentChat } = useChat();
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();

  const user = useSelector((state) => state.auth?.user);
  const reduxAgents = useSelector((state) => state.agent?.agents);
  const selectedAgentId = useSelector((state) => state.agent?.selectedAgentId);
  const messages = useSelector((state) => state.chat?.messages || []);

  const agentsList = useMemo(
    () => (Array.isArray(reduxAgents) ? reduxAgents : []),
    [reduxAgents],
  );

  const [loadingAgents, setLoadingAgents] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [isSending, setIsSending] = useState(false);

  // Searchable Agent Switcher Popover State
  const [agentMenuOpen, setAgentMenuOpen] = useState(false);
  const [agentSearch, setAgentSearch] = useState("");

  // Toast & Scroll UI State
  const [toast, setToast] = useState(null);
  const [toastClosing, setToastClosing] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [spotlight, setSpotlight] = useState({ x: 0, y: 0, active: false });

  const scrollContainerRef = useRef(null);
  const heroRef = useRef(null);
  const composerRef = useRef(null);
  const searchInputRef = useRef(null);
  const textareaRef = useRef(null);
  const lastScrollTopRef = useRef(0);
  const chatEndRef = useRef(null);
  const hasSentMessageRef = useRef(false);
  const prevMessagesLenRef = useRef(messages.length);
  const shownToastKeyRef = useRef(null);
  const hasFetchedAgentsRef = useRef(false);
  const closeToastTimerRef = useRef(null);

  const activeAgent = useMemo(() => {
    if (!selectedAgentId || !agentsList.length) return null;
    return (
      agentsList.find(
        (a) => String(getAgentId(a)) === String(selectedAgentId),
      ) || null
    );
  }, [agentsList, selectedAgentId]);

  const filteredAgents = useMemo(() => {
    const q = agentSearch.trim().toLowerCase();
    if (!q) return agentsList;
    return agentsList.filter((agent) =>
      (agent?.name || "").toLowerCase().includes(q),
    );
  }, [agentsList, agentSearch]);

  const activeAgentName = activeAgent?.name || "Direct LLM";

  const menuContent =
    "rounded-2xl border border-white/10 bg-[#1d2026]/95 p-1.5 text-zinc-100 shadow-2xl shadow-black/50 backdrop-blur-xl";
  const menuItem =
    "flex items-center gap-2.5 rounded-xl py-2.5 text-zinc-300 focus:bg-white/10 focus:text-white";
  const menuSeparator = "bg-white/10";
  const iconBtn =
    "size-9 rounded-xl border border-white/10 bg-white/[0.05] p-0 text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95";

  useLenis(({ scroll, limit, progress }) => {
    const prevY = lastScrollTopRef.current;
    setScrollY(scroll);
    setScrollProgress(limit > 0 ? Math.min(Math.max(progress, 0), 1) : 0);

    if (scroll <= 24) {
      setHeaderHidden(false);
    } else if (scroll > prevY + 4 && scroll > 64) {
      setHeaderHidden(true);
    } else if (scroll < prevY - 4) {
      setHeaderHidden(false);
    }
    lastScrollTopRef.current = scroll;
  });

  const fetchUserAgents = useCallback(async () => {
    setLoadingAgents(true);
    try {
      const result = await getAllAgent();
      const list = result?.agent ?? result?.agents ?? result ?? [];
      dispatch(setAgents(Array.isArray(list) ? list : []));
    } catch {
      // Keep existing state if fetch fails
    } finally {
      setLoadingAgents(false);
    }
  }, [dispatch, getAllAgent]);

  useEffect(() => {
    if ("scrollRestoration" in window.history) {
      window.history.scrollRestoration = "manual";
    }
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    lastScrollTopRef.current = 0;
  }, []);

  useEffect(() => {
    if (hasFetchedAgentsRef.current || agentsList.length > 0) return;
    hasFetchedAgentsRef.current = true;
    fetchUserAgents();
  }, [fetchUserAgents, agentsList.length]);

  useEffect(() => {
    const stateAgentId =
      location.state?.selectedAgentId ||
      getAgentId(location.state?.selectedAgent);

    if (stateAgentId) {
      dispatch(setSelectedAgentId(stateAgentId));
    }
  }, [location.state, dispatch]);

  useEffect(() => {
    if (!agentMenuOpen) return;

    const focusTimer = setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);

    const handleClickOutside = (e) => {
      if (composerRef.current && !composerRef.current.contains(e.target)) {
        setAgentMenuOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        setAgentMenuOpen(false);
        textareaRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      clearTimeout(focusTimer);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [agentMenuOpen]);

  useEffect(() => {
    const incomingToast = location.state?.toast;
    if (!incomingToast?.title) return;

    const toastKey =
      incomingToast.id ??
      `${incomingToast.title}-${incomingToast.description || ""}`;
    if (shownToastKeyRef.current === toastKey) return;
    shownToastKeyRef.current = toastKey;

    if (closeToastTimerRef.current) {
      clearTimeout(closeToastTimerRef.current);
      closeToastTimerRef.current = null;
    }

    setToastClosing(false);
    setToast(incomingToast);

    const { toast: _ignored, ...restState } = location.state || {};
    navigate(location.pathname, {
      replace: true,
      state: Object.keys(restState).length ? restState : null,
    });
  }, [location.pathname, location.state, navigate]);

  useEffect(() => {
    if (!toast) return;
    const closeTimer = setTimeout(() => setToastClosing(true), 3500);
    const removeTimer = setTimeout(() => {
      setToast(null);
      setToastClosing(false);
    }, 3760);

    return () => {
      clearTimeout(closeTimer);
      clearTimeout(removeTimer);
    };
  }, [toast]);

  useEffect(() => {
    return () => {
      if (closeToastTimerRef.current) clearTimeout(closeToastTimerRef.current);
    };
  }, []);

  function handleCloseToast() {
    setToastClosing(true);
    if (closeToastTimerRef.current) clearTimeout(closeToastTimerRef.current);
    closeToastTimerRef.current = setTimeout(() => {
      setToast(null);
      setToastClosing(false);
    }, 260);
  }

  useEffect(() => {
    const prevLen = prevMessagesLenRef.current;
    prevMessagesLenRef.current = messages.length;

    if (!hasSentMessageRef.current) return;
    if (messages.length <= prevLen && !isSending) return;

    const id = requestAnimationFrame(() => {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTo({
          top: container.scrollHeight,
          behavior: "smooth",
        });
      } else {
        chatEndRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "end",
        });
      }
    });

    return () => cancelAnimationFrame(id);
  }, [messages.length, isSending]);

  const handleContainerScroll = (e) => {
    const el = e.currentTarget;
    const currentTop = el.scrollTop;
    const maxScroll = el.scrollHeight - el.clientHeight;
    const prevTop = lastScrollTopRef.current;

    setScrollY(currentTop);
    setScrollProgress(
      maxScroll > 0 ? Math.min(Math.max(currentTop / maxScroll, 0), 1) : 0,
    );

    if (currentTop <= 24) {
      setHeaderHidden(false);
    } else if (currentTop > prevTop + 4 && currentTop > 64) {
      setHeaderHidden(true);
    } else if (currentTop < prevTop - 4) {
      setHeaderHidden(false);
    }

    lastScrollTopRef.current = currentTop;
  };

  const handleHeroMouseMove = (e) => {
    if (!heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    setSpotlight({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      active: true,
    });
  };

  async function handleLogout() {
    try {
      const result = await logout();
      dispatch(setUser(result?.user || null));
      dispatch(clearAgents());
    } catch (error) {
      dispatch(setError(error.message));
      dispatch(setUser(null));
      dispatch(clearAgents());
    }
  }

  const handleSelectAgent = (id) => {
    dispatch(setSelectedAgentId(id));
    setAgentMenuOpen(false);
    setAgentSearch("");
    textareaRef.current?.focus();
  };

  const sendMessage = async (rawText) => {
    const clean = rawText.trim();
    if (!clean || isSending) return;

    hasSentMessageRef.current = true;
    setIsSending(true);
    setPrompt("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    dispatch(setNewMessage({ role: "user", context: clean }));

    try {
      const payload = selectedAgentId
        ? { message: clean, agentId: selectedAgentId }
        : { message: clean };

      if (!activeAgent) {
        const result = await chat(payload);
        dispatch(
          setNewMessage({
            role: "assistant",
            context:
              result?.aiMessage || result?.message || "Something went wrong..!",
          }),
        );
      } else {
        const result = await agentChat(clean, activeAgent.name);
        dispatch(
          setNewMessage({
            role: "assistant",
            context: result?.aiMessage || "Something went wrong..!",
          }),
        );
      }
    } catch (error) {
      const errMsg =
        error?.response?.data?.message ||
        error?.message ||
        "Failed to get a response from the assistant.";
      dispatch(
        setNewMessage({
          role: "assistant",
          context: errMsg,
        }),
      );
    } finally {
      setIsSending(false);
    }
  };

  function handleSubmit(e) {
    e.preventDefault();
    sendMessage(prompt);
  }

  function handleTextareaKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(prompt);
    }
  }

  function handleTextareaChange(e) {
    setPrompt(e.target.value);
    e.target.style.height = "auto";
    e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
  }

  return (
    <div className="relative flex h-dvh flex-col overflow-hidden bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,#2b2f3a_0%,#191b21_55%,#121317_100%)] text-white">
      <style>{`
        @keyframes liquidRimSpin {
          0% {
            transform: rotate(0deg) scale(1.06);
          }
          50% {
            transform: rotate(180deg) scale(1.12);
          }
          100% {
            transform: rotate(360deg) scale(1.06);
          }
        }

        @keyframes liquidSheen {
          0% {
            background-position: 0% 50%;
          }
          50% {
            background-position: 100% 50%;
          }
          100% {
            background-position: 0% 50%;
          }
        }

        .liquid-border-shell {
          position: relative;
          border-radius: 26px;
          padding: 1.5px;
          background: rgba(255, 255, 255, 0.08);
          box-shadow:
            0 24px 70px rgba(0, 0, 0, 0.55),
            0 0 36px rgba(139, 92, 246, 0.08);
          overflow: hidden;
        }

        .liquid-border-shell::before {
          content: "";
          position: absolute;
          inset: -95%;
          background: conic-gradient(
            from 0deg,
            rgba(255, 255, 255, 0.14) 0deg,
            rgba(255, 255, 255, 0.92) 42deg,
            rgba(167, 139, 250, 0.85) 84deg,
            rgba(56, 189, 248, 0.72) 126deg,
            rgba(251, 191, 36, 0.65) 164deg,
            rgba(255, 255, 255, 0.16) 215deg,
            rgba(255, 255, 255, 0.78) 285deg,
            rgba(196, 181, 253, 0.65) 325deg,
            rgba(255, 255, 255, 0.14) 360deg
          );
          animation: liquidRimSpin 8.5s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite;
          filter: blur(1.2px);
          will-change: transform;
        }

        .liquid-border-inner {
          position: relative;
          z-index: 1;
          border-radius: 24.5px;
          background:
            radial-gradient(circle at 18% 12%, rgba(255, 255, 255, 0.06), transparent 55%),
            linear-gradient(180deg, rgba(24, 27, 35, 0.94) 0%, rgba(15, 17, 23, 0.96) 100%);
          backdrop-filter: blur(24px);
        }

        .liquid-card-subtle {
          position: relative;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.1);
          background: linear-gradient(
            135deg,
            rgba(255, 255, 255, 0.055) 0%,
            rgba(255, 255, 255, 0.02) 55%,
            rgba(167, 139, 250, 0.04) 100%
          );
          box-shadow:
            0 12px 32px rgba(0, 0, 0, 0.35),
            inset 0 1px 0 rgba(255, 255, 255, 0.12);
          transition:
            transform 260ms cubic-bezier(0.16, 1, 0.3, 1),
            border-color 260ms ease,
            box-shadow 260ms ease;
        }

        .liquid-card-subtle::before {
          content: "";
          position: absolute;
          inset: 0;
          background: linear-gradient(
            115deg,
            transparent 20%,
            rgba(255, 255, 255, 0.12) 45%,
            rgba(167, 139, 250, 0.14) 55%,
            transparent 80%
          );
          background-size: 220% 220%;
          background-position: 0% 50%;
          opacity: 0;
          transition: opacity 300ms ease;
          pointer-events: none;
        }

        .liquid-card-subtle:hover {
          border-color: rgba(255, 255, 255, 0.24);
          box-shadow:
            0 16px 40px rgba(0, 0, 0, 0.45),
            0 0 22px rgba(167, 139, 250, 0.12),
            inset 0 1px 0 rgba(255, 255, 255, 0.24);
        }

        .liquid-card-subtle:hover::before {
          opacity: 1;
          animation: liquidSheen 2.4s ease infinite;
        }

        .cortexa-scroll {
          scrollbar-width: thin;
          scrollbar-color: rgba(255, 255, 255, 0.24) transparent;
        }
        .cortexa-scroll::-webkit-scrollbar {
          width: 8px;
        }
        .cortexa-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .cortexa-scroll::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.22);
          border-radius: 9999px;
        }
        .cortexa-scroll::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.36);
        }

        @keyframes msgPop {
          0% {
            opacity: 0;
            transform: translate3d(0, 14px, 0) scale(0.985);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }
        .animate-msg-pop {
          animation: msgPop 380ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        @keyframes popoverUp {
          0% {
            opacity: 0;
            transform: translate3d(0, 10px, 0) scale(0.97);
            filter: blur(4px);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
            filter: blur(0px);
          }
        }
        .animate-popover-up {
          animation: popoverUp 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        @keyframes toastSlideInRight {
          0% {
            opacity: 0;
            transform: translate3d(28px, 0, 0) scale(0.98);
          }
          100% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
        }

        @keyframes toastSlideOutRight {
          0% {
            opacity: 1;
            transform: translate3d(0, 0, 0) scale(1);
          }
          100% {
            opacity: 0;
            transform: translate3d(28px, 0, 0) scale(0.98);
          }
        }

        .animate-toast-in-right {
          animation: toastSlideInRight 340ms cubic-bezier(0.16, 1, 0.3, 1) both;
        }

        .animate-toast-out-right {
          animation: toastSlideOutRight 260ms cubic-bezier(0.4, 0, 1, 1) forwards;
        }
      `}</style>

      {/* Top Scroll Progress Bar */}
      <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-white/[0.06]">
        <div
          className="h-full origin-left bg-gradient-to-r from-violet-400 via-white to-zinc-300 shadow-[0_0_12px_rgba(255,255,255,0.6)] transition-transform duration-100 ease-out"
          style={{ transform: `scaleX(${scrollProgress})` }}
        />
      </div>

      {/* Ambient Glow */}
      <div
        aria-hidden
        className="pointer-events-none fixed left-1/2 top-[-120px] h-[340px] w-[620px] -translate-x-1/2 animate-pulse rounded-full bg-white/[0.04] blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.35)_100%)]"
      />

      <div className="relative z-10 flex min-h-0 flex-1 flex-col">
        {/* Auto-Hiding Glass Header */}
        <header
          style={{
            transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
          }}
          className={`z-30 flex shrink-0 items-center justify-between transition-all duration-300 will-change-transform ${
            headerHidden
              ? "pointer-events-none -translate-y-full opacity-0"
              : "translate-y-0 opacity-100"
          } ${
            scrollY > 20
              ? "h-14 border-b border-white/[0.09] bg-[#16181d]/80 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:px-6"
              : "h-16 border-b border-white/[0.06] bg-transparent px-4 sm:px-6"
          }`}
        >
          <Link
            to="/"
            className="group flex items-center gap-1.5 rounded-xl py-1 pr-2 transition-colors"
          >
            <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl">
              <img
                src={Logo}
                alt="Cortexa"
                className="size-full object-contain transition-transform duration-300 ease-out group-hover:scale-95"
              />
            </span>
            <span className="font-brand text-xl tracking-widest text-zinc-100 transition-colors duration-200 group-hover:text-white">
              Cortexa
            </span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/agent/new"
              className="group hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-medium text-zinc-200 transition-all duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95 sm:inline-flex"
            >
              <Plus
                size={14}
                className="transition-transform duration-200 group-hover:rotate-90"
              />
              <span>New Agent</span>
            </Link>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Open workflows menu"
                    className={`${iconBtn} cursor-pointer`}
                  />
                }
              >
                <Workflow size={17} />
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={`w-56 ${menuContent}`}
              >
                <DropdownMenuItem
                  className={`${menuItem} cursor-pointer`}
                  render={<Link to="/agents" />}
                >
                  <Bot strokeWidth={2.5} className="size-4" />
                  <span>My Agents ({agentsList.length})</span>
                </DropdownMenuItem>

                <DropdownMenuSeparator className={menuSeparator} />

                <DropdownMenuItem
                  className={`${menuItem} cursor-pointer`}
                  render={<Link to="/agent/new" />}
                >
                  <Plus strokeWidth={2.5} className="size-4" />
                  <span>Create New Agent</span>
                </DropdownMenuItem>

                <DropdownMenuItem
                  className={`${menuItem} cursor-pointer`}
                  render={<Link to="/integration" />}
                >
                  <Settings2 className="size-4" strokeWidth={2.5} />
                  <span>Integration</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <DropdownMenu>
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    aria-label="Open profile menu"
                    className="flex size-9 w-fit cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.05] p-0 text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95"
                  />
                }
              >
                {user?.profilePicture ? (
                  <img
                    src={user.profilePicture}
                    alt={user?.name || "Profile"}
                    referrerPolicy="no-referrer"
                    className="size-full rounded-xl object-cover"
                  />
                ) : (
                  <UserRound
                    size={17}
                    strokeWidth={2.5}
                    className="size-4.5 text-zinc-300"
                  />
                )}
              </DropdownMenuTrigger>
              <DropdownMenuContent
                align="end"
                className={`w-64 ${menuContent}`}
              >
                <div className="flex items-center gap-3 px-3 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">
                      {user?.name || "User"}
                    </p>
                    <p className="truncate text-xs text-zinc-400">
                      {user?.email || ""}
                    </p>
                  </div>
                </div>

                <DropdownMenuSeparator className={menuSeparator} />

                <DropdownMenuItem
                  onClick={handleLogout}
                  className="cursor-pointer gap-2.5 rounded-xl py-2.5 text-sm font-medium text-red-400 transition focus:bg-red-500/10 focus:text-red-400"
                >
                  <LogOut strokeWidth={2.5} className="size-4" />
                  <span>Logout</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <div
          ref={scrollContainerRef}
          onScroll={handleContainerScroll}
          data-lenis-prevent
          className="cortexa-scroll min-h-0 flex-1 overflow-y-auto"
        >
          <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
            {messages.length === 0 ? (
              <div className="flex min-h-[54vh] flex-col justify-center space-y-6">
                {/* Hero Card with Liquid Metallic Rim Animation */}
                <ModernReveal delay={40} y={18} blur={6}>
                  <div className="liquid-border-shell">
                    <section
                      ref={heroRef}
                      onMouseMove={handleHeroMouseMove}
                      onMouseLeave={() =>
                        setSpotlight((prev) => ({ ...prev, active: false }))
                      }
                      className="liquid-border-inner relative p-6 sm:p-7"
                    >
                      <div
                        aria-hidden
                        className="pointer-events-none absolute -inset-px rounded-[24.5px] transition-opacity duration-500"
                        style={{
                          opacity: spotlight.active ? 1 : 0,
                          background: `radial-gradient(420px circle at ${spotlight.x}px ${spotlight.y}px, rgba(255,255,255,0.08), transparent 65%)`,
                        }}
                      />

                      <div className="relative z-10">
                        <div className="inline-flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-zinc-300">
                          <Sparkles size={12} className="text-violet-300" />
                          <span>
                            {user?.name
                              ? `Welcome back, ${user.name}`
                              : "Cortexa AI Workspace"}
                          </span>
                        </div>

                        <h1 className="mt-3.5 text-2xl font-semibold tracking-tight sm:text-3xl">
                          What can we automate today?
                        </h1>
                        <p className="mt-1.5 max-w-xl text-sm text-zinc-400">
                          Switch between{" "}
                          <span className="font-medium text-zinc-200">
                            {activeAgentName}
                          </span>{" "}
                          or any of your agents directly from the prompt bar
                          below.
                        </p>
                      </div>
                    </section>
                  </div>
                </ModernReveal>

                {/* Starter Prompt Cards Styled to Match */}
                <ModernReveal delay={110} y={18} blur={5}>
                  <section className="space-y-2.5">
                    <p className="text-xs font-medium text-zinc-400">
                      Try a starter prompt
                    </p>
                    <div className="grid gap-2.5 sm:grid-cols-3">
                      {STARTER_PROMPTS.map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => sendMessage(item)}
                          className="liquid-card-subtle group flex cursor-pointer items-center justify-between gap-2 rounded-2xl px-3.5 py-3 text-left text-xs text-zinc-300 hover:text-white active:scale-[0.985]"
                        >
                          <span className="relative z-10 line-clamp-2">
                            {item}
                          </span>
                          <ArrowUp
                            size={14}
                            className="relative z-10 shrink-0 rotate-45 text-zinc-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
                          />
                        </button>
                      ))}
                    </div>
                  </section>
                </ModernReveal>
              </div>
            ) : (
              <section className="space-y-4">
                {messages.map((msg, idx) => (
                  <div
                    key={msg._id || msg.id || idx}
                    className={`animate-msg-pop flex ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm ${
                        msg.role === "user"
                          ? "w-fit max-w-[80%] bg-white font-medium text-zinc-950 shadow-[0_8px_28px_rgba(255,255,255,0.14)] sm:max-w-[70%] md:max-w-[75%]"
                          : "liquid-card-subtle w-fit text-zinc-200"
                      }`}
                    >
                      {msg.role === "assistant" ? (
                        <>
                          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
                            {activeAgent ? (
                              <Bot size={12} className="text-violet-300" />
                            ) : (
                              <Sparkles size={12} className="text-violet-300" />
                            )}
                            <span>{activeAgentName}</span>
                          </div>
                          <MarkdownMessage content={msg.context} />
                        </>
                      ) : (
                        <p className="break-words whitespace-pre-wrap">
                          {msg.context}
                        </p>
                      )}
                    </div>
                  </div>
                ))}

                {isSending && (
                  <div className="animate-msg-pop flex justify-start">
                    <div className="liquid-card-subtle inline-flex items-center gap-2 rounded-2xl px-4 py-3 text-xs text-zinc-300">
                      <Loader2
                        size={14}
                        className="animate-spin text-violet-300"
                      />
                      <span>{activeAgentName} is thinking...</span>
                    </div>
                  </div>
                )}

                <div ref={chatEndRef} />
              </section>
            )}
          </div>
        </div>

        {/* Bottom Composer Outside Scroll Container */}
        <div
          ref={composerRef}
          className="relative z-40 mx-auto w-full max-w-3xl shrink-0 px-4 pt-1 pb-4 sm:px-6"
        >
          {agentMenuOpen && (
            <div className="animate-popover-up absolute bottom-full left-4 right-4 mb-2 max-w-xs overflow-hidden rounded-xl border border-white/15 bg-[#171920]/95 shadow-[0_20px_55px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:left-6 sm:right-auto">
              <div className="flex items-center gap-2 border-b border-white/10 px-2.5 py-2">
                <Search size={13} className="shrink-0 text-zinc-400" />
                <input
                  ref={searchInputRef}
                  type="text"
                  value={agentSearch}
                  onChange={(e) => setAgentSearch(e.target.value)}
                  placeholder="Search agent..."
                  className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
                />
                {agentSearch && (
                  <button
                    type="button"
                    onClick={() => setAgentSearch("")}
                    className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
                  >
                    <X size={12} />
                  </button>
                )}
              </div>

              <div
                data-lenis-prevent
                className="cortexa-scroll max-h-52 space-y-0.5 overflow-y-auto p-1"
              >
                <button
                  type="button"
                  onClick={() => handleSelectAgent(null)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                    !selectedAgentId
                      ? "bg-violet-500/20 font-medium text-white"
                      : "text-zinc-300 hover:bg-white/[0.07] hover:text-white"
                  }`}
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <Sparkles size={13} className="shrink-0 text-violet-300" />
                    <span className="truncate">Direct LLM</span>
                  </span>
                  {!selectedAgentId && (
                    <Check size={13} className="shrink-0 text-violet-300" />
                  )}
                </button>

                {filteredAgents.length > 0 && (
                  <div className="my-1 border-t border-white/[0.07]" />
                )}

                {loadingAgents && agentsList.length === 0 ? (
                  <div className="flex items-center gap-2 px-2.5 py-2 text-[11px] text-zinc-400">
                    <Loader2 size={12} className="animate-spin" />
                    <span>Loading...</span>
                  </div>
                ) : filteredAgents.length > 0 ? (
                  filteredAgents.map((agent, idx) => {
                    const id = getAgentId(agent) || `agent-${idx}`;
                    const isSelected =
                      String(getAgentId(activeAgent)) === String(id);

                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => handleSelectAgent(id)}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
                          isSelected
                            ? "bg-white/[0.12] font-medium text-white"
                            : "text-zinc-300 hover:bg-white/[0.07] hover:text-white"
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <Bot
                            size={13}
                            className={`shrink-0 ${
                              isSelected ? "text-white" : "text-zinc-400"
                            }`}
                          />
                          <span className="truncate">
                            {agent?.name || "Untitled Agent"}
                          </span>
                        </span>
                        {isSelected && (
                          <Check
                            size={13}
                            className="shrink-0 text-emerald-300"
                          />
                        )}
                      </button>
                    );
                  })
                ) : (
                  <div className="px-2.5 py-3 text-center text-[11px] text-zinc-500">
                    {agentSearch ? "No matching agent" : "No agents yet"}
                  </div>
                )}
              </div>

              <div className="border-t border-white/10 bg-black/25 p-1">
                <Link
                  to="/agent/new"
                  onClick={() => setAgentMenuOpen(false)}
                  className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
                >
                  <Plus size={12} className="text-violet-300" />
                  <span>New Agent</span>
                </Link>
              </div>
            </div>
          )}

          <form
            onSubmit={handleSubmit}
            className="liquid-card-subtle rounded-2xl bg-[#171920]/90 p-2.5 backdrop-blur-2xl focus-within:border-white/25 focus-within:shadow-[0_20px_60px_rgba(0,0,0,0.75),0_0_25px_rgba(167,139,250,0.12)]"
          >
            <textarea
              ref={textareaRef}
              rows={1}
              value={prompt}
              onChange={handleTextareaChange}
              onKeyDown={handleTextareaKeyDown}
              disabled={isSending}
              placeholder={`Message ${activeAgentName}...`}
              className="max-h-40 min-h-[40px] w-full resize-none bg-transparent px-2 py-1 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            />

            <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
              <button
                type="button"
                onClick={() => setAgentMenuOpen((prev) => !prev)}
                aria-expanded={agentMenuOpen}
                aria-label="Select agent or LLM"
                className={`inline-flex max-w-[65%] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.98] ${
                  agentMenuOpen
                    ? "border-white/25 bg-white/12 text-white"
                    : "border-white/10 bg-white/[0.05] text-zinc-200 hover:border-white/20 hover:bg-white/10 hover:text-white"
                }`}
              >
                {activeAgent ? (
                  <Bot size={13} className="shrink-0 text-violet-300" />
                ) : (
                  <Sparkles size={13} className="shrink-0 text-violet-300" />
                )}
                <span className="truncate">{activeAgentName}</span>
                <ChevronUp
                  size={13}
                  className={`shrink-0 text-zinc-400 transition-transform duration-200 ${
                    agentMenuOpen ? "rotate-180 text-white" : ""
                  }`}
                />
              </button>

              <Button
                type="submit"
                disabled={!prompt.trim() || isSending}
                className="group/send h-8.5 cursor-pointer rounded-xl bg-white px-3.5 text-xs font-semibold text-zinc-950 transition-all duration-200 hover:bg-zinc-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
              >
                {isSending ? (
                  <Loader2 size={14} className="mr-1.5 animate-spin" />
                ) : (
                  <Send
                    size={13}
                    className="mr-1.5 transition-transform duration-200 group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5"
                  />
                )}
                <span>{isSending ? "Sending" : "Send"}</span>
              </Button>
            </div>
          </form>
        </div>
      </div>

      {/* Animated Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 top-20 z-[9999] flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-400/30 bg-[#181b22]/95 px-4 py-3 text-white shadow-[0_18px_45px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:right-6 sm:top-20 ${
            toastClosing ? "animate-toast-out-right" : "animate-toast-in-right"
          }`}
        >
          <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border border-emerald-400/25 bg-emerald-400/15 text-emerald-300">
            <Check size={14} strokeWidth={3} />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-white">{toast.title}</p>
            {toast.description && (
              <p className="mt-0.5 text-xs text-zinc-400">
                {toast.description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleCloseToast}
            aria-label="Close notification"
            className="rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}

export default Home;

// import {
//   ArrowUp,
//   Bot,
//   Check,
//   ChevronUp,
//   Loader2,
//   LogOut,
//   Plus,
//   Search,
//   Send,
//   Settings2,
//   Sparkles,
//   UserRound,
//   Workflow,
//   X,
// } from "lucide-react";
// import { useCallback, useEffect, useMemo, useRef, useState } from "react";
// import { Link, useLocation, useNavigate } from "react-router-dom";
// import { useDispatch, useSelector } from "react-redux";
// import { ReactLenis, useLenis } from "lenis/react";
// import "lenis/dist/lenis.css";

// import { Button } from "@/components/ui/button";
// import {
//   DropdownMenu,
//   DropdownMenuContent,
//   DropdownMenuItem,
//   DropdownMenuSeparator,
//   DropdownMenuTrigger,
// } from "@/components/ui/dropdown-menu";
// import useAuth from "@/features/auth/hooks/useAuth";
// import { setError, setUser } from "@/features/auth/authSlice";
// import useAgent from "@/features/agent/hooks/useAgent";
// import {
//   clearAgents,
//   setAgents,
//   setSelectedAgentId,
// } from "@/features/agent/agentSlice";
// import useChat from "@/features/chat/hooks/useChat";
// import { setNewMessage } from "@/features/chat/chatSlice";
// import Logo from "@/assets/Orbiting Circuit C Emblem.png";
// import MarkdownMessage from "@/components/MarkdownMessage";

// const STARTER_PROMPTS = [
//   "Send an email to rahul@example.com about the project update",
//   "Compare top tech stacks for a real-time dashboard",
//   "Break down a weekly sprint plan with clear milestones",
// ];

// const darkPanel =
//   "border border-white/10 bg-white/[0.04] shadow-[0_20px_60px_rgba(0,0,0,0.35),inset_0_1px_0_rgba(255,255,255,0.06)] backdrop-blur-xl";

// function getAgentId(agent) {
//   return agent?._id || agent?.id || "";
// }

// function ModernReveal({
//   children,
//   delay = 0,
//   y = 18,
//   scale = 0.985,
//   blur = 6,
//   className = "",
// }) {
//   const [visible, setVisible] = useState(false);

//   useEffect(() => {
//     const id = requestAnimationFrame(() => setVisible(true));
//     return () => cancelAnimationFrame(id);
//   }, []);

//   return (
//     <div
//       className={className}
//       style={{
//         opacity: visible ? 1 : 0,
//         filter: visible ? "blur(0px)" : `blur(${blur}px)`,
//         transform: visible
//           ? "translate3d(0, 0, 0) scale(1)"
//           : `translate3d(0, ${y}px, 0) scale(${scale})`,
//         transition: `opacity 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, transform 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms, filter 600ms cubic-bezier(0.16, 1, 0.3, 1) ${delay}ms`,
//         willChange: "opacity, transform, filter",
//       }}
//     >
//       {children}
//     </div>
//   );
// }

// function Home() {
//   const { logout } = useAuth();
//   const { getAllAgent } = useAgent();
//   const { chat, agentChat } = useChat();
//   const dispatch = useDispatch();
//   const location = useLocation();
//   const navigate = useNavigate();

//   const user = useSelector((state) => state.auth?.user);
//   const reduxAgents = useSelector((state) => state.agent?.agents);
//   const selectedAgentId = useSelector((state) => state.agent?.selectedAgentId);
//   const messages = useSelector((state) => state.chat?.messages || []);

//   const agentsList = useMemo(
//     () => (Array.isArray(reduxAgents) ? reduxAgents : []),
//     [reduxAgents],
//   );

//   const [loadingAgents, setLoadingAgents] = useState(false);
//   const [prompt, setPrompt] = useState("");
//   const [isSending, setIsSending] = useState(false);

//   // Searchable Agent Switcher Popover State
//   const [agentMenuOpen, setAgentMenuOpen] = useState(false);
//   const [agentSearch, setAgentSearch] = useState("");

//   // Toast & Scroll UI State
//   const [toast, setToast] = useState(null);
//   const [toastClosing, setToastClosing] = useState(false);
//   const [scrollY, setScrollY] = useState(0);
//   const [scrollProgress, setScrollProgress] = useState(0);
//   const [headerHidden, setHeaderHidden] = useState(false);
//   const [spotlight, setSpotlight] = useState({ x: 0, y: 0, active: false });

//   const lenisRef = useRef(null);
//   const heroRef = useRef(null);
//   const composerRef = useRef(null);
//   const searchInputRef = useRef(null);
//   const textareaRef = useRef(null);
//   const lastScrollTopRef = useRef(0);
//   const chatEndRef = useRef(null);
//   const hasSentMessageRef = useRef(false);
//   const shownToastKeyRef = useRef(null);
//   const hasFetchedAgentsRef = useRef(false);
//   const closeToastTimerRef = useRef(null);

//   const activeAgent = useMemo(() => {
//     if (!selectedAgentId || !agentsList.length) return null;
//     return (
//       agentsList.find(
//         (a) => String(getAgentId(a)) === String(selectedAgentId),
//       ) || null
//     );
//   }, [agentsList, selectedAgentId]);

//   const filteredAgents = useMemo(() => {
//     const q = agentSearch.trim().toLowerCase();
//     if (!q) return agentsList;
//     return agentsList.filter((agent) =>
//       (agent?.name || "").toLowerCase().includes(q),
//     );
//   }, [agentsList, agentSearch]);

//   const activeAgentName = activeAgent?.name || "Direct LLM";

//   const menuContent =
//     "rounded-2xl border border-white/10 bg-[#1d2026]/95 p-1.5 text-zinc-100 shadow-2xl shadow-black/50 backdrop-blur-xl";
//   const menuItem =
//     "flex items-center gap-2.5 rounded-xl py-2.5 text-zinc-300 focus:bg-white/10 focus:text-white";
//   const menuSeparator = "bg-white/10";
//   const iconBtn =
//     "size-9 rounded-xl border border-white/10 bg-white/[0.05] p-0 text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95";

//   useLenis(({ scroll, limit, progress }) => {
//     const prevY = lastScrollTopRef.current;
//     setScrollY(scroll);
//     setScrollProgress(limit > 0 ? Math.min(Math.max(progress, 0), 1) : 0);

//     if (scroll <= 24) {
//       setHeaderHidden(false);
//     } else if (scroll > prevY + 4 && scroll > 64) {
//       setHeaderHidden(true);
//     } else if (scroll < prevY - 4) {
//       setHeaderHidden(false);
//     }
//     lastScrollTopRef.current = scroll;
//   });

//   const fetchUserAgents = useCallback(async () => {
//     setLoadingAgents(true);
//     try {
//       const result = await getAllAgent();
//       const list = result?.agent ?? result?.agents ?? result ?? [];
//       dispatch(setAgents(Array.isArray(list) ? list : []));
//     } catch {
//       // Keep existing state if fetch fails
//     } finally {
//       setLoadingAgents(false);
//     }
//   }, [dispatch, getAllAgent]);

//   useEffect(() => {
//     if ("scrollRestoration" in window.history) {
//       window.history.scrollRestoration = "manual";
//     }
//     lenisRef.current?.lenis?.scrollTo(0, { immediate: true });
//     lastScrollTopRef.current = 0;
//   }, []);

//   useEffect(() => {
//     if (hasFetchedAgentsRef.current || agentsList.length > 0) return;
//     hasFetchedAgentsRef.current = true;
//     fetchUserAgents();
//   }, [fetchUserAgents, agentsList.length]);

//   useEffect(() => {
//     const stateAgentId =
//       location.state?.selectedAgentId ||
//       getAgentId(location.state?.selectedAgent);

//     if (stateAgentId) {
//       dispatch(setSelectedAgentId(stateAgentId));
//     }
//   }, [location.state, dispatch]);

//   useEffect(() => {
//     if (!agentMenuOpen) return;

//     const focusTimer = setTimeout(() => {
//       searchInputRef.current?.focus();
//     }, 60);

//     const handleClickOutside = (e) => {
//       if (composerRef.current && !composerRef.current.contains(e.target)) {
//         setAgentMenuOpen(false);
//       }
//     };

//     const handleKeyDown = (e) => {
//       if (e.key === "Escape") {
//         setAgentMenuOpen(false);
//         textareaRef.current?.focus();
//       }
//     };

//     document.addEventListener("mousedown", handleClickOutside);
//     document.addEventListener("keydown", handleKeyDown);
//     return () => {
//       clearTimeout(focusTimer);
//       document.removeEventListener("mousedown", handleClickOutside);
//       document.removeEventListener("keydown", handleKeyDown);
//     };
//   }, [agentMenuOpen]);

//   useEffect(() => {
//     const incomingToast = location.state?.toast;
//     if (!incomingToast?.title) return;

//     const toastKey =
//       incomingToast.id ??
//       `${incomingToast.title}-${incomingToast.description || ""}`;
//     if (shownToastKeyRef.current === toastKey) return;
//     shownToastKeyRef.current = toastKey;

//     if (closeToastTimerRef.current) {
//       clearTimeout(closeToastTimerRef.current);
//       closeToastTimerRef.current = null;
//     }

//     setToastClosing(false);
//     setToast(incomingToast);

//     const { toast: _ignored, ...restState } = location.state || {};
//     navigate(location.pathname, {
//       replace: true,
//       state: Object.keys(restState).length ? restState : null,
//     });
//   }, [location.pathname, location.state, navigate]);

//   useEffect(() => {
//     if (!toast) return;
//     const closeTimer = setTimeout(() => setToastClosing(true), 3500);
//     const removeTimer = setTimeout(() => {
//       setToast(null);
//       setToastClosing(false);
//     }, 3760);

//     return () => {
//       clearTimeout(closeTimer);
//       clearTimeout(removeTimer);
//     };
//   }, [toast]);

//   useEffect(() => {
//     return () => {
//       if (closeToastTimerRef.current) clearTimeout(closeToastTimerRef.current);
//     };
//   }, []);

//   function handleCloseToast() {
//     setToastClosing(true);
//     if (closeToastTimerRef.current) clearTimeout(closeToastTimerRef.current);
//     closeToastTimerRef.current = setTimeout(() => {
//       setToast(null);
//       setToastClosing(false);
//     }, 260);
//   }

//   useEffect(() => {
//     if (!hasSentMessageRef.current) return;
//     const id = requestAnimationFrame(() => {
//       if (lenisRef.current?.lenis && chatEndRef.current) {
//         lenisRef.current.lenis.scrollTo(chatEndRef.current, {
//           offset: 120,
//           duration: 0.85,
//         });
//       } else {
//         chatEndRef.current?.scrollIntoView({
//           behavior: "smooth",
//           block: "nearest",
//         });
//       }
//     });
//     return () => cancelAnimationFrame(id);
//   }, [messages.length, isSending]);

//   const handleHeroMouseMove = (e) => {
//     if (!heroRef.current) return;
//     const rect = heroRef.current.getBoundingClientRect();
//     setSpotlight({
//       x: e.clientX - rect.left,
//       y: e.clientY - rect.top,
//       active: true,
//     });
//   };

//   async function handleLogout() {
//     try {
//       const result = await logout();
//       dispatch(setUser(result?.user || null));
//       dispatch(clearAgents());
//     } catch (error) {
//       dispatch(setError(error.message));
//       dispatch(setUser(null));
//       dispatch(clearAgents());
//     }
//   }

//   const handleSelectAgent = (id) => {
//     dispatch(setSelectedAgentId(id));
//     setAgentMenuOpen(false);
//     setAgentSearch("");
//     textareaRef.current?.focus();
//   };

//   const sendMessage = async (rawText) => {
//     const clean = rawText.trim();
//     if (!clean || isSending) return;

//     hasSentMessageRef.current = true;
//     setIsSending(true);
//     setPrompt("");
//     if (textareaRef.current) {
//       textareaRef.current.style.height = "auto";
//     }

//     dispatch(setNewMessage({ role: "user", context: clean }));

//     try {
//       const payload = selectedAgentId
//         ? { message: clean, agentId: selectedAgentId }
//         : { message: clean };

//       if (!activeAgent) {
//         const result = await chat(payload);
//         dispatch(
//           setNewMessage({
//             role: "assistant",
//             context:
//               result?.aiMessage || result?.message || "Something went wrong..!",
//           }),
//         );
//       } else {
//         const result = await agentChat(clean, activeAgent.name);
//         dispatch(
//           setNewMessage({
//             role: "assistant",
//             context: result?.aiMessage || "Something went wrong..!",
//           }),
//         );
//       }
//     } catch (error) {
//       const errMsg =
//         error?.response?.data?.message ||
//         error?.message ||
//         "Failed to get a response from the assistant.";
//       dispatch(
//         setNewMessage({
//           role: "assistant",
//           context: errMsg,
//         }),
//       );
//     } finally {
//       setIsSending(false);
//     }
//   };

//   function handleSubmit(e) {
//     e.preventDefault();
//     sendMessage(prompt);
//   }

//   function handleTextareaKeyDown(e) {
//     if (e.key === "Enter" && !e.shiftKey) {
//       e.preventDefault();
//       sendMessage(prompt);
//     }
//   }

//   function handleTextareaChange(e) {
//     setPrompt(e.target.value);
//     e.target.style.height = "auto";
//     e.target.style.height = `${Math.min(e.target.scrollHeight, 160)}px`;
//   }

//   return (
//     <div className="relative flex h-dvh flex-col overflow-hidden bg-[radial-gradient(ellipse_80%_60%_at_50%_0%,#2b2f3a_0%,#191b21_55%,#121317_100%)] text-white">
//       <style>{`
//         @keyframes msgPop {
//           0% {
//             opacity: 0;
//             transform: translate3d(0, 14px, 0) scale(0.985);
//           }
//           100% {
//             opacity: 1;
//             transform: translate3d(0, 0, 0) scale(1);
//           }
//         }
//         .animate-msg-pop {
//           animation: msgPop 380ms cubic-bezier(0.16, 1, 0.3, 1) both;
//         }

//         @keyframes popoverUp {
//           0% {
//             opacity: 0;
//             transform: translate3d(0, 10px, 0) scale(0.97);
//             filter: blur(4px);
//           }
//           100% {
//             opacity: 1;
//             transform: translate3d(0, 0, 0) scale(1);
//             filter: blur(0px);
//           }
//         }
//         .animate-popover-up {
//           animation: popoverUp 240ms cubic-bezier(0.16, 1, 0.3, 1) both;
//         }

//         @keyframes toastSlideInRight {
//           0% {
//             opacity: 0;
//             transform: translate3d(28px, 0, 0) scale(0.98);
//           }
//           100% {
//             opacity: 1;
//             transform: translate3d(0, 0, 0) scale(1);
//           }
//         }

//         @keyframes toastSlideOutRight {
//           0% {
//             opacity: 1;
//             transform: translate3d(0, 0, 0) scale(1);
//           }
//           100% {
//             opacity: 0;
//             transform: translate3d(28px, 0, 0) scale(0.98);
//           }
//         }

//         .animate-toast-in-right {
//           animation: toastSlideInRight 340ms cubic-bezier(0.16, 1, 0.3, 1) both;
//         }

//         .animate-toast-out-right {
//           animation: toastSlideOutRight 260ms cubic-bezier(0.4, 0, 1, 1) forwards;
//         }
//       `}</style>

//       {/* Top Scroll Progress Bar */}
//       <div className="fixed inset-x-0 top-0 z-50 h-[2px] bg-white/[0.06]">
//         <div
//           className="h-full origin-left bg-gradient-to-r from-violet-400 via-white to-zinc-300 shadow-[0_0_12px_rgba(255,255,255,0.6)] transition-transform duration-100 ease-out"
//           style={{ transform: `scaleX(${scrollProgress})` }}
//         />
//       </div>

//       {/* Ambient Glow */}
//       <div
//         aria-hidden
//         className="pointer-events-none fixed left-1/2 top-[-120px] h-[340px] w-[620px] -translate-x-1/2 animate-pulse rounded-full bg-white/[0.04] blur-3xl"
//       />
//       <div
//         aria-hidden
//         className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.35)_100%)]"
//       />

//       <div className="relative z-10 flex min-h-0 flex-1 flex-col">
//         {/* Auto-Hiding Glass Header */}
//         <header
//           style={{
//             transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
//           }}
//           className={`z-30 flex shrink-0 items-center justify-between transition-all duration-300 will-change-transform ${
//             headerHidden
//               ? "pointer-events-none -translate-y-full opacity-0"
//               : "translate-y-0 opacity-100"
//           } ${
//             scrollY > 20
//               ? "h-14 border-b border-white/[0.09] bg-[#16181d]/80 px-4 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:px-6"
//               : "h-16 border-b border-white/[0.06] bg-transparent px-4 sm:px-6"
//           }`}
//         >
//           <Link
//             to="/"
//             className="group flex items-center gap-1.5 rounded-xl py-1 pr-2 transition-colors"
//           >
//             <span className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl">
//               <img
//                 src={Logo}
//                 alt="Cortexa"
//                 className="size-full object-contain transition-transform duration-300 ease-out group-hover:scale-95"
//               />
//             </span>
//             <span className="font-brand text-xl tracking-widest text-zinc-100 transition-colors duration-200 group-hover:text-white">
//               Cortexa
//             </span>
//           </Link>

//           <div className="flex items-center gap-2">
//             <Link
//               to="/agent/new"
//               className="group hidden items-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.05] px-3 py-2 text-xs font-medium text-zinc-200 transition-all duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95 sm:inline-flex"
//             >
//               <Plus
//                 size={14}
//                 className="transition-transform duration-200 group-hover:rotate-90"
//               />
//               <span>New Agent</span>
//             </Link>

//             <DropdownMenu>
//               <DropdownMenuTrigger
//                 render={
//                   <Button
//                     type="button"
//                     variant="outline"
//                     aria-label="Open workflows menu"
//                     className={`${iconBtn} cursor-pointer`}
//                   />
//                 }
//               >
//                 <Workflow size={17} />
//               </DropdownMenuTrigger>
//               <DropdownMenuContent
//                 align="end"
//                 className={`w-56 ${menuContent}`}
//               >
//                 <DropdownMenuItem
//                   className={`${menuItem} cursor-pointer`}
//                   render={<Link to="/agents" />}
//                 >
//                   <Bot strokeWidth={2.5} className="size-4" />
//                   <span>My Agents ({agentsList.length})</span>
//                 </DropdownMenuItem>

//                 <DropdownMenuSeparator className={menuSeparator} />

//                 <DropdownMenuItem
//                   className={`${menuItem} cursor-pointer`}
//                   render={<Link to="/agent/new" />}
//                 >
//                   <Plus strokeWidth={2.5} className="size-4" />
//                   <span>Create New Agent</span>
//                 </DropdownMenuItem>

//                 <DropdownMenuItem
//                   className={`${menuItem} cursor-pointer`}
//                   render={<Link to="/integration" />}
//                 >
//                   <Settings2 className="size-4" strokeWidth={2.5} />
//                   <span>Integration</span>
//                 </DropdownMenuItem>
//               </DropdownMenuContent>
//             </DropdownMenu>

//             <DropdownMenu>
//               <DropdownMenuTrigger
//                 render={
//                   <Button
//                     type="button"
//                     variant="outline"
//                     aria-label="Open profile menu"
//                     className="flex size-9 w-fit cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-white/[0.05] p-0 text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/10 hover:text-white active:scale-95"
//                   />
//                 }
//               >
//                 {user?.profilePicture ? (
//                   <img
//                     src={user.profilePicture}
//                     alt={user?.name || "Profile"}
//                     referrerPolicy="no-referrer"
//                     className="size-full rounded-xl object-cover"
//                   />
//                 ) : (
//                   <UserRound
//                     size={17}
//                     strokeWidth={2.5}
//                     className="size-4.5 text-zinc-300"
//                   />
//                 )}
//               </DropdownMenuTrigger>
//               <DropdownMenuContent
//                 align="end"
//                 className={`w-64 ${menuContent}`}
//               >
//                 <div className="flex items-center gap-3 px-3 py-3">
//                   <div className="min-w-0 flex-1">
//                     <p className="truncate text-sm font-medium">
//                       {user?.name || "User"}
//                     </p>
//                     <p className="truncate text-xs text-zinc-400">
//                       {user?.email || ""}
//                     </p>
//                   </div>
//                 </div>

//                 <DropdownMenuSeparator className={menuSeparator} />

//                 <DropdownMenuItem
//                   onClick={handleLogout}
//                   className="cursor-pointer gap-2.5 rounded-xl py-2.5 text-sm font-medium text-red-400 transition focus:bg-red-500/10 focus:text-red-400"
//                 >
//                   <LogOut strokeWidth={2.5} className="size-4" />
//                   <span>Logout</span>
//                 </DropdownMenuItem>
//               </DropdownMenuContent>
//             </DropdownMenu>
//           </div>
//         </header>

//         {/* Lenis Smooth-Scrollable Workspace */}
//         <ReactLenis
//           ref={lenisRef}
//           options={{
//             lerp: 0.09,
//             smoothWheel: true,
//             wheelMultiplier: 1,
//           }}
//           className="min-h-0 flex-1 overflow-y-auto"
//         >
//           <div className="mx-auto w-full max-w-3xl px-4 pt-6 pb-8 sm:px-6 sm:pt-8">
//             {messages.length === 0 ? (
//               <div className="flex min-h-[54vh] flex-col justify-center space-y-6">
//                 <ModernReveal delay={40} y={18} blur={6}>
//                   <section
//                     ref={heroRef}
//                     onMouseMove={handleHeroMouseMove}
//                     onMouseLeave={() =>
//                       setSpotlight((prev) => ({ ...prev, active: false }))
//                     }
//                     className={`relative overflow-hidden rounded-3xl p-6 sm:p-7 ${darkPanel}`}
//                   >
//                     <div
//                       aria-hidden
//                       className="pointer-events-none absolute -inset-px rounded-3xl transition-opacity duration-500"
//                       style={{
//                         opacity: spotlight.active ? 1 : 0,
//                         background: `radial-gradient(420px circle at ${spotlight.x}px ${spotlight.y}px, rgba(255,255,255,0.08), transparent 65%)`,
//                       }}
//                     />

//                     <div className="relative z-10">
//                       <div className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-[11px] font-medium text-zinc-300">
//                         <Sparkles size={12} className="text-violet-300" />
//                         <span>
//                           {user?.name
//                             ? `Welcome back, ${user.name}`
//                             : "Cortexa AI Workspace"}
//                         </span>
//                       </div>

//                       <h1 className="mt-3.5 text-2xl font-semibold tracking-tight sm:text-3xl">
//                         What can we automate today?
//                       </h1>
//                       <p className="mt-1.5 max-w-xl text-sm text-zinc-400">
//                         Switch between{" "}
//                         <span className="font-medium text-zinc-200">
//                           {activeAgentName}
//                         </span>{" "}
//                         or any of your agents directly from the prompt bar
//                         below.
//                       </p>
//                     </div>
//                   </section>
//                 </ModernReveal>

//                 <ModernReveal delay={110} y={18} blur={5}>
//                   <section className="space-y-2.5">
//                     <p className="text-xs font-medium text-zinc-400">
//                       Try a starter prompt
//                     </p>
//                     <div className="grid gap-2.5 sm:grid-cols-3">
//                       {STARTER_PROMPTS.map((item) => (
//                         <button
//                           key={item}
//                           type="button"
//                           onClick={() => sendMessage(item)}
//                           className="group flex cursor-pointer items-center justify-between gap-2 rounded-2xl border border-white/10 bg-white/[0.03] px-3.5 py-3 text-left text-xs text-zinc-300 transition-all duration-200 hover:border-white/20 hover:bg-white/[0.07] hover:text-white active:scale-[0.985]"
//                         >
//                           <span className="line-clamp-2">{item}</span>
//                           <ArrowUp
//                             size={14}
//                             className="shrink-0 rotate-45 text-zinc-400 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white"
//                           />
//                         </button>
//                       ))}
//                     </div>
//                   </section>
//                 </ModernReveal>
//               </div>
//             ) : (
//               <section className="space-y-4">
//                 {messages.map((msg, idx) => (
//                   <div
//                     key={msg._id || msg.id || idx}
//                     className={`animate-msg-pop flex ${
//                       msg.role === "user" ? "justify-end" : "justify-start"
//                     }`}
//                   >
//                     <div
//                       className={`max-w-[100%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:max-w-[100%] sm:text-sm ${
//                         msg.role === "user"
//                           ? "bg-white font-medium text-zinc-950 shadow-[0_8px_28px_rgba(255,255,255,0.14)]"
//                           : "text-zinc-200 backdrop-blur-xl"
//                       }`}
//                     >
//                       {msg.role === "assistant" ? (
//                         <>
//                           <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-medium text-zinc-400">
//                             {activeAgent ? (
//                               <Bot size={12} className="text-violet-300" />
//                             ) : (
//                               <Sparkles size={12} className="text-violet-300" />
//                             )}
//                             <span>{activeAgentName}</span>
//                           </div>
//                           <MarkdownMessage content={msg.context} />
//                         </>
//                       ) : (
//                         <p className="whitespace-pre-wrap">{msg.context}</p>
//                       )}
//                     </div>
//                   </div>
//                 ))}

//                 {isSending && (
//                   <div className="animate-msg-pop flex justify-start">
//                     <div className="inline-flex items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-4 py-3 text-xs text-zinc-300 backdrop-blur-xl">
//                       <Loader2
//                         size={14}
//                         className="animate-spin text-violet-300"
//                       />
//                       <span>{activeAgentName} is thinking...</span>
//                     </div>
//                   </div>
//                 )}

//                 <div ref={chatEndRef} />
//               </section>
//             )}
//           </div>
//         </ReactLenis>

//         {/* Bottom Composer Outside Scroll Container (Never Overlaps Header) */}
//         <div
//           ref={composerRef}
//           className="relative z-40 mx-auto w-full max-w-3xl shrink-0 px-4 pt-1 pb-4 sm:px-6"
//         >
//           {agentMenuOpen && (
//             <div className="animate-popover-up absolute bottom-full left-4 right-4 mb-2 max-w-xs overflow-hidden rounded-xl border border-white/15 bg-[#171920]/95 shadow-[0_20px_55px_rgba(0,0,0,0.75)] backdrop-blur-2xl sm:left-6 sm:right-auto">
//               {/* Compact Search Input */}
//               <div className="flex items-center gap-2 border-b border-white/10 px-2.5 py-2">
//                 <Search size={13} className="shrink-0 text-zinc-400" />
//                 <input
//                   ref={searchInputRef}
//                   type="text"
//                   value={agentSearch}
//                   onChange={(e) => setAgentSearch(e.target.value)}
//                   placeholder="Search agent..."
//                   className="w-full bg-transparent text-xs text-white placeholder:text-zinc-500 focus:outline-none"
//                 />
//                 {agentSearch && (
//                   <button
//                     type="button"
//                     onClick={() => setAgentSearch("")}
//                     className="rounded p-0.5 text-zinc-400 hover:bg-white/10 hover:text-white"
//                   >
//                     <X size={12} />
//                   </button>
//                 )}
//               </div>

//               {/* Compact Agent Name-Only List */}
//               <div
//                 data-lenis-prevent
//                 className="max-h-52 space-y-0.5 overflow-y-auto p-1"
//               >
//                 <button
//                   type="button"
//                   onClick={() => handleSelectAgent(null)}
//                   className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
//                     !selectedAgentId
//                       ? "bg-violet-500/20 font-medium text-white"
//                       : "text-zinc-300 hover:bg-white/[0.07] hover:text-white"
//                   }`}
//                 >
//                   <span className="flex min-w-0 items-center gap-2">
//                     <Sparkles size={13} className="shrink-0 text-violet-300" />
//                     <span className="truncate">Direct LLM</span>
//                   </span>
//                   {!selectedAgentId && (
//                     <Check size={13} className="shrink-0 text-violet-300" />
//                   )}
//                 </button>

//                 {filteredAgents.length > 0 && (
//                   <div className="my-1 border-t border-white/[0.07]" />
//                 )}

//                 {loadingAgents && agentsList.length === 0 ? (
//                   <div className="flex items-center gap-2 px-2.5 py-2 text-[11px] text-zinc-400">
//                     <Loader2 size={12} className="animate-spin" />
//                     <span>Loading...</span>
//                   </div>
//                 ) : filteredAgents.length > 0 ? (
//                   filteredAgents.map((agent, idx) => {
//                     const id = getAgentId(agent) || `agent-${idx}`;
//                     const isSelected =
//                       String(getAgentId(activeAgent)) === String(id);

//                     return (
//                       <button
//                         key={id}
//                         type="button"
//                         onClick={() => handleSelectAgent(id)}
//                         className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition ${
//                           isSelected
//                             ? "bg-white/[0.12] font-medium text-white"
//                             : "text-zinc-300 hover:bg-white/[0.07] hover:text-white"
//                         }`}
//                       >
//                         <span className="flex min-w-0 items-center gap-2">
//                           <Bot
//                             size={13}
//                             className={`shrink-0 ${
//                               isSelected ? "text-white" : "text-zinc-400"
//                             }`}
//                           />
//                           <span className="truncate">
//                             {agent?.name || "Untitled Agent"}
//                           </span>
//                         </span>
//                         {isSelected && (
//                           <Check
//                             size={13}
//                             className="shrink-0 text-emerald-300"
//                           />
//                         )}
//                       </button>
//                     );
//                   })
//                 ) : (
//                   <div className="px-2.5 py-3 text-center text-[11px] text-zinc-500">
//                     {agentSearch ? "No matching agent" : "No agents yet"}
//                   </div>
//                 )}
//               </div>

//               <div className="border-t border-white/10 bg-black/25 p-1">
//                 <Link
//                   to="/agent/new"
//                   onClick={() => setAgentMenuOpen(false)}
//                   className="flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-zinc-300 transition hover:bg-white/10 hover:text-white"
//                 >
//                   <Plus size={12} className="text-violet-300" />
//                   <span>New Agent</span>
//                 </Link>
//               </div>
//             </div>
//           )}

//           <form
//             onSubmit={handleSubmit}
//             className="rounded-2xl border border-white/12 bg-[#171920]/90 p-2.5 shadow-[0_20px_50px_rgba(0,0,0,0.65)] backdrop-blur-2xl transition-all duration-300 focus-within:border-white/25 focus-within:shadow-[0_20px_60px_rgba(0,0,0,0.75),0_0_25px_rgba(255,255,255,0.05)]"
//           >
//             <textarea
//               ref={textareaRef}
//               rows={1}
//               value={prompt}
//               onChange={handleTextareaChange}
//               onKeyDown={handleTextareaKeyDown}
//               disabled={isSending}
//               placeholder={`Message ${activeAgentName}...`}
//               className="max-h-40 min-h-[40px] w-full resize-none bg-transparent px-2 py-1 text-sm text-white placeholder:text-zinc-500 focus:outline-none"
//             />

//             <div className="mt-1.5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-2">
//               <button
//                 type="button"
//                 onClick={() => setAgentMenuOpen((prev) => !prev)}
//                 aria-expanded={agentMenuOpen}
//                 aria-label="Select agent or LLM"
//                 className={`inline-flex max-w-[65%] cursor-pointer items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-medium transition-all duration-200 active:scale-[0.98] ${
//                   agentMenuOpen
//                     ? "border-white/25 bg-white/12 text-white"
//                     : "border-white/10 bg-white/[0.05] text-zinc-200 hover:border-white/20 hover:bg-white/10 hover:text-white"
//                 }`}
//               >
//                 {activeAgent ? (
//                   <Bot size={13} className="shrink-0 text-violet-300" />
//                 ) : (
//                   <Sparkles size={13} className="shrink-0 text-violet-300" />
//                 )}
//                 <span className="truncate">{activeAgentName}</span>
//                 <ChevronUp
//                   size={13}
//                   className={`shrink-0 text-zinc-400 transition-transform duration-200 ${
//                     agentMenuOpen ? "rotate-180 text-white" : ""
//                   }`}
//                 />
//               </button>

//               <Button
//                 type="submit"
//                 disabled={!prompt.trim() || isSending}
//                 className="group/send h-8.5 cursor-pointer rounded-xl bg-white px-3.5 text-xs font-semibold text-zinc-950 transition-all duration-200 hover:bg-zinc-200 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-40"
//               >
//                 {isSending ? (
//                   <Loader2 size={14} className="mr-1.5 animate-spin" />
//                 ) : (
//                   <Send
//                     size={13}
//                     className="mr-1.5 transition-transform duration-200 group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5"
//                   />
//                 )}
//                 <span>{isSending ? "Sending" : "Send"}</span>
//               </Button>
//             </div>
//           </form>
//         </div>
//       </div>

//       {/* Animated Toast Notification */}
//       {toast && (
//         <div
//           role="status"
//           aria-live="polite"
//           className={`fixed right-4 top-20 z-[9999] flex max-w-sm items-start gap-3 rounded-2xl border border-emerald-400/30 bg-[#181b22]/95 px-4 py-3 text-white shadow-[0_18px_45px_rgba(0,0,0,0.65)] backdrop-blur-xl sm:right-6 sm:top-20 ${
//             toastClosing ? "animate-toast-out-right" : "animate-toast-in-right"
//           }`}
//         >
//           <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-lg border border-emerald-400/25 bg-emerald-400/15 text-emerald-300">
//             <Check size={14} strokeWidth={3} />
//           </span>
//           <div className="min-w-0 flex-1">
//             <p className="text-xs font-semibold text-white">{toast.title}</p>
//             {toast.description && (
//               <p className="mt-0.5 text-xs text-zinc-400">
//                 {toast.description}
//               </p>
//             )}
//           </div>
//           <button
//             type="button"
//             onClick={handleCloseToast}
//             aria-label="Close notification"
//             className="rounded-lg p-1 text-zinc-400 transition hover:bg-white/10 hover:text-white"
//           >
//             <X size={14} />
//           </button>
//         </div>
//       )}
//     </div>
//   );
// }

// export default Home;
