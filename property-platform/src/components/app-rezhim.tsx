"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Сайтът като приложение (PWA), в стила от клипа за наддаването.
 *
 * 1. Регистрира `public/sw.js` (нужен за инсталиране и по-късно за известия).
 * 2. Когато сайтът е отворен като инсталирано приложение (иконата на
 *    началния екран), слага `data-app` на <html> и показва долно меню като
 *    в истинско приложение: Обяви · Карта · Публикувай · Търся · Профил.
 * 3. В обикновения браузър на телефон показва веднъж малка лента
 *    „Инсталирай приложението“ (Android: истински бутон; iPhone: кратко
 *    обяснение „Сподели → Добави към началния екран“).
 *
 * Преглед без инсталиране: `?app=1` включва долното меню в браузъра,
 * `?app=0` го изключва (пази се в localStorage само на това устройство).
 */

const PREGLED = "ip_app_pregled";
const SKRITA_LENTA = "ip_app_lenta_skrita";
const SKRITA_DNI = 30;

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function chetiLS(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function pishiLS(k: string, v: string | null) {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
}

function eInstalirano() {
  return (
    // iPhone приложението (imotpoint-app/ в корена на repo-то) добавя
    // „imotpointApp“ към user-agent-а си.
    /imotpointApp/.test(navigator.userAgent) ||
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function vAppRezhim() {
  const q = new URLSearchParams(window.location.search).get("app");
  if (q === "0") return false;
  return q === "1" || eInstalirano() || chetiLS(PREGLED) === "1";
}
function abonirayRezhim(promyana: () => void) {
  const m = window.matchMedia("(display-mode: standalone)");
  m.addEventListener("change", promyana);
  return () => m.removeEventListener("change", promyana);
}

export function AppRezhim() {
  const pathname = usePathname();
  // useSyncExternalStore вместо setState в effect: на сървъра е false,
  // в браузъра се чете веднага, без второ рендериране.
  const app = useSyncExternalStore(abonirayRezhim, vAppRezhim, () => false);
  const [lenta, setLenta] = useState<null | "android" | "iphone">(null);
  const [iphonePomosht, setIphonePomosht] = useState(false);
  const [podkana, setPodkana] = useState<InstallEvent | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    const q = new URLSearchParams(window.location.search).get("app");
    if (q === "1") pishiLS(PREGLED, "1");
    if (q === "0") pishiLS(PREGLED, null);

    if (vAppRezhim()) return;

    // Лентата „Инсталирай“ само на телефон, не във Facebook/Instagram
    // браузъра (там инсталиране не може) и не ако е скрита наскоро.
    const ua = navigator.userAgent;
    const telefon = window.matchMedia("(max-width: 1023px)").matches;
    const vgraden = /FBAN|FBAV|FB_IAB|Instagram|Messenger|TikTok|musical_ly/i.test(ua);
    const skrita = Number(chetiLS(SKRITA_LENTA) ?? 0);
    const skoro = Date.now() - skrita < SKRITA_DNI * 864e5;
    if (!telefon || vgraden || skoro) return;

    const iphone = /iPhone|iPad|iPod/.test(ua) && /Safari/.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua);
    let taymer: ReturnType<typeof setTimeout> | undefined;
    if (iphone) taymer = setTimeout(() => setLenta("iphone"), 15000);

    const naPodkana = (e: Event) => {
      e.preventDefault();
      setPodkana(e as InstallEvent);
      taymer = setTimeout(() => setLenta("android"), 15000);
    };
    window.addEventListener("beforeinstallprompt", naPodkana);
    return () => {
      window.removeEventListener("beforeinstallprompt", naPodkana);
      if (taymer) clearTimeout(taymer);
    };
  }, []);

  useEffect(() => {
    if (app) document.documentElement.dataset.app = "1";
    else delete document.documentElement.dataset.app;
  }, [app]);

  // В приложението: футърът на сайта се вижда само в „Профил“ (там са
  // условията и поверителността), а новата страница влиза с лека анимация.
  useEffect(() => {
    if (!app) return;
    const html = document.documentElement;
    if (pathname.startsWith("/dashboard")) html.dataset.appProfil = "1";
    else delete html.dataset.appProfil;
    const main = document.querySelector("main");
    if (!main) return;
    main.classList.remove("app-vhod");
    void main.offsetWidth; // рестартира анимацията
    main.classList.add("app-vhod");
  }, [app, pathname]);

  function skriyLenta() {
    pishiLS(SKRITA_LENTA, String(Date.now()));
    setLenta(null);
    setIphonePomosht(false);
  }

  async function instaliray() {
    if (!podkana) return;
    await podkana.prompt();
    await podkana.userChoice.catch(() => null);
    setPodkana(null);
    skriyLenta();
  }

  // key: на нова страница менюто започва отново показано.
  if (app) return <DolnoMenyu key={pathname} pathname={pathname} />;

  if (!lenta) return null;

  return (
    <div className="fixed inset-x-3 bottom-3 z-[80] rounded-[22px] bg-white p-4 shadow-[0_18px_50px_-12px_rgba(15,43,71,0.45)] ring-1 ring-slate-200 lg:hidden">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/app/icon-192.png" alt="" className="h-12 w-12 shrink-0 rounded-[14px]" />
        <div className="min-w-0 flex-1">
          <div className="font-bold text-[#0F2B47]">Приложението imotpoint</div>
          <div className="text-sm text-[#6B7A8C]">Икона на телефона, по-бързо, на цял екран</div>
        </div>
        <button
          type="button"
          onClick={skriyLenta}
          aria-label="Скрий"
          className="-mr-1 grid h-11 w-11 shrink-0 place-items-center rounded-full text-xl text-slate-400"
        >
          ×
        </button>
      </div>

      {iphonePomosht ? (
        <ol className="mt-3 space-y-2 rounded-2xl bg-[#EEF3F8] p-3 text-[0.95rem] text-[#0F2B47]">
          <li>
            1. Натисни бутона <b>Сподели</b>{" "}
            <SpodeliIkona /> долу в Safari
          </li>
          <li>
            2. Избери <b>„Добави към началния екран“</b>
          </li>
          <li>
            3. Натисни <b>„Добави“</b> горе вдясно
          </li>
        </ol>
      ) : (
        <button
          type="button"
          onClick={lenta === "android" ? instaliray : () => setIphonePomosht(true)}
          className="mt-3 w-full rounded-full bg-[#2DBA88] py-3.5 text-base font-bold text-white"
        >
          {lenta === "android" ? "Инсталирай" : "Как да го добавя?"}
        </button>
      )}
    </div>
  );
}

