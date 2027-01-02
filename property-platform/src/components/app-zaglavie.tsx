"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/logo";

/**
 * В приложението (html[data-app]) хедърът не показва логото „imotpoint.com“
 * като сайт, а заглавие на екрана като в приложенията: „Обяви“, „Карта“…
 * Извън приложението не се вижда (клас app-samo в globals.css).
 */
const ZAGLAVIYA: [string, string][] = [
  ["/dashboard/listings/new", "Нова обява"],
  ["/dashboard/messages", "Съобщения"],
  ["/dashboard", "Профил"],
  ["/listings/", "Обява"],
  ["/listings", "Обяви"],
  ["/karta", "Карта"],
  ["/tarsya-imot", "Търся имот"],
  ["/polezno", "Полезно"],
  ["/ceni", "Цени"],
  ["/login", "Вход"],
  ["/register", "Регистрация"],
  ["/admin", "Админ"],
];

// Страниците с обиколка „стъпка по стъпка“ (<Tur id=…/>). Там в
// приложението до заглавието стои „?“: обиколката тръгва сама само
// веднъж, а после — само ако човек натисне „?“.
const S_TUR = [
  /^\/$/,
  /^\/listings$/,
  /^\/karta$/,
  /^\/tarsya-imot$/,
  /^\/ocenka-na-imot$/,
  /^\/proverka-na-imot$/,
  /^\/dashboard$/,
  /^\/dashboard\/listings\/new$/,
  /^\/ceni\/[^/]+(\/[^/]+)?$/,
];

export function AppZaglavie() {
  const pathname = usePathname();
  const z = ZAGLAVIYA.find(([p]) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : p + "/"))?.[1];
  const imaTur = S_TUR.some((r) => r.test(pathname));
  return (
    <div className="app-samo min-w-0 items-center gap-2">
      <Link href="/listings" className="flex min-w-0 items-center gap-2">
        <BrandMark className="h-8 w-8 shrink-0" />
        <span className="truncate text-[1.35rem] font-extrabold tracking-tight text-[#0F2B47]">
          {z ?? "imotpoint"}
        </span>
      </Link>
      {imaTur && (
        <button
          type="button"
          aria-label="Покажи как работи този екран"
          onClick={() => {
            const u = new URL(window.location.href);
            u.searchParams.set("tur", "1");
            window.location.assign(u.toString());
          }}
          className="app-natisk grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#1B5080]/10 text-[0.95rem] font-extrabold text-[#1B5080]"
        >
          ?
        </button>
      )}
    </div>
  );
}
