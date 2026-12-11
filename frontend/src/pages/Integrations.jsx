import { ArrowLeft, Mail} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch } from "react-redux";
import { SlCalender } from "react-icons/sl";
import { FaInstagram } from "react-icons/fa";

import Logo from "@/assets/Orbiting Circuit C Emblem.png";

const integrationsList = [
  {
    id:'email',
    name:'Email',
    description:'Send and manage emails through your AI agent.',
    icon: Mail,
    provider:"google"
  },
  {
    id:'googleCalender',
    name:'Google Calender',
    description:'Manage your calender events using the AI agent.',
    icon: SlCalender,
    provider:"google"
  },
  {
    id:'instagram',
    name:'Instagram',
    description:'Publish images with AI-generated captions and hashtags',
    icon: FaInstagram,
    provider:"instagram"
  }
]

function Integrations() {
  const dispatch = useDispatch();
  const [headerHidden, setHeaderHidden] = useState(false);
  const [scrollY, setScrollY] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);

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

  return (
    <div className="h-screen min-w-screen overflow-auto bg-[#121317] bg-[radial-gradient(ellipse_80%_50%_at_50%_0%,#2b2f3a_0%,#191b21_55%,#121317_100%)] text-white">
      {/* <header
        style={{
          transitionTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
        }}
        className={`sticky top-0 z-50  flex shrink-0 items-center justify-between gap-2 transition-all duration-300 will-change-transform ${
          headerHidden
            ? "pointer-events-none -translate-y-full opacity-0"
            : "translate-y-0 opacity-100"
        } ${
          scrollY > 20
            ? "h-14 border-b border-white/[0.09] bg-[#16181d]/80 px-3 shadow-[0_10px_30px_rgba(0,0,0,0.35)] backdrop-blur-xl sm:px-6"
            : "h-16 border-b border-white/[0.06] bg-transparent px-3 sm:px-6"
        }`}
      >
        <div className="flex shrink-0 items-center gap-2 sm:gap-3 ">
          <Link
            to={"/"}
            className="group flex items-center gap-1 rounded-xl py-1 pr-2 transition-colors"
          >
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

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2 z-0">
          <Link
            to={"/"}
            className="group flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-white/10 bg-white/[0.05] px-2.5 py-2 text-[11px] text-zinc-300 transition-all duration-200 hover:border-white/25 hover:bg-white/[0.1] hover:text-white active:scale-95 sm:gap-1.5 sm:px-3 sm:text-xs"
          >
            <ArrowLeft
              size={13}
              className="shrink-0 transition-transform duration-200 ease-out group-hover:-translate-x-1 sm:size-3.5"
            />
            <span>Back to chat</span>
          </Link>

          <Link
            to={"/agent/new"}
            className="group flex shrink-0 items-center gap-1 whitespace-nowrap rounded-xl bg-white px-2.5 py-2 text-[11px] font-semibold text-zinc-950 shadow-[0_0_20px_rgba(255,255,255,0.15)] transition-all duration-200 hover:bg-zinc-100 active:scale-95 sm:gap-1.5 sm:px-3.5 sm:text-xs"
          >
            <Plus
              size={13}
              className="shrink-0 transition-transform duration-200 group-hover:rotate-90 sm:size-3.5"
            />
            <span>New Agent</span>
          </Link>
        </div>
      </header>  */}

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
              <h1 className="text-3xl font-semibold tracking-tight">Integrations</h1>
              <p className="text-sm text-zinc-500">Connect your accounts and let Automate AI handle tasks for you.</p>
            </div>
          </div>

    </div>
  );
}

export default Integrations;
