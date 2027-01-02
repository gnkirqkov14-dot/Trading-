import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/types/database";
import type { ListingCardData } from "@/components/listing-card";
import { godenZaCena } from "@/lib/ceni-smetki";
import { eVidZaOcenka, priznaciOtOpisanie, type OcenkaRed } from "@/lib/ocenka";
import { sumaOtOpisanie } from "@/lib/ocenka-dobavki";

/**
 * Списъкът с градове и квартали за формата „Колко струва моят имот?“.
 *
 * Базата е Supabase Micro, затова: един лек списък (без снимки и текстове)
 * на части по 1000, кеширан за 6 часа със същия таг като цените по
 * квартали ("ceni-kvm"). Редовете за оценката (`getOcenkaRedove`) са на
 * един град и също са кеширани 6 часа.
 *
 * Клиентът е без бисквитки (само публичния ключ): данните са едни и същи
 * за всички и така могат да се кешират.
 */

export type KvartalZaOcenka = { id: string; ime: string; broy: number };
export type GradZaOcenka = {
  id: string;
  ime: string;
  broy: number;
  kvartali: KvartalZaOcenka[];
};

/** Под толкова годни обяви в града не предлагаме града изобщо. */
const MIN_OBYAVI_GRAD = 8;
const OTKAS = 1000;

type Red = OcenkaRed & {
  city_id: string;
  cities: { name: string; is_village: boolean } | null;
};

function anonKlient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function zaredi(): Promise<GradZaOcenka[]> {
  const supabase = anonKlient();
  if (!supabase) return [];

  const redove: Red[] = [];
  for (let ot = 0; ; ot += OTKAS) {
    const { data, error } = await supabase
      .from("listings")
      .select(
        "type, property_type, price, area_sqm, rooms, city_id, neighborhood_id, cities(name, is_village), neighborhoods(id, name)",
      )
      .eq("status", "active")
      .order("id")
      .range(ot, ot + OTKAS - 1);
    // При грешка хвърляме, за да не се кешира празен списък за 6 часа.
    if (error) throw new Error(error.message);
    redove.push(...((data ?? []) as unknown as Red[]));
    if ((data ?? []).length < OTKAS) break;
  }

  const gradove = new Map<
    string,
    { ime: string; broy: number; kvartali: Map<string, KvartalZaOcenka> }
  >();
  for (const r of redove) {
    if (!r.cities || r.cities.is_village) continue;
    if (!eVidZaOcenka(r.property_type) || !godenZaCena(r)) continue;
    let g = gradove.get(r.city_id);
    if (!g) {
      g = { ime: r.cities.name, broy: 0, kvartali: new Map() };
      gradove.set(r.city_id, g);
    }
    g.broy++;
    if (r.neighborhood_id && r.neighborhoods) {
      const k = g.kvartali.get(r.neighborhood_id) ?? {
        id: r.neighborhood_id,
        ime: r.neighborhoods.name,
        broy: 0,
      };
      k.broy++;
      g.kvartali.set(r.neighborhood_id, k);
    }
  }

  return [...gradove.entries()]
    .filter(([, g]) => g.broy >= MIN_OBYAVI_GRAD)
    .map(([id, g]) => ({
      id,
      ime: g.ime,
      broy: g.broy,
      kvartali: [...g.kvartali.values()].sort((a, b) =>
        a.ime.localeCompare(b.ime, "bg"),
      ),
    }))
    .sort((a, b) => b.broy - a.broy);
}

export const getGradoveZaOcenka = unstable_cache(zaredi, ["ocenka-gradove"], {
  revalidate: 6 * 60 * 60,
  tags: ["ceni-kvm"],
});

type SurovRed = Omit<OcenkaRed, "konstrukciya" | "novoObzavezhdane" | "remont" | "posleden"> & {
  description?: string | null;
  lat?: number | null;
  lng?: number | null;
};

/** Средните координати на обявите в квартала (за съседните квартали). */
export type CentarNaKvartal = { lat: number; lng: number };

export type OcenkaDanni = {
  redove: OcenkaRed[];
  /** По id на квартал; само за квартали с поне 2 обяви с координати. */
  centrove: Record<string, CentarNaKvartal>;
  /**
   * Справочни цени за гараж/паркомясто в града (медиани, null = под 5).
   * Продажба: сумите от описанията на апартаментите; наем: обявите за
   * гаражи и паркоместа под наем.
   */
  dobavki: Record<"sale" | "rent", { garazh: number | null; parkomyasto: number | null }>;
};

/** Под толкова суми не вярваме на медианата. */
const MIN_SUMI = 5;

