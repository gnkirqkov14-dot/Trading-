import type { TarseneKarta } from "@/lib/tarseniya";

/**
 * Примерни търсения само за preview (VERCEL_ENV=preview и ?primer=1), за да
 * се види как изглежда страницата, докато още няма истински търсения.
 * Не са в базата и не се показват на живия сайт.
 */
const PLOVDIV = "00000000-0000-4000-8000-000000000001";
const SOFIA = "00000000-0000-4000-8000-000000000002";
const VARNA = "00000000-0000-4000-8000-000000000003";
const KV = (n: number) => `00000000-0000-4000-9000-${String(n).padStart(12, "0")}`;

const den = (d: number) => new Date(Date.now() - d * 86400000).toISOString();

export const PRIMERNI_TARSENIYA: TarseneKarta[] = [
  {
    id: "00000000-0000-4000-a000-000000000001", vid_sdelka: "sale", vid_imot: "apartment",
    city_id: PLOVDIV, grad: "Пловдив", oblast: "Пловдив", e_selo: false,
    kvartali: [{ id: KV(1), name: "Кършияка" }, { id: KV(2), name: "Център" }],
    budzhet_do: 145000, plosht_ot: 85, stai_ot: 3,
    iziskvaniya: "Тристаен, тухла, до 4 етаж. Без нужда от голям ремонт. Семейство с 2 деца.",
    created_at: den(1), moe: false,
  },
  {
    id: "00000000-0000-4000-a000-000000000002", vid_sdelka: "sale", vid_imot: "apartment",
    city_id: PLOVDIV, grad: "Пловдив", oblast: "Пловдив", e_selo: false,
    kvartali: [{ id: KV(1), name: "Кършияка" }],
    budzhet_do: null, plosht_ot: 60, stai_ot: 2,
    iziskvaniya: "Двустаен или малък тристаен близо до Гребната. Плащам веднага, без кредит.",
    created_at: den(2), moe: false,
  },
  {
    id: "00000000-0000-4000-a000-000000000003", vid_sdelka: "rent", vid_imot: "apartment",
    city_id: PLOVDIV, grad: "Пловдив", oblast: "Пловдив", e_selo: false,
    kvartali: [{ id: KV(3), name: "Тракия" }],
    budzhet_do: 550, plosht_ot: null, stai_ot: 2,
    iziskvaniya: "Обзаведен, за дълъг срок. Без домашни любимци.",
    created_at: den(3), moe: false,
  },
  {
    id: "00000000-0000-4000-a000-000000000004", vid_sdelka: "sale", vid_imot: "house",
    city_id: PLOVDIV, grad: "Пловдив", oblast: "Пловдив", e_selo: false,
    kvartali: [],
    budzhet_do: 220000, plosht_ot: 120, stai_ot: 4,
    iziskvaniya: "Къща с двор поне 400 м², до 20 мин от центъра.",
    created_at: den(5), moe: false,
  },
  {
    id: "00000000-0000-4000-a000-000000000005", vid_sdelka: "sale", vid_imot: "apartment",
    city_id: SOFIA, grad: "София", oblast: "София (столица)", e_selo: false,
    kvartali: [{ id: KV(4), name: "Лозенец" }],
    budzhet_do: 260000, plosht_ot: 90, stai_ot: 3,
    iziskvaniya: "Тристаен с гараж или паркомясто.",
    created_at: den(1), moe: false,
  },
  {
    id: "00000000-0000-4000-a000-000000000006", vid_sdelka: "rent", vid_imot: "apartment",
    city_id: VARNA, grad: "Варна", oblast: "Варна", e_selo: false,
    kvartali: [{ id: KV(5), name: "Бриз" }],
    budzhet_do: 700, plosht_ot: null, stai_ot: 1,
    iziskvaniya: "Близо до морето, от февруари.",
    created_at: den(4), moe: false,
  },
];

/** Броевете по квартали за примерите (като tarseniya_po_kvartali). */
export function primerniBroevi() {
  const m = new Map<string, { city_id: string; grad: string; kvartal_id: string | null; kvartal: string | null; lat: number | null; lng: number | null; broy: number }>();
  for (const t of PRIMERNI_TARSENIYA) {
    const kv = t.kvartali.length ? t.kvartali : [null];
    for (const k of kv) {
      const key = `${t.city_id}|${k?.id ?? ""}`;
      const r = m.get(key) ?? { city_id: t.city_id, grad: t.grad, kvartal_id: k?.id ?? null, kvartal: k?.name ?? null, lat: null, lng: null, broy: 0 };
      r.broy++;
      m.set(key, r);
    }
  }
  return [...m.values()].sort((a, b) => b.broy - a.broy);
}

export const primerRazreshen = () => process.env.VERCEL_ENV === "preview" || process.env.NODE_ENV === "development";
