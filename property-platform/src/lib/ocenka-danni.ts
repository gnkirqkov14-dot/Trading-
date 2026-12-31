import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/types/database";
import { godenZaCena } from "@/lib/ceni-smetki";
import { eVidZaOcenka, priznaciOtOpisanie, type OcenkaRed } from "@/lib/ocenka";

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

type SurovRed = Omit<OcenkaRed, "konstrukciya" | "novoObzavezhdane" | "remont"> & {
  description?: string | null;
};

/**
 * Редовете на един град за оценката, с признаците за поправката.
 *
 * Описанието не е публично (anon не го вижда), затова се чете със
 * service role ключа на сървъра и от него се пазят само трите признака —
 * самият текст не влиза в кеша и не стига до браузъра. Без ключа
 * (локално) работим без тях.
 */
async function zarediRedove(cityId: string): Promise<OcenkaRed[]> {
  const admin = createAdminClient();
  const supabase = admin ?? anonKlient();
  if (!supabase) return [];
  const koloni =
    "type, property_type, price, area_sqm, rooms, neighborhood_id, floor, has_elevator, is_furnished, construction_stage" +
    (admin ? ", description" : "");

  const redove: OcenkaRed[] = [];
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
      if (!eVidZaOcenka(r.property_type)) continue;
      const { description, ...ostanalo } = r;
      redove.push({
        ...ostanalo,
        neighborhoods: null,
        ...(admin ? priznaciOtOpisanie(description ?? null) : {}),
      });
    }
    if ((data ?? []).length < OTKAS) break;
  }
  return redove;
}

export const getOcenkaRedove = unstable_cache(zarediRedove, ["ocenka-redove"], {
  revalidate: 6 * 60 * 60,
  tags: ["ceni-kvm"],
});
