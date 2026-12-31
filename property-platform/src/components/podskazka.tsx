"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { PODSKAZKI, type PodskazkaId } from "@/lib/kak-raboti";

/**
 * Кратка подсказка на страница, показва се веднъж. След „Разбрах“ се
 * помни в браузъра (localStorage) и не излиза пак. Текстът е в
 * `lib/kak-raboti.ts` → `PODSKAZKI`.
 *
 * `plavashta` = плава долу над съдържанието (за картата, където няма
 * място в потока). Иначе стои като карта на мястото си.
 *
 * На сървъра и до проверката в браузъра не рисува нищо, за да не
 * премигва на хората, които вече са я затворили.
 */

const PREFIKS = "ip_podskazka_";
const SABITIE = "ip-podskazki";

function abonirai(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(SABITIE, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(SABITIE, callback);
  };
}

function prochetiSkrita(id: string): boolean {
  try {
    return window.localStorage.getItem(PREFIKS + id) === "1";
  } catch {
    // Частен режим в Safari и т.н. — по-добре да не досаждаме.
    return true;
  }
}

/** Връща всички подсказки (бутонът на /kak-raboti). */
export function pokazhiPodskazkitePak() {
  try {
    for (const id of Object.keys(PODSKAZKI)) {
      window.localStorage.removeItem(PREFIKS + id);
    }
  } catch {
    /* няма какво да се направи */
  }
  window.dispatchEvent(new Event(SABITIE));
}

export function Podskazka({
  id,
  plavashta = false,
  className = "",
}: {
  id: PodskazkaId;
  plavashta?: boolean;
  className?: string;
}) {
  const skrita = useSyncExternalStore(
    abonirai,
    () => prochetiSkrita(id),
    () => true,
  );
  if (skrita) return null;

  const { zaglavie, tochki } = PODSKAZKI[id];

  function zatvori() {
    try {
      window.localStorage.setItem(PREFIKS + id, "1");
    } catch {
      /* пак я скриваме за това отваряне */
    }
    window.dispatchEvent(new Event(SABITIE));
  }

  return (
    <aside
      role="note"
      aria-label={zaglavie}
      className={`${
        plavashta
          ? "fixed inset-x-3 bottom-3 z-[1200] mx-auto max-w-md shadow-[0_18px_40px_-16px_rgba(15,36,56,0.55)] sm:bottom-5"
          : "relative"
      } rounded-2xl border border-brand-200 bg-brand-50 p-4 text-slate-700 ${className}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden
          className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-600 text-sm font-bold text-white"
        >
          ?
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-brand-900">{zaglavie}</p>
          <ul className="mt-1.5 space-y-1 text-[0.92rem] leading-snug">
            {tochki.map((t) => (
              <li key={t} className="flex gap-2">
                <span aria-hidden className="text-accent-600">•</span>
                <span>{t}</span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <button
              type="button"
              onClick={zatvori}
              className="rounded-full bg-brand-600 px-5 py-2 text-sm font-bold text-white transition hover:bg-brand-700"
            >
              Разбрах
            </button>
            <Link
              href="/kak-raboti"
              className="text-sm font-semibold text-brand-700 underline underline-offset-2"
            >
              Как работи сайтът
            </Link>
          </div>
        </div>
        <button
          type="button"
          onClick={zatvori}
          aria-label="Затвори подсказката"
          className="-mr-1 -mt-1 rounded-full px-2 text-xl leading-none text-slate-400 hover:text-slate-700"
        >
          ×
        </button>
      </div>
    </aside>
  );
}

/** Бутон „Покажи подсказките пак“ за страницата „Как работи сайтът“. */
export function PokazhiPodskazkiteButon() {
  const [gotovo, setGotovo] = useState(false);
  if (gotovo) {
    return (
      <p className="text-sm font-semibold text-accent-700">
        Готово. Подсказките ще излязат пак по страниците.
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => {
        pokazhiPodskazkitePak();
        setGotovo(true);
      }}
      className="rounded-full border border-slate-300 px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
    >
      Покажи подсказките пак
    </button>
  );
}
