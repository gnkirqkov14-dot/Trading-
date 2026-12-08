"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Stapka } from "@/lib/funiya";

/**
 * Пътят към абонамента: съобщава стъпките на /api/funiya (виж
 * lib/funiya.ts). Изпраща и забравя — нищо не чака отговора.
 *
 * Човекът е същият идентификатор като в брояча на посещенията
 * (`ip_posetitel` в localStorage). Браузър, в който е влизал админ
 * (`ip_admin`), не се брои.
 */

const MARKER_REG = "ip_funiya_reg";
const MARKER_SROK_MS = 24 * 60 * 60 * 1000;

function posetitel(): string | null {
  try {
    if (localStorage.getItem("ip_admin") === "1") return null;
    let v = localStorage.getItem("ip_posetitel");
    if (!v) {
      v = crypto.randomUUID();
      localStorage.setItem("ip_posetitel", v);
    }
    return v;
  } catch {
    return null;
  }
}

export function izprati(
  stapka: Stapka,
  dop: { listing_id?: string | null; iztochnik?: string | null } = {},
) {
  if (/bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent)) return;
  const p = posetitel();
  if (!p) return;
  const tyalo = JSON.stringify({ stapka, posetitel: p, ...dop });
  try {
    // keepalive: заявката оцелява и когато кликът сменя страницата.
    void fetch("/api/funiya", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: tyalo,
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* нищо */
  }
}

/** Отбелязва, че човекът е пратен към вход/регистрация от абонамента. */
export function pratenKamRegistraciya(iztochnik: string) {
  izprati("nujna_registraciya", { iztochnik });
  try {
    localStorage.setItem(MARKER_REG, String(Date.now()));
  } catch {
    /* нищо */
  }
}

/**
 * Глобалната част (в layout-а): кликове по линкове към /abonament и към
 * вход/регистрация, отварянето на /abonament, връщането от Stripe и
 * влизането на човек, пратен от абонамента.
 */
export function Funiya() {
  const pathname = usePathname();

  useEffect(() => {
    const klik = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a");
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      const pat = href.split("?")[0];
      if (pat === "/abonament") {
        const izt = a.closest("[data-funiya]")?.getAttribute("data-funiya");
        if (izt)
          izprati("klik_kutiya", {
            iztochnik: izt,
            listing_id: a
              .closest("[data-funiya-obyava]")
              ?.getAttribute("data-funiya-obyava"),
          });
        else if (a.closest("header")) izprati("klik_menu", { iztochnik: "menu" });
        else if (a.closest("footer")) izprati("klik_menu", { iztochnik: "futar" });
        else izprati("klik_menu", { iztochnik: "drugo" });
        return;
      }
      if (
        location.pathname === "/abonament" &&
        (pat === "/login" || pat === "/register")
      ) {
        pratenKamRegistraciya(pat === "/login" ? "vhod" : "registraciya");
      }
    };
    document.addEventListener("click", klik, true);
    return () => document.removeEventListener("click", klik, true);
  }, []);

  useEffect(() => {
    if (pathname === "/abonament") {
      izprati("otvori_abonament");
      // Връщане от Stripe с „назад“ (cancel_url е /abonament?otkaz=1).
      if (new URLSearchParams(location.search).get("otkaz") === "1")
        izprati("varna_se_bez_plashtane");
    }

    // Пратен към вход/регистрация от абонамента и вече влязъл.
    let marker: number | null = null;
    try {
      marker = Number(localStorage.getItem(MARKER_REG)) || null;
    } catch {
      /* нищо */
    }
    if (!marker) return;
    if (Date.now() - marker > MARKER_SROK_MS) {
      try {
        localStorage.removeItem(MARKER_REG);
      } catch {
        /* нищо */
      }
      return;
    }
    if (pathname === "/login" || pathname === "/register") return;
    void createClient()
      .auth.getSession()
      .then(({ data }) => {
        if (!data.session) return;
        try {
          localStorage.removeItem(MARKER_REG);
        } catch {
          /* нищо */
        }
        izprati("registriran_ot_abonament");
      });
  }, [pathname]);

  return null;
}

/**
 * Кутията „Абонирай се“ в обява: съобщава, че човек без абонамент я е
 * видял (веднъж на обява за браузър). Обвива кутията.
 */
export function FuniyaKutiya({
  listingId,
  iztochnik,
  className,
  children,
}: {
  listingId: string;
  iztochnik: string;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const kluch = `ip_funiya_vidya_${listingId}`;
    try {
      if (localStorage.getItem(kluch)) return;
    } catch {
      /* нищо */
    }
    const nablyudatel = new IntersectionObserver(
      (zapisi) => {
        if (!zapisi.some((z) => z.isIntersecting)) return;
        nablyudatel.disconnect();
        try {
          localStorage.setItem(kluch, "1");
        } catch {
          /* нищо */
        }
        izprati("vidya_kutiya", { listing_id: listingId, iztochnik });
      },
      { threshold: 0.5 },
    );
    nablyudatel.observe(el);
    return () => nablyudatel.disconnect();
  }, [listingId, iztochnik]);

  return (
    <div
      ref={ref}
      className={className}
      data-funiya={iztochnik}
      data-funiya-obyava={listingId}
    >
      {children}
    </div>
  );
}
