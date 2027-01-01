"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { TUROVE, type TurId, type TurStapka } from "@/lib/kak-raboti";
import { zapishiSabitie } from "@/lib/sabitie";

/**
 * Обиколка „стъпка по стъпка“: екранът се затъмнява и замъглява, един
 * бутон остава осветен, а до него пише накратко за какво служи.
 * „Напред“ / „Назад“ / „Пропусни“. Стъпките са в `lib/kak-raboti.ts`.
 *
 * Тръгва сама веднъж на страница (localStorage). С `?tur=1` в адреса
 * тръгва пак — така я пуска бутонът на /kak-raboti.
 *
 * Затъмнението е от четири панела около бутона, а не една маска с
 * дупка: така замъгляването работи еднакво и на стари iPhone-и.
 */

const PREFIKS = "ip_tur_";
const OTSTAP = 8;

type Kutiya = { x: number; y: number; w: number; h: number };

function vidimElement(selektor: string): HTMLElement | null {
  const vsichki = document.querySelectorAll<HTMLElement>(selektor);
  for (const el of vsichki) {
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) return el;
  }
  return null;
}

function veche(id: string) {
  try {
    return window.localStorage.getItem(PREFIKS + id) === "1";
  } catch {
    return true;
  }
}

function zapomni(id: string) {
  try {
    window.localStorage.setItem(PREFIKS + id, "1");
  } catch {
    /* частен режим — няма как да запомним */
  }
}

/** Изтрива спомена за всички обиколки (бутонът на /kak-raboti). */
export function nuliraiTurovete() {
  try {
    for (const id of Object.keys(TUROVE)) {
      window.localStorage.removeItem(PREFIKS + id);
    }
  } catch {
    /* няма какво да се направи */
  }
}

