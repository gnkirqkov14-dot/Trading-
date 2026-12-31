"use client";

import { useState } from "react";
import type { GradZaOcenka } from "@/lib/ocenka-danni";
import { PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";
import { VIDOVE_ZA_OCENKA, type VidZaOcenka } from "@/lib/ocenka";
import type { ListingDealType } from "@/lib/types/database";

/**
 * Формата на „Колко струва моят имот?“. Обикновена GET форма към същата
 * страница: резултатът се смята на сървъра и адресът може да се сподели.
 * Тук JavaScript-ът само сменя списъка с квартали при смяна на града.
 */
export function OcenkaForma({
  gradove,
  nachalo,
}: {
  gradove: GradZaOcenka[];
  nachalo: {
    sdelka: ListingDealType;
    vid: VidZaOcenka;
    grad: string;
    kvartal: string;
    plosht: string;
  };
}) {
  const [sdelka, setSdelka] = useState<ListingDealType>(nachalo.sdelka);
  const [grad, setGrad] = useState(nachalo.grad);
  const [kvartal, setKvartal] = useState(nachalo.kvartal);
  const kvartali = gradove.find((g) => g.id === grad)?.kvartali ?? [];

  const pole =
    "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20";
  const etiket = "block text-sm font-medium text-slate-700";

  return (
    <form
      method="get"
      action="/ocenka-na-imot#rezultat"
      className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 sm:p-6"
    >
      <fieldset className="sm:col-span-2">
        <legend className={etiket}>Какво искаш да разбереш?</legend>
        <div className="mt-1 grid grid-cols-2 gap-2">
          {(
            [
              ["sale", "Цена за продажба"],
              ["rent", "Месечен наем"],
            ] as const
          ).map(([stoynost, tekst]) => (
            <label
              key={stoynost}
              className={`cursor-pointer rounded-lg border px-3 py-2.5 text-center text-base font-medium ${
                sdelka === stoynost
                  ? "border-brand-600 bg-brand-50 text-brand-800"
                  : "border-slate-300 text-slate-700 hover:border-slate-400"
              }`}
            >
              <input
                type="radio"
                name="sdelka"
                value={stoynost}
                checked={sdelka === stoynost}
                onChange={() => setSdelka(stoynost)}
                className="sr-only"
              />
              {tekst}
            </label>
          ))}
        </div>
      </fieldset>

      <label className={etiket}>
        Вид имот
        <select name="vid" defaultValue={nachalo.vid} className={pole}>
          {VIDOVE_ZA_OCENKA.map((v) => (
            <option key={v} value={v}>
              {PROPERTY_TYPE_LABELS[v]}
            </option>
          ))}
        </select>
      </label>

      <label className={etiket}>
        Площ (кв.м)
        <input
          name="plosht"
          type="number"
          inputMode="numeric"
          min={5}
          max={5000}
          required
          defaultValue={nachalo.plosht}
          placeholder="напр. 75"
          className={pole}
        />
      </label>

      <label className={etiket}>
        Град
        <select
          name="grad"
          required
          value={grad}
          onChange={(e) => {
            setGrad(e.target.value);
            setKvartal("");
          }}
          className={pole}
        >
          <option value="" disabled>
            Избери град
          </option>
          {gradove.map((g) => (
            <option key={g.id} value={g.id}>
              {g.ime}
            </option>
          ))}
        </select>
      </label>

      <label className={etiket}>
        Квартал
        <select
          name="kvartal"
          value={kvartal}
          onChange={(e) => setKvartal(e.target.value)}
          disabled={kvartali.length === 0}
          className={`${pole} disabled:bg-slate-50 disabled:text-slate-400`}
        >
          <option value="">
            {kvartali.length === 0 ? "Целият град" : "Не знам / целият град"}
          </option>
          {kvartali.map((k) => (
            <option key={k.id} value={k.id}>
              {k.ime}
            </option>
          ))}
        </select>
      </label>

      <button
        type="submit"
        className="rounded-xl bg-brand-600 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-brand-700 sm:col-span-2"
      >
        Покажи цената
      </button>
    </form>
  );
}
