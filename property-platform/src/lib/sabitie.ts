"use client";

import { createClient } from "@/lib/supabase/client";

/**
 * Действия вътре в новите функции за /admin/novosti (таблица
 * `funkcii_sabitiya`, миграция 20270101090205_novosti_sledene.sql).
 *
 * Човекът е същият `ip_posetitel` като в общия брояч. Браузър, в който е
 * влизал админ (`ip_admin`), и ботовете не се записват. Пише направо в
 * Supabase, не през сървъра на сайта. Повторение на същото действие до
 * 10 минути базата само пропуска.
 */

export type Funkciya =
  | "predlozhi-cena"
  | "ocenka"
  | "nasledstvo"
  | "proverka"
  | "tarsachka"
  | "tur"
  | "tarsya-imot"
  | "karta"
  | "ceni";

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

export function zapishiSabitie(funkciya: Funkciya, deystvie: string, detayl?: string) {
  if (typeof window === "undefined") return;
  if (/bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent)) return;
  const p = posetitel();
  if (!p) return;
  // Заявката на supabase-js тръгва чак при .then.
  createClient()
    .rpc("zapishi_sabitie", {
      p_posetitel: p,
      p_funkciya: funkciya,
      p_deystvie: deystvie,
      p_detayl: detayl?.toLowerCase() ?? null,
    })
    .then(
      () => {},
      () => {},
    );
}
