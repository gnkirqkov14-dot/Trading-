"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { otgovoriNaPredlozhenie } from "@/lib/actions/predlozheniya";

/** „Приемам“ / „Отказвам“ за собственика (и админа). */
export function PredlozhenieButoni({ id }: { id: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [greshka, setGreshka] = useState<string | null>(null);

  function napravi(d: "prieto" | "otkazano") {
    setGreshka(null);
    startTransition(async () => {
      try {
        await otgovoriNaPredlozhenie(id, d);
        router.refresh();
      } catch (err) {
        setGreshka(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        disabled={pending}
        onClick={() => napravi("prieto")}
        className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
      >
        Приемам
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => napravi("otkazano")}
        className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
      >
        Отказвам
      </button>
      {greshka && <p className="w-full text-sm text-red-600">{greshka}</p>}
    </div>
  );
}