function SpodeliIkona() {
  return (
    <svg viewBox="0 0 24 24" className="inline h-5 w-5 align-[-4px] text-[#1B5080]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

const TABOVE = [
  { href: "/listings", label: "Обяви", ikona: "dom", aktivno: ["/listings", "/imoti", "/ceni"] },
  { href: "/karta", label: "Карта", ikona: "karta", aktivno: ["/karta"] },
  { href: "/dashboard/listings/new", label: "Публикувай", ikona: "plus", aktivno: ["/dashboard/listings/new"] },
  { href: "/tarsya-imot", label: "Търся", ikona: "lupa", aktivno: ["/tarsya-imot"] },
  { href: "/dashboard", label: "Профил", ikona: "chovek", aktivno: ["/dashboard", "/login", "/register"] },
] as const;

function DolnoMenyu({ pathname }: { pathname: string }) {
  const aktiven = (a: readonly string[]) =>
    a.some((p) => pathname === p || pathname.startsWith(p + "/"));
  // „Профил“ не свети, когато си в „Публикувай“ (и двете са под /dashboard).
  const publikuvai = aktiven(["/dashboard/listings/new"]);

  // Като в новите приложения (iOS 26): менюто плава над долния ръб,
  // скрива се, докато скролваш надолу, и се връща при скрол нагоре.
  const [skrito, setSkrito] = useState(false);
  useEffect(() => {
    let posledno = window.scrollY;
    let chaka = false;
    const naSkrol = () => {
      if (chaka) return;
      chaka = true;
      requestAnimationFrame(() => {
        const y = window.scrollY;
        const kray = y + window.innerHeight >= document.documentElement.scrollHeight - 40;
        if (y < 80 || kray) setSkrito(false);
        else if (y > posledno + 6) setSkrito(true);
        else if (y < posledno - 6) setSkrito(false);
        posledno = y;
        chaka = false;
      });
    };
    window.addEventListener("scroll", naSkrol, { passive: true });
    return () => window.removeEventListener("scroll", naSkrol);
  }, []);

  return (
    <nav
      aria-label="Долно меню"
      data-app-menyu
      className={`fixed inset-x-3 z-[60] mx-auto max-w-md transition-[transform,opacity] duration-300 ease-[cubic-bezier(.2,.8,.2,1)] lg:hidden ${skrito ? "pointer-events-none translate-y-[140%] opacity-0" : "translate-y-0 opacity-100"}`}
      style={{ bottom: "calc(max(env(safe-area-inset-bottom), 1.1rem) + 0.6rem)" }}
    >
      <div className="flex items-center justify-between rounded-[30px] border border-white/70 bg-white/80 px-1.5 py-1.5 shadow-[0_14px_40px_-12px_rgba(15,43,71,0.35)] ring-1 ring-[#0F2B47]/5 backdrop-blur-2xl backdrop-saturate-150">
        {TABOVE.map((t) => {
          const on = t.ikona === "chovek" ? aktiven(t.aktivno) && !publikuvai : aktiven(t.aktivno);
          if (t.ikona === "plus") {
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-label={t.label}
                className="app-natisk grid h-14 w-14 shrink-0 place-items-center rounded-full bg-[#2DBA88] text-white shadow-[0_10px_22px_-8px_rgba(45,186,136,0.9)]"
              >
                <Ikona ime="plus" />
              </Link>
            );
          }
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={on ? "page" : undefined}
              className={`app-natisk flex h-14 flex-1 flex-col items-center justify-center gap-0.5 rounded-[24px] text-[0.68rem] font-bold transition-colors duration-200 ${on ? "bg-[#1B5080]/10 text-[#1B5080]" : "text-[#8A97A8]"}`}
            >
              <Ikona ime={t.ikona} />
              {t.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

function Ikona({ ime }: { ime: string }) {
  const p = {
    viewBox: "0 0 24 24",
    className: "h-6 w-6",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  switch (ime) {
    case "dom":
      return (
        <svg {...p}>
          <path d="M3 11 12 3l9 8" />
          <path d="M5 10v10h14V10" />
          <path d="M10 20v-6h4v6" />
        </svg>
      );
    case "karta":
      return (
        <svg {...p}>
          <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" />
          <circle cx="12" cy="9" r="2.5" />
        </svg>
      );
    case "plus":
      return (
        <svg {...p} strokeWidth={2.8}>
          <path d="M12 5v14M5 12h14" />
        </svg>
      );
    case "lupa":
      return (
        <svg {...p}>
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      );
    default:
      return (
        <svg {...p}>
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
        </svg>
      );
  }
}
