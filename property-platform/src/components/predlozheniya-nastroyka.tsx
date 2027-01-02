"use client";

import { useState, useTransition } from "react";
import { zadaiPredlozheniya } from "@/lib/actions/predlozheniya";

/**
 * Настройки на профила: „Приемам предложения за цена“. По подразбиране е
 * включено. Преди изключване питаме — предложенията обикновено са в полза
 * на продавача.
 */
export function PredlozheniyaNastroyka({ vklyucheni }: { vklyucheni: boolean }) {
  const [vkl, setVkl] = useState(vklyucheni);
  const [pitam, setPitam] = useState(false);
  const [greshka, setGreshka] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function zapishi(novo: boolean) {
    setGreshka(null);
    startTransition(async () => {
      try {
        await zadaiPredlozheniya(novo);
        setVkl(novo);
        setPitam(false);
      } catch (err) {
        setGreshka(err instanceof Error ? err.message : "Грешка.");
      }
    });
  }

  return (
    <section className="mt-10 rounded-2xl border border-slate-200 p-5">
      <h2 className="font-semibold text-slate-900">Предложения за цена</h2>
      <p className="mt-1 text-sm text-slate-600">
        {vkl
          ? "Купувачите могат да ти предлагат цена по обявите ти с бутона „Предложи цена“."
          : "Изключено: купувачите не виждат бутона „Предложи цена“ в твоите обяви."}
      </p>

      {vkl && !pitam && (
        <button
          type="button"
          onClick={() => setPitam(true)}
          className="mt-3 text-sm text-slate-500 underline hover:text-slate-900"
        >
          Не искам да ми се предлага цена
        </button>
      )}

      {vkl && pitam && (
        <div className="mt-3 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Сигурен ли си?</p>
          <p className="mt-1">
            Предложението за цена е в твоя полза: показва ти кой наистина се
            интересува и колко е готов да даде, а ти решаваш дали да приемеш.
            Ако го изключиш, намаляваш шанса да продадеш имота.
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setPitam(false)}
              className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white hover:bg-slate-700"
            >
              Остави включено
            </button>
            <button
              type="button"
              disabled={pending}
              onClick={() => zapishi(false)}
              className="rounded-lg border border-amber-300 px-4 py-2 font-medium text-amber-900 hover:bg-amber-100 disabled:opacity-50"
            >
              Изключи предложенията
            </button>
          </div>
        </div>
      )}

      {!vkl && (
        <button
          type="button"
          disabled={pending}
          onClick={() => zapishi(true)}
          className="mt-3 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700 disabled:opacity-50"
        >
          Включи предложенията отново
        </button>
      )}
      {greshka && <p className="mt-2 text-sm text-red-600">{greshka}</p>}
    </section>
  );
}
