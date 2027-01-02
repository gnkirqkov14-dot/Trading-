"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  CONSTRUCTION_STAGE_LABELS,
  DEAL_TYPE_LABELS,
  PROPERTY_TYPE_LABELS,
  propertyTypesForDeal,
} from "@/lib/listing-labels";
import {
  SettlementSearch,
  type Settlement,
} from "@/components/settlement-search";
import { pixelEvent } from "@/lib/fpixel";
import type { ListingDealType } from "@/lib/types/database";

type Neighborhood = { id: string; city_id: string; name: string };

const AMENITY_FIELDS = [
  { key: "parking", label: "Паркинг" },
  { key: "elevator", label: "Асансьор" },
  { key: "terrace", label: "Тераса" },
  { key: "furnished", label: "Обзаведен" },
] as const;

export function ListingFilters({
  selectedSettlement,
  neighborhoods,
}: {
  // Само избраното населено място, не всички — след като в базата влязоха
  // всички 5267 села, падащ списък с тях би бил стотици килобайта на всяко
  // зареждане (виж SettlementSearch).
  selectedSettlement: Settlement | null;
  neighborhoods: Neighborhood[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const selectedCity = searchParams.get("city") ?? "";
  const onlyBuilders = searchParams.get("builder") === "1";
  const onlyNew = searchParams.get("newBuild") === "1";
  // В приложението (html[data-app]) подробните филтри са скрити зад бутон
  // „Филтри“, а отгоре стоят големи „Продажба / Наем“ като в imot.bg.
  const [otvoreni, setOtvoreni] = useState(false);
  const izbranType = searchParams.get("type") ?? "";
  const broyFiltri = [
    "propertyType", "neighborhood", "stage", "builder", "newBuild", "priceMin",
    "priceMax", "areaMin", "areaMax", "rooms", "floor",
    ...AMENITY_FIELDS.map((a) => a.key),
  ].filter((k) => searchParams.get(k)).length;

  function updateParams(updates: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(updates)) {
      if (value) {
        params.set(key, value);
      } else {
        params.delete(key);
      }
    }
    // Нов филтър дава нов списък — започва се от първа страница.
    params.delete("page");
    // Meta Pixel: всяка промяна на филтър е ново търсене. Праща се само
    // какво се търси — вид сделка и населено място, нищо лично.
    pixelEvent("Search", {
      ...(params.get("type")
        ? { content_category: DEAL_TYPE_LABELS[params.get("type") as ListingDealType] }
        : {}),
      ...(selectedSettlement ? { search_string: selectedSettlement.name } : {}),
    });
    router.push(`${pathname}?${params.toString()}`);
  }

  const inputClass =
    "rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-slate-900";

  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4">
      <div className="app-samo flex-col gap-3">
        <div className="grid grid-cols-3 gap-1 rounded-2xl bg-[#EEF3F8] p-1">
          {[
            ["", "Всички"],
            ["sale", "Продажба"],
            ["rent", "Наем"],
          ].map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={izbranType === v}
              onClick={() => {
                const selected = searchParams.get("propertyType");
                const clear = selected && !propertyTypesForDeal(v).some((x) => x === selected);
                updateParams(clear ? { type: v, propertyType: "" } : { type: v });
              }}
              className={`rounded-xl py-3 text-[0.95rem] font-bold transition ${
                izbranType === v ? "bg-white text-[#1B5080] shadow-sm" : "text-[#6B7A8C]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex gap-2">
          <SettlementSearch
            className="min-w-0 flex-1"
            selected={selectedSettlement}
            placeholder="Град или село"
            onSelect={(settlement) =>
              updateParams({ city: settlement?.id ?? "", neighborhood: "" })
            }
          />
          <button
            type="button"
            onClick={() => setOtvoreni((o) => !o)}
            aria-expanded={otvoreni}
            className={`shrink-0 rounded-xl border px-4 text-sm font-bold ${
              otvoreni || broyFiltri
                ? "border-[#1B5080] bg-[#1B5080] text-white"
                : "border-slate-300 bg-white text-[#0F2B47]"
            }`}
          >
            Филтри{broyFiltri ? ` · ${broyFiltri}` : ""}
          </button>
        </div>
      </div>

      <div data-filtri-oshte data-otvoreni={otvoreni ? "1" : "0"} className="flex flex-col gap-4">
      <div className="flex flex-wrap gap-3">
        <select
          data-app-skrij
          className={inputClass}
          value={searchParams.get("type") ?? ""}
          onChange={(e) => {
            const type = e.target.value;
            const selected = searchParams.get("propertyType");
            const clear = selected && !propertyTypesForDeal(type).some(value => value === selected);
            updateParams(clear ? { type, propertyType: "" } : { type });
          }}
        >
          <option value="">Наем и продажба</option>
          {Object.entries(DEAL_TYPE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <select
          className={inputClass}
          value={searchParams.get("propertyType") ?? ""}
          onChange={(e) => updateParams({ propertyType: e.target.value })}
        >
          <option value="">Всички типове имот</option>
          {propertyTypesForDeal(searchParams.get("type")).map(value => (
            <option key={value} value={value}>
              {PROPERTY_TYPE_LABELS[value]}
            </option>
          ))}
        </select>

        <div data-app-skrij>
        <SettlementSearch
          className="w-64"
          selected={selectedSettlement}
          placeholder="Всички населени места"
          onSelect={(settlement) =>
            updateParams({ city: settlement?.id ?? "", neighborhood: "" })
          }
        />
        </div>

        <select
          className={inputClass}
          value={searchParams.get("neighborhood") ?? ""}
          onChange={(e) => updateParams({ neighborhood: e.target.value })}
          disabled={!selectedCity || neighborhoods.length === 0}
        >
          <option value="">Всички квартали</option>
          {neighborhoods.map((n) => (
            <option key={n.id} value={n.id}>
              {n.name}
            </option>
          ))}
        </select>

        {/* Купувачът на ново строителство пита първо „готов ли е“, а чак
            после за точния акт. Затова най-отгоре стои „само ново
            строителство“, а отделните етапи са за прецизиране. */}
        <select
          className={inputClass}
          value={searchParams.get("stage") ?? ""}
          onChange={(e) => updateParams({ stage: e.target.value })}
        >
          <option value="">Всички етапи</option>
          {Object.entries(CONSTRUCTION_STAGE_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>

        <button
          type="button"
          onClick={() =>
            updateParams({ builder: onlyBuilders ? "" : "1" })
          }
          aria-pressed={onlyBuilders}
          className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
            onlyBuilders
              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
              : "border-slate-300 bg-white text-slate-600 hover:border-slate-400"
          }`}
        >
          От инвеститор
        </button>

        <button
          type="button"
          onClick={() => updateParams({ newBuild: onlyNew ? "" : "1" })}
          aria-pressed={onlyNew}
          className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
            onlyNew
              ? "border-emerald-600 bg-emerald-50 text-emerald-800"
              : "border-slate-300 bg-white text-slate-600 hover:border-slate-400"
          }`}
        >
          Ново строителство
        </button>

        <select
          className={inputClass}
          value={searchParams.get("sort") ?? "newest"}
          onChange={(e) => updateParams({ sort: e.target.value })}
        >
          <option value="newest">Най-нови</option>
          <option value="price_asc">Цена: ниска към висока</option>
          <option value="price_desc">Цена: висока към ниска</option>
        </select>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500">Цена от</label>
          <input
            type="number"
            min="0"
            className={`${inputClass} w-28`}
            defaultValue={searchParams.get("priceMin") ?? ""}
            onBlur={(e) => updateParams({ priceMin: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500">Цена до</label>
          <input
            type="number"
            min="0"
            className={`${inputClass} w-28`}
            defaultValue={searchParams.get("priceMax") ?? ""}
            onBlur={(e) => updateParams({ priceMax: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500">Кв.м от</label>
          <input
            type="number"
            min="0"
            className={`${inputClass} w-24`}
            defaultValue={searchParams.get("areaMin") ?? ""}
            onBlur={(e) => updateParams({ areaMin: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500">Кв.м до</label>
          <input
            type="number"
            min="0"
            className={`${inputClass} w-24`}
            defaultValue={searchParams.get("areaMax") ?? ""}
            onBlur={(e) => updateParams({ areaMax: e.target.value })}
          />
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500">Стаи</label>
          <select
            className={inputClass}
            value={searchParams.get("rooms") ?? ""}
            onChange={(e) => updateParams({ rooms: e.target.value })}
          >
            <option value="">Всички</option>
            <option value="1">1</option>
            <option value="2">2</option>
            <option value="3">3</option>
            <option value="4+">4+</option>
          </select>
        </div>
        <div className="flex flex-col gap-1">
          <label className="text-xs text-slate-500">Етаж</label>
          <input
            type="number"
            className={`${inputClass} w-20`}
            defaultValue={searchParams.get("floor") ?? ""}
            onBlur={(e) => updateParams({ floor: e.target.value })}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-4">
        {AMENITY_FIELDS.map(({ key, label }) => (
          <label
            key={key}
            className="flex items-center gap-2 text-sm text-slate-700"
          >
            <input
              type="checkbox"
              checked={searchParams.get(key) === "1"}
              onChange={(e) =>
                updateParams({ [key]: e.target.checked ? "1" : "" })
              }
              className="h-4 w-4"
            />
            {label}
          </label>
        ))}
      </div>
      </div>
    </div>
  );
}
