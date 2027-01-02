"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { OTZIV_OSTAVEN, OtzivProzorec, Zvezda } from "@/components/otzivi/otziv-forma";

/**
 * Малко балонче „Остави отзив“ в долния ляв ъгъл (десният е за помощника), като на сайтовете за отзиви.
 *
 * - Само за влезли потребители, които още нямат отзив (`imam_otziv()`).
 * - Излиза след 1 минута на сайта (брои се само времето, когато разделът
 *   е отворен, през страниците на едно отваряне — sessionStorage).
 * - Излиза веднъж: щом се покаже, не се показва пак 60 дни, независимо
 *   дали е затворено или не. След изпратен отзив — никога.
 * - Не излиза във форми (публикуване, редакция, вход), в админа и на /otzivi.
 *
 * Преглед: `?otziv-pokana=1` показва балончето след 3 секунди и без вход.
 */

const SEKUNDI = 60;
const BROYACH = "ip_otziv_sek";
const POKAZANA = "ip_otziv_pokana_na";
const PAUZA_DNI = 60;

function chetiLS(k: string) {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
}
function pishiLS(k: string, v: string) {
  try {
    localStorage.setItem(k, v);
  } catch {}
}
function sekundi() {
  try {
    return Number(sessionStorage.getItem(BROYACH)) || 0;
  } catch {
    return 0;
  }
}
function zapishiSekundi(n: number) {
  try {
    sessionStorage.setItem(BROYACH, String(n));
  } catch {}
}

const ZABRANENI = [
  "/admin",
  "/login",
  "/register",
  "/otzivi",
  "/dashboard/listings",
  "/dashboard/profile",
  "/zabravena-parola",
  "/nova-parola",
  "/auth",
];

export function OtzivPokana() {
  const pathname = usePathname();
  const [vidima, setVidima] = useState(false);
  const [prozorec, setProzorec] = useState(0); // 0 = затворен, иначе звезди
  const [nad, setNad] = useState(0);
  const razreshena = !ZABRANENI.some((p) => pathname === p || pathname.startsWith(p + "/"));

  useEffect(() => {
    if (!razreshena || vidima) return;
    const pregled = new URLSearchParams(window.location.search).get("otziv-pokana") === "1";

    if (!pregled) {
      if (chetiLS(OTZIV_OSTAVEN) === "1") return;
      const na = Number(chetiLS(POKAZANA) ?? 0);
      if (Date.now() - na < PAUZA_DNI * 864e5) return;
    }

    const cel = pregled ? 3 : SEKUNDI;
    let sek = pregled ? 0 : sekundi();
    const tiktak = setInterval(async () => {
      if (document.hidden) return;
      sek += 1;
      if (!pregled) zapishiSekundi(sek);
      if (sek < cel) return;
      clearInterval(tiktak);

      if (!pregled) {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        if (!data.session) return;
        const { data: ima, error } = await supabase.rpc("imam_otziv");
        if (error) return; // по-добре без покана, отколкото повторна
        if (ima) {
          pishiLS(OTZIV_OSTAVEN, "1");
          return;
        }
        pishiLS(POKAZANA, String(Date.now()));
      }
      setVidima(true);
    }, 1000);
    return () => clearInterval(tiktak);
  }, [razreshena, vidima]);

  if (prozorec) {
    return (
      <OtzivProzorec
        otvoren
        nachalniZvezdi={prozorec}
        zatvori={() => {
          setProzorec(0);
          setVidima(false);
        }}
      />
    );
  }
  if (!vidima || !razreshena) return null;

  return (
    <div
      role="complementary"
      aria-label="Покана за отзив"
      className="fixed bottom-4 left-4 z-[90] w-[calc(100vw-2rem)] max-w-[330px] animate-[otziv-vlez_.35s_ease-out] rounded-[22px] bg-white p-4 shadow-[0_18px_50px_-12px_rgba(15,43,71,0.45)] ring-1 ring-slate-200 [html[data-app]_&]:bottom-[calc(5.75rem+env(safe-area-inset-bottom))]"
    >
      <button
        type="button"
        onClick={() => setVidima(false)}
        aria-label="Затвори"
        className="absolute right-2 top-2 grid h-9 w-9 place-items-center rounded-full text-xl text-slate-400 hover:bg-slate-100"
      >
        ×
      </button>
      <p className="pr-8 font-semibold text-[#0F2B47]">Как ти се струва imotpoint?</p>
      <p className="mt-0.5 text-sm text-[#6B7A8C]">Отнема 10 секунди.</p>
      <div className="mt-2 flex gap-1" onMouseLeave={() => setNad(0)}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            aria-label={`${n} от 5 звезди`}
            onClick={() => setProzorec(n)}
            onMouseEnter={() => setNad(n)}
            className="grid h-11 w-11 place-items-center transition hover:scale-110 active:scale-90"
          >
            <Zvezda plna={n <= nad} razmer="h-8 w-8" />
          </button>
        ))}
      </div>
    </div>
  );
}
