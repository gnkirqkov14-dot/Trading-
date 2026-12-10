"use client";

import { useSyncExternalStore } from "react";

/**
 * Чеклист с отметки за една тема от „Полезно“. Отметките се пазят само в
 * браузъра (localStorage), нищо не се праща към сървъра.
 */

const SABITIE = "imotpoint-polezno-cheklist";
let rezerva: Record<string, string> = {};

function kluch(slug: string) {
  return `imotpoint-polezno-${slug}`;
}

function procheti(slug: string): string {
  try {
    return window.localStorage.getItem(kluch(slug)) ?? rezerva[slug] ?? "{}";
  } catch {
    return rezerva[slug] ?? "{}";
  }
}

function zapishi(slug: string, danni: Record<number, boolean>) {
  const tekst = JSON.stringify(danni);
  rezerva = { ...rezerva, [slug]: tekst };
  try {
    window.localStorage.setItem(kluch(slug), tekst);
  } catch {
    // Частен прозорец: работим без запомняне.
  }
  window.dispatchEvent(new Event(SABITIE));
}

function abonirai(obnovi: () => void) {
  window.addEventListener(SABITIE, obnovi);
  window.addEventListener("storage", obnovi);
  return () => {
    window.removeEventListener(SABITIE, obnovi);
    window.removeEventListener("storage", obnovi);
  };
}

export function Cheklist({ slug, tochki }: { slug: string; tochki: string[] }) {
  const zapis = useSyncExternalStore(
    abonirai,
    () => procheti(slug),
    () => "{}",
  );
  let otmetnati: Record<number, boolean> = {};
  try {
    otmetnati = JSON.parse(zapis) as Record<number, boolean>;
  } catch {
    otmetnati = {};
  }
  const gotovi = tochki.filter((_, i) => otmetnati[i]).length;

  return (
    <div className="rounded-2xl border border-accent-200 bg-accent-50/60 p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg font-semibold text-slate-900">Чеклист</h2>
        <span className="text-sm font-semibold text-accent-800">
          {gotovi} от {tochki.length}
        </span>
      </div>
      <ul className="mt-3 space-y-2">
        {tochki.map((tochka, i) => (
          <li key={tochka}>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg bg-white px-3 py-2.5 text-slate-700 shadow-sm">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4 accent-accent-600"
                checked={Boolean(otmetnati[i])}
                onChange={(e) =>
                  zapishi(slug, { ...otmetnati, [i]: e.target.checked })
                }
              />
              <span className={otmetnati[i] ? "text-slate-400 line-through" : ""}>
                {tochka}
              </span>
            </label>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-xs text-slate-500">
        Отметките се пазят само на твоето устройство.
      </p>
    </div>
  );
}
