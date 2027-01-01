"use client";

import { VIDOVE_S_DOBAVKI } from "@/lib/ocenka-dobavki";
import { useState } from "react";
import type { GradZaOcenka } from "@/lib/ocenka-danni";
import { PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";
import {
  VAPROSI,
  VIDOVE_ZA_OCENKA,
  type Vapros,
  type VidZaOcenka,
} from "@/lib/ocenka";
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
    /** Отговорите на допълнителните въпроси, както са в адреса. */
    priznaci: Partial<Record<Vapros, string>>;
    /** Веранда/тераса (кв.м), паркомясто, гараж. */
    dobavki: { terasa: string; parkomyasto: boolean; garazh: boolean };
  };
}) {
  const [sdelka, setSdelka] = useState<ListingDealType>(nachalo.sdelka);
  const [vid, setVid] = useState<VidZaOcenka>(nachalo.vid);
  const vaprosi = VAPROSI[vid];
  const [grad, setGrad] = useState(nachalo.grad);
  const [kvartal, setKvartal] = useState(nachalo.kvartal);
  const kvartali = gradove.find((g) => g.id === grad)?.kvartali ?? [];

  const pole =
    "mt-1 block w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-900 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20";
  const etiket = "block text-sm font-medium text-slate-700";

  return (
    <form
      data-tur="ocenka-forma"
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
        <select
          name="vid"
          value={vid}
          onChange={(e) => setVid(e.target.value as VidZaOcenka)}
          className={pole}
        >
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

      {vaprosi.length > 0 && (
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:col-span-2 sm:grid-cols-2">
          <p className="text-sm text-slate-500 sm:col-span-2">
            За по-точна цена (по избор). Ако не знаеш, остави „Не знам“.
          </p>
          {vaprosi.map((v) => (
            <label key={v} className={etiket}>
              {VAPROS_TEKST[v].etiket}
              <select
                name={v}
                defaultValue={nachalo.priznaci[v] ?? ""}
                className={pole}
              >
                <option value="">Не знам</option>
                {VAPROS_TEKST[v].opcii.map(([stoynost, tekst]) => (
                  <option key={stoynost} value={stoynost}>
                    {tekst}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}

      {VIDOVE_S_DOBAVKI.includes(vid) && (
        <div className="grid gap-4 border-t border-slate-100 pt-4 sm:col-span-2 sm:grid-cols-3">
          <p className="text-sm text-slate-500 sm:col-span-3">
            Добавки с отделна цена (по избор). Ще ги видиш отделно и в
            крайната цена. Площта горе е без верандата.
          </p>
          <label className={etiket}>
            Веранда или голяма тераса (кв.м)
            <input
              name="terasa"
              type="number"
              inputMode="numeric"
              min={1}
              max={500}
              defaultValue={nachalo.dobavki.terasa}
              placeholder="няма"
              className={pole}
            />
          </label>
          <label className="flex items-center gap-3 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-800 sm:mt-6">
            <input
              name="parkomyasto"
              type="checkbox"
              value="da"
              defaultChecked={nachalo.dobavki.parkomyasto}
              className="h-5 w-5 accent-brand-600"
            />
            Паркомясто
          </label>
          <label className="flex items-center gap-3 rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-base text-slate-800 sm:mt-6">
            <input
              name="garazh"
              type="checkbox"
              value="da"
              defaultChecked={nachalo.dobavki.garazh}
              className="h-5 w-5 accent-brand-600"
            />
            Гараж
          </label>
        </div>
      )}

      <button
        type="submit"
        className="rounded-xl bg-brand-600 px-5 py-3 text-base font-semibold text-white shadow-sm hover:bg-brand-700 sm:col-span-2"
      >
        Покажи цената
      </button>
    </form>
  );
}

const VAPROS_TEKST: Record<
  Vapros,
  { etiket: string; opcii: readonly (readonly [string, string])[] }
> = {
  etazh: {
    etiket: "Етаж",
    opcii: [
      ["parter", "Партер"],
      ["parvi", "Първи"],
      ["sreden", "От 2-ри до 7-ми"],
      ["visok", "8-ми и нагоре"],
    ],
  },
  posleden: {
    etiket: "Последен етаж",
    opcii: [
      ["da", "Да"],
      ["ne", "Не"],
    ],
  },
  asansyor: {
    etiket: "Асансьор",
    opcii: [
      ["da", "Има"],
      ["ne", "Няма"],
    ],
  },
  obzavezhdane: {
    etiket: "Обзавеждане",
    opcii: [
      ["ne", "Необзаведен"],
      ["staro", "Старо обзавеждане"],
      ["novo", "Ново обзавеждане"],
    ],
  },
  etap: {
    etiket: "Сграда",
    opcii: [
      ["stroezh", "В строеж"],
      ["akt14", "Акт 14 (груб строеж)"],
      ["akt16", "Акт 16 (нова, завършена)"],
      ["stara", "По-стара сграда"],
    ],
  },
  konstrukciya: {
    etiket: "Строителство",
    opcii: [
      ["tuhla", "Тухла"],
      ["panel", "Панел"],
      ["epk", "ЕПК"],
    ],
  },
  remont: {
    etiket: "След ремонт",
    opcii: [
      ["da", "Да"],
      ["ne", "Не"],
    ],
  },
};