function mediana(a: number[]): number | null {
  if (a.length < MIN_SUMI) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/**
 * Редовете на един град за оценката, с признаците за поправката.
 *
 * Описанието не е публично (anon не го вижда), затова се чете със
 * service role ключа на сървъра и от него се пазят само трите признака —
 * самият текст не влиза в кеша и не стига до браузъра. Без ключа
 * (локално) работим без тях.
 */
async function zarediRedove(cityId: string): Promise<OcenkaDanni> {
  const admin = createAdminClient();
  const supabase = admin ?? anonKlient();
  const prazno = { garazh: null, parkomyasto: null };
  if (!supabase) return { redove: [], centrove: {}, dobavki: { sale: prazno, rent: prazno } };
  const koloni =
    "id, type, property_type, price, area_sqm, rooms, neighborhood_id, floor, has_elevator, is_furnished, construction_stage" +
    (admin ? ", description, lat, lng" : "");

  const redove: OcenkaRed[] = [];
  const suma = new Map<string, { lat: number; lng: number; n: number }>();
  const sumi = { garazh: [] as number[], parkomyasto: [] as number[] };
  const naem = { garazh: [] as number[], parkomyasto: [] as number[] };
  for (let ot = 0; ; ot += OTKAS) {
    const { data, error } = await supabase
      .from("listings")
      .select(koloni)
      .eq("status", "active")
      .eq("city_id", cityId)
      .order("id")
      .range(ot, ot + OTKAS - 1);
    if (error) throw new Error(error.message);
    for (const r of (data ?? []) as unknown as SurovRed[]) {
      const { description, lat, lng, ...ostanalo } = r;
      // Координатите се събират за всички видове, но се пази само
      // средното на квартала — точното място на обявата не влиза в кеша.
      if (r.neighborhood_id && lat != null && lng != null) {
        const c = suma.get(r.neighborhood_id) ?? { lat: 0, lng: 0, n: 0 };
        c.lat += lat;
        c.lng += lng;
        c.n++;
        suma.set(r.neighborhood_id, c);
      }
      const cena = r.price ?? 0;
      if (r.type === "rent" && cena > 0 && cena <= 1000) {
        if (r.property_type === "garage") naem.garazh.push(cena);
        if (r.property_type === "parking_space") naem.parkomyasto.push(cena);
      }
      if (admin && r.type === "sale" && r.property_type === "apartment") {
        // Пазим само сумата, не текста.
        const d = sumaOtOpisanie(description ?? null);
        if (d.garazh != null) sumi.garazh.push(d.garazh);
        if (d.parkomyasto != null) sumi.parkomyasto.push(d.parkomyasto);
      }
      if (!eVidZaOcenka(r.property_type)) continue;
      redove.push({
        ...ostanalo,
        neighborhoods: null,
        ...(admin ? priznaciOtOpisanie(description ?? null, r.floor) : {}),
      });
    }
    if ((data ?? []).length < OTKAS) break;
  }
  const centrove: Record<string, CentarNaKvartal> = {};
  for (const [id, c] of suma) {
    if (c.n >= 2) centrove[id] = { lat: c.lat / c.n, lng: c.lng / c.n };
  }
  return {
    redove,
    centrove,
    dobavki: {
      sale: { garazh: mediana(sumi.garazh), parkomyasto: mediana(sumi.parkomyasto) },
      rent: { garazh: mediana(naem.garazh), parkomyasto: mediana(naem.parkomyasto) },
    },
  };
}

export const getOcenkaRedove = unstable_cache(zarediRedove, ["ocenka-redove-v3"], {
  revalidate: 6 * 60 * 60,
  tags: ["ceni-kvm"],
});

const KARTICHKA =
  "id, type, property_type, price, area_sqm, rooms, status, construction_stage, completion_year, title, cities(name), neighborhoods(name), listing_photos(url, position)";

/**
 * Картичките на най-подобните обяви под резултата. Само публичните
 * полета (същите като в списъка с обяви), кеширани 6 часа по набора id.
 */
async function zarediKartichki(ids: string[]): Promise<ListingCardData[]> {
  const supabase = anonKlient();
  if (!supabase || ids.length === 0) return [];
  const { data, error } = await supabase
    .from("listings")
    .select(KARTICHKA)
    .in("id", ids)
    .eq("status", "active");
  if (error) throw new Error(error.message);
  const poId = new Map(
    ((data ?? []) as unknown as ListingCardData[]).map((l) => [l.id, l]),
  );
  return ids.map((id) => poId.get(id)).filter(Boolean) as ListingCardData[];
}

export const getKartichki = unstable_cache(zarediKartichki, ["ocenka-kartichki"], {
  revalidate: 6 * 60 * 60,
  tags: ["ceni-kvm"],
});
