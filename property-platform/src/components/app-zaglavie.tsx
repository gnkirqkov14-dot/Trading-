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

export function AppZaglavie() {
  const pathname = usePathname();
  const z = ZAGLAVIYA.find(([p]) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : p + "/"))?.[1];
  return (
    <Link href="/listings" className="app-samo min-w-0 items-center gap-2">
      <BrandMark className="h-8 w-8 shrink-0" />
      <span className="truncate text-[1.35rem] font-extrabold tracking-tight text-[#0F2B47]">
        {z ?? "imotpoint"}
      </span>
    </Link>
  );
}
