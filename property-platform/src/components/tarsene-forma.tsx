"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { SettlementSearch, type Settlement } from "@/components/settlement-search";
import { zapaziTarsene } from "@/lib/actions/tarseniya";
import { PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";
import { VIDOVE_ZA_TARSENE, type Kvartal } from "@/lib/tarseniya";
import type { ListingDealType, PropertyType } from "@/lib/types/database";

export type TarseneNachalno = {
  id: string;
  vidSdelka: ListingDealType;
  vidImot: PropertyType;
  grad: Settlement;
  kvartali: string[];
  budzhet: number | null;
  plosht: number | null;
  stai: number | null;
  iziskvaniya: string;
};

const POLE =
  "rounded-lg border border-slate-300 px-3 py-2 outline-none focus:border-slate-900";

export function TarseneForma({ nachalno }: { nachalno?: TarseneNachalno }) {
  const router = useRouter();
  const [vidSdelka, setVidSdelka] = useState<ListingDealType>(nachalno?.vidSdelka ?? "sale");
  const [vidImot, setVidImot] = useState<PropertyType>(nachalno?.vidImot ?? "apartment");
  const [grad, setGrad] = useState<Settlement | null>(nachalno?.grad ?? null);
  const [vsichki, setVsichki] = useState<Kvartal[]>([]);
  const [izbrani, setIzbrani] = useState<string[]>(nachalno?.kvartali ?? []);
  const [bezBudzhet, setBezBudzhet] = useState(nachalno ? !nachalno.budzhet : false);
  const [budzhet, setBudzhet] = useState(nachalno?.budzhet ? String(nachalno.budzhet) : "");
  const [plosht, setPlosht] = useState(nachalno?.plosht ? String(nachalno.plosht) : "");
  const [stai, setStai] = useState(nachalno?.stai ? String(nachalno.stai) : "");
  const [iziskvaniya, setIziskvaniya] = useState(nachalno?.iziskvaniya ?? "");
  const [grashka, setGrashka] = useState<string | null>(null);
  const [prashta, setPrashta] = useState(false);

  useEffect(() => {
    if (!grad) return;
    let otmeneno = false;
    createClient()
      .from("neighborhoods")
      .select("id, name")
      .eq("city_id", grad.id)
      .order("name")
      .then(({ data }) => {
        if (!otmeneno) setVsichki((data ?? []) as Kvartal[]);
      });
    return () => {
      otmeneno = true;
    };
  }, [grad]);

  function smeniGrad(g: Settlement | null) {
    setGrad(g);
    setIzbrani([]);
    setVsichki([]);
  }

  function prevkluchi(id: string) {
    setIzbrani((s) =>
      s.includes(id) ? s.filter((x) => x !== id) : s.length >= 10 ? s : [...s, id],
    );
  }

  async function izprati(e: React.FormEvent) {
    e.preventDefault();
    setGrashka(null);
    if (!grad) {
      setGrashka("Избери град или село.");
      return;
    }
    if (!bezBudzhet && !budzhet.trim()) {
      setGrashka("Напиши бюджет или отметни „Нямам точен бюджет“.");
      return;
    }
    setPrashta(true);
    try {
      const id = await zapaziTarsene({
        id: nachalno?.id ?? null,
        vidSdelka,
        vidImot,
        cityId: grad.id,
        kvartali: izbrani,
        budzhet: bezBudzhet ? null : budzhet,
        plosht,
        stai,
        iziskvaniya,
      });
      router.push(`/tarsya-imot/${id}`);
      router.refresh();
    } catch (err) {
      setGrashka(err instanceof Error ? err.message : "Грешка.");
      setPrashta(false);
    }
  }

  const sRooms = vidImot === "apartment" || vidImot === "house";

  return (
    <form onSubmit={izprati} className="flex flex-col gap-6">
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold text-slate-900">Какво търсиш?</legend>
        <div className="flex gap-2">
          {(["sale", "rent"] as const).map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => setVidSdelka(v)}
              className={`rounded-full border px-4 py-2 text-sm font-semibold ${
                vidSdelka === v
                  ? "border-slate-900 bg-slate-900 text-white"
                  : "border-slate-300 text-slate-700 hover:bg-slate-50"
              }`}
            >
              {v === "sale" ? "Да купя" : "Да наема"}
            </button>
          ))}
        </div>
        <select
          value={vidImot}
          onChange={(e) => setVidImot(e.target.value as PropertyType)}
          className={`${POLE} mt-2 max-w-xs`}
        >
          {VIDOVE_ZA_TARSENE.map((v) => (
            <option key={v} value={v}>
              {PROPERTY_TYPE_LABELS[v]}
            </option>
          ))}
        </select>
      </fieldset>

      <div className="flex flex-col gap-2">
        <span className="font-semibold text-slate-900">Къде?</span>
        <SettlementSearch selected={grad} onSelect={smeniGrad} />
        {grad && vsichki.length > 0 && (
          <div className="mt-2">
            <p className="text-sm text-slate-600">
              Квартали (по желание, до 10). Ако не избереш, значи целия{" "}
              {grad.is_village ? "селото" : "град"}.
            </p>
            <div className="mt-2 flex max-h-64 flex-wrap gap-2 overflow-auto rounded-lg border border-slate-200 p-3">
              {vsichki.map((k) => {
                const izbran = izbrani.includes(k.id);
                return (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => prevkluchi(k.id)}
                    className={`rounded-full border px-3 py-1 text-sm ${
                      izbran
                        ? "border-accent-600 bg-accent-50 font-semibold text-accent-800"
                        : "border-slate-200 text-slate-700 hover:border-slate-400"
                    }`}
                  >
                    {izbran ? "✓ " : ""}
                    {k.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <span className="font-semibold text-slate-900">
          Бюджет {vidSdelka === "rent" ? "(на месец)" : ""}
        </span>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-slate-500">до</span>
            <input
              inputMode="numeric"
              value={budzhet}
              disabled={bezBudzhet}
              onChange={(e) => setBudzhet(e.target.value)}
              placeholder={vidSdelka === "rent" ? "напр. 600" : "напр. 120000"}
              className={`${POLE} w-40 disabled:bg-slate-100`}
            />
            <span className="text-slate-500">€</span>
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={bezBudzhet}
              onChange={(e) => setBezBudzhet(e.target.checked)}
            />
            Нямам точен бюджет, гледам изискванията
          </label>
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        <label className="flex flex-col gap-1">
          <span className="text-sm font-semibold text-slate-900">Площ от (м²)</span>
          <input inputMode="numeric" value={plosht} onChange={(e) => setPlosht(e.target.value)} className={`${POLE} w-32`} />
        </label>
        {sRooms && (
          <label className="flex flex-col gap-1">
            <span className="text-sm font-semibold text-slate-900">Стаи от</span>
            <input inputMode="numeric" value={stai} onChange={(e) => setStai(e.target.value)} className={`${POLE} w-24`} />
          </label>
        )}
      </div>

      <label className="flex flex-col gap-2">
        <span className="font-semibold text-slate-900">Изисквания</span>
        <textarea
          value={iziskvaniya}
          onChange={(e) => setIziskvaniya(e.target.value)}
          rows={5}
          maxLength={1500}
          placeholder="Напр. тухла, не последен етаж, с асансьор, близо до училище, може и за ремонт…"
          className={POLE}
        />
        <span className="text-xs text-slate-400">
          Не пиши телефон тук. Собствениците ти пишат през сайта, а телефонът
          ти се показва само на регистрирани.
        </span>
      </label>

      {grashka && <p className="text-sm text-red-600">{grashka}</p>}

      <button
        type="submit"
        disabled={prashta}
        className="self-start rounded-full bg-slate-900 px-6 py-3 font-bold text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {prashta ? "Запазване…" : nachalno ? "Запази промените" : "Публикувай търсенето"}
      </button>
    </form>
  );
}
