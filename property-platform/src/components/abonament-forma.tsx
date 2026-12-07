"use client";

import Link from "next/link";
import { useActionState } from "react";
import { zapochniAbonament } from "@/lib/actions/abonament";
import { ABONAMENT_PARVI_MESEC } from "@/lib/abonament-cena";

/**
 * Отметката за съгласие + „Абонирай се“. Отметката е задължителна и се
 * проверява и на сървъра; там се записва с часа.
 */
export function AbonamentForma({ sled }: { sled: string }) {
  const [sastoyanie, deystvie, chaka] = useActionState(
    zapochniAbonament,
    null,
  );

  return (
    <form action={deystvie} className="flex flex-col gap-4">
      <input type="hidden" name="sled" value={sled} />
      <label className="flex items-start gap-3 text-sm text-slate-700">
        <input
          type="checkbox"
          name="saglasie"
          value="da"
          required
          className="mt-1 h-4 w-4 shrink-0 accent-slate-900"
        />
        <span>
          Съгласявам се с{" "}
          <Link href="/usloviya" target="_blank" className="underline underline-offset-2">
            Условията за ползване
          </Link>{" "}
          и{" "}
          <Link href="/poveritelnost" target="_blank" className="underline underline-offset-2">
            Политиката за поверителност
          </Link>
          .
        </span>
      </label>

      {sastoyanie?.error && (
        <p role="alert" className="text-sm text-red-700">
          {sastoyanie.error}
        </p>
      )}

      <button
        type="submit"
        disabled={chaka}
        className="rounded-lg bg-slate-900 px-5 py-3 font-medium text-white transition hover:bg-slate-700 disabled:opacity-60"
      >
        {chaka ? "Пренасочваме към плащането…" : `Абонирай се – ${ABONAMENT_PARVI_MESEC} първия месец`}
      </button>
      <p className="text-xs text-slate-500">
        Достъпът започва веднага след плащането. Плащането е през Stripe.
        Подновява се автоматично всеки месец. Можеш
        да го спреш по всяко време от „Моят абонамент“ — достъпът остава до
        края на платения месец.
      </p>
    </form>
  );
}
