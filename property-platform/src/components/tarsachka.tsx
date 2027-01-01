"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { zapishiSabitie } from "@/lib/sabitie";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { PREDLOZHENIYA, podgotvi, tarsi, type Zapis } from "@/lib/tarsachka-tarsene";

/**
 * Търсачката в горното меню: лупа, която отваря прозорец „Какво търсиш?“.
 * Индексът (`/api/tarsachka`) се тегли чак при първото отваряне.
 *
 * В хедъра стои два пъти (компютър и телефон, едното скрито с CSS).
 * Клавишите Ctrl+K и „/“ слуша само копието с `klavishi`, иначе
 * биха се отворили два прозореца наведнъж.
 */

let kesh: Promise<Zapis[]> | null = null;
function vzemiIndeks(): Promise<Zapis[]> {
  kesh ??= fetch("/api/tarsachka")
    .then((r) => (r.ok ? (r.json() as Promise<Zapis[]>) : []))
    .catch(() => {
      kesh = null;
      return [];
    });
  return kesh;
}

function Lupa({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} className={className} aria-hidden>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" strokeLinecap="round" />
    </svg>
  );
}

export function Tarsachka({ variant, klavishi = false }: { variant: "desktop" | "mobile"; klavishi?: boolean }) {
  const router = useRouter();
  const [otvoreno, setOtvoreno] = useState(false);
  const [zayavka, setZayavka] = useState("");
  const [indeks, setIndeks] = useState<Zapis[] | null>(null);
  const [izbran, setIzbran] = useState(0);
  const pole = useRef<HTMLInputElement>(null);

  const podgotven = useMemo(() => (indeks ? podgotvi(indeks) : []), [indeks]);

  const rezultati = useMemo(() => {
    if (!indeks) return [];
    if (!zayavka.trim()) {
      return PREDLOZHENIYA.map((h) => indeks.find((z) => z.href === h)).filter((z): z is Zapis => Boolean(z));
    }
    return tarsi(podgotven, zayavka);
  }, [indeks, podgotven, zayavka]);

  function otvori() {
    setOtvoreno(true);
    zapishiSabitie("tarsachka", "otvori");
    vzemiIndeks().then(setIndeks);
  }

  function zatvori() {
    setOtvoreno(false);
    setZayavka("");
    setIzbran(0);
  }

  function idi(z: Zapis) {
    zapishiSabitie("tarsachka", zayavka.trim() ? "izbra" : "izbra-predlozhenie");
    zatvori();
    router.push(z.href);
  }

  useEffect(() => {
    if (!klavishi) return;
    function naKlavish(e: KeyboardEvent) {
      const cel = e.target as HTMLElement | null;
      const pishe = cel && (cel.tagName === "INPUT" || cel.tagName === "TEXTAREA" || cel.isContentEditable);
      if ((e.key === "k" || e.key === "K") && (e.ctrlKey || e.metaKey)) {
        e.preventDefault();
        otvori();
      } else if (e.key === "/" && !pishe) {
        e.preventDefault();
        otvori();
      }
    }
    window.addEventListener("keydown", naKlavish);
    return () => window.removeEventListener("keydown", naKlavish);
  }, [klavishi]);

  useEffect(() => {
    if (!otvoreno) return;
    pole.current?.focus();
    const staro = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = staro;
    };
  }, [otvoreno]);

  function naKlavishVPoleto(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Escape") {
      zatvori();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setIzbran((i) => Math.min(i + 1, rezultati.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setIzbran((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && rezultati[izbran]) {
      e.preventDefault();
      idi(rezultati[izbran]);
    }
  }

  return (
    <>
      {variant === "desktop" ? (
        <button
          type="button"
          onClick={otvori}
          data-tur="tarsachka-menyu"
          aria-label="Търси в сайта"
          title="Търси в сайта (Ctrl+K)"
          className="flex h-10 w-10 items-center justify-center rounded-full text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 xl:border xl:border-slate-200 xl:bg-white"
        >
          <Lupa className="h-[18px] w-[18px]" />
        </button>
      ) : (
        <button
          type="button"
          onClick={otvori}
          aria-label="Търси в сайта"
          className="flex h-11 w-9 items-center justify-center rounded-xl text-slate-700 transition hover:bg-slate-50"
        >
          <Lupa className="h-5 w-5" />
        </button>
      )}

      {otvoreno &&
        createPortal(
        <div
          className="fixed inset-0 z-[1200] flex items-start justify-center bg-slate-900/40 px-3 pt-3 backdrop-blur-sm sm:pt-20"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) zatvori();
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Търси в сайта"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl">
            <div className="flex items-center gap-3 border-b border-slate-200 px-4">
              <Lupa className="h-5 w-5 shrink-0 text-slate-400" />
              <input
                ref={pole}
                value={zayavka}
                onChange={(e) => {
                  setZayavka(e.target.value);
                  setIzbran(0);
                }}
                onKeyDown={naKlavishVPoleto}
                placeholder="Какво търсиш? Напр. наследство, капаро, Пловдив"
                className="h-14 w-full bg-transparent text-base text-slate-900 outline-none placeholder:text-slate-400"
                enterKeyHint="go"
                autoComplete="off"
                spellCheck={false}
              />
              <button
                type="button"
                onClick={zatvori}
                className="shrink-0 rounded-lg px-2 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100"
              >
                Затвори
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-2">
              {!indeks ? (
                <p className="px-3 py-6 text-center text-sm text-slate-500">Зареждам…</p>
              ) : rezultati.length === 0 ? (
                <div className="px-3 py-6 text-center text-sm text-slate-600">
                  <p>Не намерих нищо за „{zayavka.trim()}“.</p>
                  <p className="mt-1">
                    Опитай с друга дума или виж{" "}
                    <button type="button" className="font-semibold text-brand-700 underline" onClick={() => idi({ href: "/polezno", zaglavie: "", opisanie: "", vid: "Страница" })}>
                      Полезно
                    </button>{" "}
                    и{" "}
                    <button type="button" className="font-semibold text-brand-700 underline" onClick={() => idi({ href: "/listings", zaglavie: "", opisanie: "", vid: "Страница" })}>
                      всички обяви
                    </button>
                    .
                  </p>
                </div>
              ) : (
                <>
                  {!zayavka.trim() && (
                    <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Често търсени</p>
                  )}
                  <ul>
                    {rezultati.map((z, i) => (
                      <li key={`${z.href}|${z.zaglavie}`}>
                        <button
                          type="button"
                          onClick={() => idi(z)}
                          onMouseEnter={() => setIzbran(i)}
                          className={`flex w-full items-start gap-3 rounded-xl px-3 py-2.5 text-left transition ${i === izbran ? "bg-slate-100" : ""}`}
                        >
                          <span className="mt-0.5 w-[5.5rem] shrink-0 text-[0.7rem] font-bold uppercase tracking-wide text-accent-700">
                            {z.vid}
                          </span>
                          <span className="min-w-0">
                            <span className="block font-semibold text-slate-900">{z.zaglavie}</span>
                            <span className="block truncate text-sm text-slate-500">{z.opisanie}</span>
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </div>,
          // Порталът е нужен: хедърът е с backdrop-blur и иначе
          // `fixed` прозорецът би покрил само лентата на менюто.
          document.body,
        )}
    </>
  );
}
