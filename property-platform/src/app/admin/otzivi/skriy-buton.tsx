"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { adminSkriyOtziv } from "@/lib/actions/otzivi";

export function SkriyOtzivButon({ id, skrit }: { id: string; skrit: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [greshka, setGreshka] = useState<string | null>(null);
  return (
    <div className="shrink-0">
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            try {
              await adminSkriyOtziv(id, !skrit);
              router.refresh();
            } catch (e) {
              setGreshka(e instanceof Error ? e.message : "Грешка");
            }
          })
        }
        className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {skrit ? "Покажи" : "Скрий"}
      </button>
      {greshka && <p className="text-xs text-red-600">{greshka}</p>}
    </div>
  );
}
