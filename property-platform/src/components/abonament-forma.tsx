"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef } from "react";
import { pratenKamRegistraciya } from "@/components/funiya";
import { zapochniAbonament } from "@/lib/actions/abonament";
import {
  ABONAMENT_PARVI_MESEC,
  ABONAMENT_SLED_TOVA,
} from "@/lib/abonament-cena";

/**
 * Отметката за съгласие + „Абонирай се“. Отметката е задължителна и се
 * проверява и на сървъра; там се записва с часа.
 */
export function AbonamentForma({
  sled,
  lognat,
}: {
  sled: string;
  lognat: boolean;
}) {
  const [sastoyanie, deystvie, chaka] = useActionState(
    zapochniAbonament,
    null,
  );
  // Идентификаторът на браузъра за пътя към абонамента (lib/funiya.ts):
  // сървърът го записва при „Плати“ и го праща на Stripe за уебхука.
  const posetitel = useRef<HTMLInputElement>(null);
  useEffect(() => {
    try {
      if (posetitel.current && localStorage.getItem("ip_admin") !== "1")
        posetitel.current.value = localStorage.getItem("ip_posetitel") ?? "";
    } catch {
      /* нищо */
    }
  }, []);

  return (
    <form
      action={deystvie}
      onSubmit={() => {
        // Без профил сървърът праща към вход.
        if (!lognat) pratenKamRegistraciya("forma");
      }}
      className="flex flex-col gap-4"
    >
      <input type="hidden" name="sled" value={sled} />
      <input ref={posetitel} type="hidden" name="posetitel" defaultValue="" />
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
        {chaka ? "Пренасочваме към плащането…" : `Абонирай се – ${ABONAMENT_PARVI_MESEC}`}
      </button>
      <p className="text-xs text-slate-500">
        {ABONAMENT_SLED_TOVA} Плащането е през Stripe.
      </p>
    </form>
  );
}