export function Tur({ id, zabavyane = 1200 }: { id: TurId; zabavyane?: number }) {
  const [stapki, setStapki] = useState<TurStapka[] | null>(null);
  const [nomer, setNomer] = useState(0);
  const [kutiya, setKutiya] = useState<Kutiya | null>(null);
  const [razmer, setRazmer] = useState({ w: 0, h: 0 });
  const balonRef = useRef<HTMLDivElement>(null);
  const [visochinaBalon, setVisochinaBalon] = useState(160);

  // Старт: веднъж сам, или винаги с ?tur=1.
  useEffect(() => {
    const ot = new URLSearchParams(window.location.search).get("tur") === "1";
    if (!ot && veche(id)) return;
    const timer = window.setTimeout(() => {
      // Само стъпките, чийто бутон се вижда на този екран.
      const nalichni = TUROVE[id].filter((s) => !s.cel || vidimElement(s.cel));
      if (nalichni.length) {
        setStapki(nalichni);
        setNomer(0);
        zapishiSabitie("tur", "pokaza", id);
      }
    }, zabavyane);
    return () => window.clearTimeout(timer);
  }, [id, zabavyane]);

  const stapka = stapki?.[nomer] ?? null;

  const izmeri = useCallback(() => {
    setRazmer({ w: window.innerWidth, h: window.innerHeight });
    if (!stapka?.cel) {
      setKutiya(null);
      return;
    }
    const el = vidimElement(stapka.cel);
    if (!el) {
      setKutiya(null);
      return;
    }
    const r = el.getBoundingClientRect();
    setKutiya({
      x: r.left - OTSTAP,
      y: r.top - OTSTAP,
      w: r.width + OTSTAP * 2,
      h: r.height + OTSTAP * 2,
    });
  }, [stapka]);

  // При нова стъпка: превърти бутона до средата и го измери.
  useEffect(() => {
    if (!stapka) return;
    const el = stapka.cel ? vidimElement(stapka.cel) : null;
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
    const kadar = window.requestAnimationFrame(izmeri);
    const t1 = window.setTimeout(izmeri, 350);
    const t2 = window.setTimeout(izmeri, 800);
    window.addEventListener("resize", izmeri);
    window.addEventListener("scroll", izmeri, { passive: true });
    return () => {
      window.cancelAnimationFrame(kadar);
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.removeEventListener("resize", izmeri);
      window.removeEventListener("scroll", izmeri);
    };
  }, [stapka, izmeri]);

  useLayoutEffect(() => {
    if (balonRef.current) setVisochinaBalon(balonRef.current.offsetHeight);
  }, [stapka, kutiya]);

  const krai = useCallback(() => {
    zapomni(id);
    setStapki(null);
  }, [id]);

  useEffect(() => {
    if (!stapki) return;
    const klavish = (e: KeyboardEvent) => {
      if (e.key === "Escape") krai();
    };
    window.addEventListener("keydown", klavish);
    return () => window.removeEventListener("keydown", klavish);
  }, [stapki, krai]);

  if (!stapki || !stapka || razmer.w === 0) return null;

  const posledna = nomer === stapki.length - 1;
  const { w: W, h: H } = razmer;
  const shirinaBalon = Math.min(340, W - 24);

  // Къде е балонът: под бутона, ако има място, иначе над него; без
  // бутон — по средата.
  let balonStil: React.CSSProperties;
  if (kutiya) {
    const left = Math.max(
      12,
      Math.min(kutiya.x + kutiya.w / 2 - shirinaBalon / 2, W - shirinaBalon - 12),
    );
    const otdolu = kutiya.y + kutiya.h + 12;
    const top =
      otdolu + visochinaBalon < H - 12
        ? otdolu
        : Math.max(12, kutiya.y - 12 - visochinaBalon);
    balonStil = { left, top, width: shirinaBalon };
  } else {
    balonStil = {
      left: (W - shirinaBalon) / 2,
      top: Math.max(12, (H - visochinaBalon) / 2),
      width: shirinaBalon,
    };
  }

  const panel = "fixed bg-slate-950/55 backdrop-blur-[3px] transition-all duration-300";
  const k = kutiya;

  return (
    <div className="fixed inset-0 z-[1300]" role="dialog" aria-modal="true" aria-label={stapka.zaglavie}>
      {k ? (
        <>
          <div className={panel} style={{ left: 0, top: 0, width: W, height: Math.max(0, k.y) }} />
          <div className={panel} style={{ left: 0, top: k.y + k.h, width: W, height: Math.max(0, H - k.y - k.h) }} />
          <div className={panel} style={{ left: 0, top: k.y, width: Math.max(0, k.x), height: k.h }} />
          <div className={panel} style={{ left: k.x + k.w, top: k.y, width: Math.max(0, W - k.x - k.w), height: k.h }} />
          {/* Осветеният бутон: рамка около него; натискането му е спряно,
              за да не изскочи човек от обиколката по средата. */}
          <div
            className="fixed rounded-2xl ring-4 ring-accent-400 shadow-[0_0_0_6px_rgba(255,255,255,0.35)] transition-all duration-300"
            style={{ left: k.x, top: k.y, width: k.w, height: k.h }}
          />
        </>
      ) : (
        <div className={`${panel} inset-0`} />
      )}

      <div
        ref={balonRef}
        className="fixed rounded-2xl bg-white p-4 text-slate-700 shadow-[0_24px_60px_-20px_rgba(15,36,56,0.7)] transition-[top,left] duration-300"
        style={balonStil}
      >
        <p className="text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-brand-600">
          Стъпка {nomer + 1} от {stapki.length}
        </p>
        <p className="mt-1 font-display text-lg font-semibold text-slate-900">
          {stapka.zaglavie}
        </p>
        <p className="mt-1 text-[0.95rem] leading-snug">{stapka.tekst}</p>

        <div className="mt-4 flex items-center justify-between gap-2">
          {posledna ? (
            <span />
          ) : (
            <button
              type="button"
              onClick={() => {
                zapishiSabitie("tur", "propusna", id);
                krai();
              }}
              className="px-1 py-2 text-sm font-semibold text-slate-500 hover:text-slate-800"
            >
              Пропусни
            </button>
          )}
          <div className="flex gap-2">
            {nomer > 0 && (
              <button
                type="button"
                onClick={() => setNomer((n) => n - 1)}
                className="rounded-full border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Назад
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (posledna) {
                  zapishiSabitie("tur", "do-kraya", id);
                  krai();
                } else setNomer((n) => n + 1);
              }}
              className="rounded-full bg-brand-600 px-5 py-2 text-sm font-bold text-white hover:bg-brand-700"
            >
              {posledna ? "Разбрах" : "Напред"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Линк, който пуска обиколката на дадена страница отначало (и забравя
 * кои обиколки човек вече е видял, за да излязат пак и по другите).
 */
export function TurLink({
  href = "/",
  children,
  className,
}: {
  href?: string;
  children: React.ReactNode;
  className?: string;
}) {
  const sep = href.includes("?") ? "&" : "?";
  return (
    <Link href={`${href}${sep}tur=1`} onClick={nuliraiTurovete} className={className}>
      {children}
    </Link>
  );
}
