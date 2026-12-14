"use client";

import { useEffect, type RefObject } from "react";
import { createClient } from "@/lib/supabase/client";

/**
 * Броене на гледането на видеата в „Полезно“ за /admin/statistika (блок
 * „Полезно“, таблица `polezno_videa`, миграция 20261214170000).
 *
 * Записва: пуснато, стигнато до 25 %, 50 %, 75 % и до края. Всяка стъпка
 * веднъж за едно отваряне на видеото. Човекът е същият `ip_posetitel`
 * като в общия брояч; браузър, в който е влизал админ (`ip_admin`), не
 * се брои. Пише направо в Supabase, не през сървъра на сайта.
 */

type Stapka = "pusna" | "25" | "50" | "75" | "kraj";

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

export function useVideoBroyach(
  ref: RefObject<HTMLVideoElement | null>,
  slug: string,
  mesto: "tema" | "biblioteka",
) {
  useEffect(() => {
    const video = ref.current;
    if (!video) return;
    if (/bot|crawl|spider|preview|lighthouse/i.test(navigator.userAgent)) return;

    const izprateni = new Set<Stapka>();
    const izprati = (stapka: Stapka) => {
      if (izprateni.has(stapka)) return;
      izprateni.add(stapka);
      const p = posetitel();
      if (!p) return;
      // Заявката на supabase-js тръгва чак при .then.
      createClient()
        .rpc("polezno_video", {
          p_posetitel: p,
          p_slug: slug,
          p_mesto: mesto,
          p_stapka: stapka,
        })
        .then(() => {});
    };

    const pusna = () => izprati("pusna");
    const napredak = () => {
      const d = video.duration;
      if (!d || !Number.isFinite(d)) return;
      const chast = video.currentTime / d;
      if (chast >= 0.25) izprati("25");
      if (chast >= 0.5) izprati("50");
      if (chast >= 0.75) izprati("75");
      // Последните секунди са крайният надпис; 95 % се брои за докрай.
      if (chast >= 0.95) izprati("kraj");
    };
    const kraj = () => izprati("kraj");

    video.addEventListener("play", pusna);
    video.addEventListener("timeupdate", napredak);
    video.addEventListener("ended", kraj);
    return () => {
      video.removeEventListener("play", pusna);
      video.removeEventListener("timeupdate", napredak);
      video.removeEventListener("ended", kraj);
    };
  }, [ref, slug, mesto]);
}
