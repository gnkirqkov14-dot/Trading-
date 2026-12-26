"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

/**
 * Показва се вместо „0 обяви“, когато обявите не са се заредили заради
 * грешка в базата. Бутонът презарежда данните на страницата, без да
 * губи филтрите в адреса.
 */
export function GreshkaZarezhdane({
  zaglavie = "Обявите не се заредиха",
  tekst = "Временен проблем с връзката. Обявите са си на мястото, опитай отново след секунда.",
  onReset,
}: {
  zaglavie?: string;
  tekst?: string;
  onReset?: () => void;
}) {
  const router = useRouter();
  const [zarezhda, startTransition] = useTransition();

  return (
    <div
      role="alert"
      className="col-span-full rounded-2xl border border-amber-300 bg-amber-50 px-5 py-9 text-center"
    >
      <p className="font-display text-[1.05rem] font-semibold text-slate-900">
        {zaglavie}
      </p>
      <p className="mx-auto mt-1.5 max-w-md text-[0.9rem] leading-relaxed text-slate-600">
        {tekst}
      </p>
      <button
        type="button"
        disabled={zarezhda}
        onClick={() =>
          startTransition(() => {
            onReset?.();
            router.refresh();
          })
        }
        className="mt-4 rounded-xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-700 disabled:opacity-60"
      >
        {zarezhda ? "Зареждам…" : "Опитай пак"}
      </button>
    </div>
  );
}
