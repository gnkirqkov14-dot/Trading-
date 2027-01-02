import "server-only";
import { unstable_cache } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { ListingCardData } from "@/components/listing-card";
import type { Database } from "@/lib/types/database";
import {
  grupa,
  slugKvartal,
  type CeniGrad,
  type CeniKvartal,
  type CeniRed,
} from "@/lib/ceni-smetki";

export * from "@/lib/ceni-smetki";

/**
 * Цени на кв.м по град и квартал, сметнати от активните обяви в сайта.
 *
 * Ползва се от страниците `/ceni/<град>` и `/ceni/<град>/<квартал>`, а
 * също и от инструмента „Колко струва моят имот?“ — един модул, една
 * сметка, едни и същи числа навсякъде.
 *
 * Базата е Supabase Micro, затова: (1) теглим само леки колони, на
 * страници по 1000 реда; (2) резултатът е в кеша на Next.js за 6 часа
 * (таг `ceni-kvm`), така  че Google и посетителите не удрят базата — на
 * град има най-много една заявка на 6 часа. Без бисквитки (anon ключ),
 * иначе кешът не може да се споделя между посетителите.
 *
 * Всички суми са в EUR.
 */

export const CENI_KESH_SEKUNDI = 6 * 60 * 60;
export const CENI_TAG = "ceni-kvm";

const OTKAS = 1000;

/** Клиент без бисквитки — само за публични данни, за да може да се кешира. */
function anonKlient() {
  return createSupabaseClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}

/** Леки редове на активните обяви в един град (за цени и оценки). */
async function zarediRedove(
  cityName: string,
): Promise<{ cityId: string; name: string; redove: CeniRed[] } | null> {
  const supabase = anonKlient();
  const { data: city } = await supabase
    .from("cities")
    .select("id, name")
    .eq("is_village", false)
    .eq("name", cityName)
    .limit(1)
    .maybeSingle();
  if (!city) return null;

  const redove: CeniRed[] = [];
  for (let from = 0; ; from += OTKAS) {
    const { data, error } = await supabase
      .from("listings")
      .select(
        "type, property_type, price, area_sqm, rooms, neighborhood_id, construction_stage, is_furnished, neighborhoods(id, name)",
      )
      .eq("status", "active")
      .eq("city_id", city.id)
      .order("id")
      .range(from, from + OTKAS - 1);
    // Грешка → хвърляме, за да не влезе празен резултат в кеша за 6 часа.
    if (error) throw new Error(`ceni-kvm: ${error.message}`);
    redove.push(...((data ?? []) as unknown as CeniRed[]));
    if ((data ?? []).length < OTKAS) break;
  }
  return { cityId: city.id, name: city.name, redove };
}

/**
 * Същите леки редове, от кеша (6 часа, таг `ceni-kvm`). Ползват ги и
 * страниците с цени, и оценката „Колко струва моят имот?“ — базата се
 * чете веднъж на град за всички.
 */
export const getCeniRedove = unstable_cache(zarediRedove, ["ceni-kvm-redove-v2"], {
  revalidate: CENI_KESH_SEKUNDI,
  tags: [CENI_TAG],
});

async function smetniGrad(cityName: string): Promise<CeniGrad | null> {
  const dannite = await getCeniRedove(cityName);
  if (!dannite) return null;
  const { redove } = dannite;
  const city = { id: dannite.cityId, name: dannite.name };

  const poKvartal = new Map<string, { name: string; redove: CeniRed[] }>();
  for (const red of redove) {
    if (!red.neighborhoods) continue;
    const e = poKvartal.get(red.neighborhoods.id) ?? {
      name: red.neighborhoods.name,
      redove: [],
    };
    e.redove.push(red);
    poKvartal.set(red.neighborhoods.id, e);
  }

  // Еднакви адреси при еднакви имена — добавяме номер. Номерата се дават
  // по id, за да не се местят адресите, когато се смени броят обяви.
  const zaeti = new Set<string>();
  const kvartali: CeniKvartal[] = [...poKvartal.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([id, { name, redove: r }]) => {
      const osnova = slugKvartal(name) || "kvartal";
      let slug = osnova;
      for (let i = 2; zaeti.has(slug); i += 1) slug = `${osnova}-${i}`;
      zaeti.add(slug);
      return { k: { id, name, slug, ...grupa(r) }, broy: r.length };
    })
    .sort((a, b) => b.broy - a.broy)
    .map(({ k }) => k);

  return {
    cityId: city.id,
    name: city.name,
    ...grupa(redove),
    kvartali,
    smetnato: new Date().toISOString(),
  };
}

/** Цените за един град (с кварталите), от кеша — най-много веднъж на 6 часа от базата. */
export const getCeniGrad = unstable_cache(smetniGrad, ["ceni-kvm-grad-v2"], {
  revalidate: CENI_KESH_SEKUNDI,
  tags: [CENI_TAG],
});

export type ObyavaKarta = ListingCardData;

/**
 * Най-новите обяви за една страница с цени (апартаменти за продажба, по
 * избор в един квартал) — карти за под цените. Кеш 1 час.
 */
export const getObyaviZaCeni = unstable_cache(
  async (cityId: string, neighborhoodId: string | null, limit = 24) => {
    const supabase = anonKlient();
    let q = supabase
      .from("listings")
      .select(
        "id, type, property_type, price, area_sqm, rooms, status, construction_stage, completion_year, title, cities(name), neighborhoods(name), listing_photos(url, position)",
      )
      .eq("status", "active")
      .eq("city_id", cityId)
      .eq("type", "sale")
      .eq("property_type", "apartment");
    if (neighborhoodId) q = q.eq("neighborhood_id", neighborhoodId);
    const { data, error } = await q
      .order("created_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(`ceni-kvm obyavi: ${error.message}`);
    return (data ?? []) as unknown as ObyavaKarta[];
  },
  ["ceni-kvm-obyavi"],
  { revalidate: 60 * 60, tags: [CENI_TAG] },
);
