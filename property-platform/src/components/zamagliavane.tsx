"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

/**
 * Покана за абонамент за посетители без абонамент.
 *
 * След 45 секунди разглеждане (събират се през страниците и през
 * отварянията на сайта, затова презареждане не помага) излиза покана за
 * абонамент. Обявите НЕ се замъгляват: човек може да продължи да
 * разглежда (адресът, телефонът и името са скрити на сървъра). „Продължи
 * да разглеждаш“ затваря поканата; тя идва пак след още 45 секунди.
 *
 * Поканата никога не излиза на: публикуването и профилът, съобщенията, входът
 * и регистрацията, абонаментът и документите. Търсачките (по user agent)
 * не виждат поканата.
 *
 * Това е само екранът. Контактите са заключени на сървъра.
 */

const KLUCH = "ip_razglezhdane_sek";

/** Секунди разглеждане до поканата (и след всяко затваряне). */
const SEKUNDI = 45;

const SVOBODNI = [
  "/dashboard",
  "/admin",
  "/login",
  "/register",
  "/zabravena-parola",
  "/nova-parola",
  "/auth",
  "/abonament",
  "/moyat-abonament",
  "/usloviya",
  "/poveritelnost",
  "/mahnete-kontakta-mi",
];

const TARSACHKA =
  /bot|crawl|spider|slurp|mediapartners|facebookexternalhit|lighthouse|preview/i;

function procheti() {
  try {
    return Number(localStorage.getItem(KLUCH)) || 0;
  } catch {
    return 0;
  }
}

function zapishi(sek: number) {
  try {
    localStorage.setItem(KLUCH, String(sek));
  } catch {
    /* без localStorage броенето важи само за тази страница */
  }
}

export function Zamagliavane({ vlyazal }: { vlyazal: boolean }) {
  const pathname = usePathname();
  const [izteklo, setIzteklo] = useState(false);

  const svobodna = SVOBODNI.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`),
  );
  const pokazano = izteklo && !svobodna;

  useEffect(() => {
    if (TARSACHKA.test(navigator.userAgent)) return;
    if (procheti() >= SEKUNDI) {
      // Времето е изтекло при предишно разглеждане: показваме поканата веднага.
      const t = setTimeout(() => setIzteklo(true), 0);
      return () => clearTimeout(t);
    }
    if (svobodna) return;

    let sek = procheti();
    const tiktak = setInterval(() => {
      if (document.hidden) return;
      sek += 1;
      zapishi(sek);
      if (sek >= SEKUNDI) {
        clearInterval(tiktak);
        setIzteklo(true);
      }
    }, 1000);
    return () => clearInterval(tiktak);
  }, [svobodna, izteklo]);

  useEffect(() => {
    if (!pokazano) return;
    const predishen = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = predishen;
    };
  }, [pokazano]);

  if (!pokazano) return null;

  const sled = encodeURIComponent(pathname);

  function zatvori() {
    zapishi(0);
    setIzteklo(false);
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="zamagliavane-zaglavie"
      className="fixed inset-x-0 bottom-0 top-[4.75rem] z-[60] flex items-center justify-center bg-slate-900/20 p-4"
    >
      <div className="relative w-full max-w-sm rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-[0_24px_60px_-20px_rgba(15,36,56,0.45)]">
        <button
          type="button"
          onClick={zatvori}
          aria-label="Затвори"
          className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full text-xl text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          ×
        </button>
        <h2
          id="zamagliavane-zaglavie"
          className="font-display text-2xl font-semibold text-slate-900"
        >
          Абонирай се за пълен достъп до сайта
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Телефони, имена, точни адреси и съобщения до собствениците във
          всички обяви.
        </p>
        <Link
          href={`/abonament?sled=${sled}`}
          className="mt-5 block rounded-full bg-slate-900 px-5 py-3 font-bold text-white transition hover:bg-slate-700"
        >
          Абонирай се – €29,90/месец
        </Link>
        {!vlyazal && (
          <Link
            href={`/login?redirectTo=${sled}`}
            className="mt-2 block rounded-full border border-slate-200 bg-white px-5 py-3 font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
          >
            Влез
          </Link>
        )}
        <button
          type="button"
          onClick={zatvori}
          className="mt-2 block w-full rounded-full border border-slate-200 bg-white px-5 py-3 font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
        >
          Продължи да разглеждаш
        </button>
        <Link
          href={vlyazal ? "/dashboard/listings/new" : "/register"}
          className="mt-3 inline-block text-sm text-slate-600 underline underline-offset-2 hover:text-slate-900"
        >
          Публикувай обява безплатно
        </Link>
      </div>
    </div>
  );
}
