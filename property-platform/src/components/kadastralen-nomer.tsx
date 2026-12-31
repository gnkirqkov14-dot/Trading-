"use client";

import { useRef, useState } from "react";
import { centarIGranici, parcelPoId } from "@/components/admin-karta/geo";

export type Tochka = { lat: number; lng: number };

// 56784.523.3175 (парцел), .1 (сграда), .17 (апартамент): точката е в парцела.
const ID_RE = /^\d{5}\.\d{1,4}\.\d{1,4}(\.\d{1,4}){0,2}$/;

/**
 * Незадължително поле за идентификатора от кадастъра. Като собственикът го
 * въведе, браузърът намира парцела в кадастъра (АГКК INSPIRE) и обявата
 * получава точна точка на картата — в средата на парцела.
 */
export function KadastralenNomer({
  onTochka,
  inputClass,
  labelClass,
}: {
  onTochka: (t: Tochka | null) => void;
  inputClass: string;
  labelClass: string;
}) {
  const [nomer, setNomer] = useState("");
  const [sastoyanie, setSastoyanie] = useState<"" | "tarsya" | "nameren" | "nyama" | "greshen">("");

  const zayavka = useRef(0);
  const taimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function promyana(v: string) {
    setNomer(v);
    const id = v.trim().replace(/\s+/g, "");
    const moya = ++zayavka.current;
    if (taimer.current) clearTimeout(taimer.current);
    onTochka(null);
    if (!id) return setSastoyanie("");
    if (!ID_RE.test(id)) return setSastoyanie("greshen");
    setSastoyanie("tarsya");
    const parcel = id.split(".").slice(0, 3).join(".");
    taimer.current = setTimeout(async () => {
      let g: ReturnType<typeof centarIGranici> = null;
      try {
        const fc = await parcelPoId(parcel);
        g = centarIGranici(fc.features[0]?.geometry ?? null);
      } catch {
        g = null;
      }
      if (moya !== zayavka.current) return;
      if (!g) return setSastoyanie("nyama");
      setSastoyanie("nameren");
      onTochka({ lat: Math.round(g.centar.lat * 1e6) / 1e6, lng: Math.round(g.centar.lng * 1e6) / 1e6 });
    }, 600);
  }

  return (
    <div className="flex flex-col gap-1 sm:col-span-2">
      <label className={labelClass}>
        Идентификатор от кадастъра <span className="font-normal text-slate-400">(по желание)</span>
      </label>
      <input
        type="text"
        inputMode="decimal"
        value={nomer}
        onChange={(e) => promyana(e.target.value)}
        placeholder="Напр. 56784.523.3175.1.8"
        className={inputClass}
      />
      <p className="rounded-lg bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
        С идентификатора имотът излиза с точна точка на картата, заедно с парцела от кадастъра. Така купувачите
        виждат, че обявата е за истински имот, и имат повече доверие в нея. Номерът е в нотариалния акт или
        в скицата.
      </p>
      {sastoyanie === "tarsya" && <p className="text-xs text-slate-500">Търся имота в кадастъра…</p>}
      {sastoyanie === "nameren" && (
        <p className="text-xs font-semibold text-emerald-700">✓ Имотът е намерен. Обявата ще е с точна точка на картата.</p>
      )}
      {sastoyanie === "greshen" && (
        <p className="text-xs text-amber-700">Номерът изглежда така: 56784.523.3175 или 56784.523.3175.1.8</p>
      )}
      {sastoyanie === "nyama" && (
        <p className="text-xs text-amber-700">
          Не намерих този имот в кадастъра. Провери номера. Обявата ще се публикува и без него.
        </p>
      )}
    </div>
  );
}
