import "server-only";

import { unstable_cache } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Данните за админската карта на имотите (/admin/karta).
 *
 * Базата е Micro, затова: една заявка на страници по 1000 реда, само
 * колоните, които картата ползва (без снимки и описания), и кеш за 10
 * минути. Броенето по области и общини става в браузъра, за да работят
 * филтрите без нови заявки.
 *
 * Повечето обяви нямат свои координати (внесените от imot.bg), затова
 * стоят на мястото на населеното си място. Само обявите със свои
 * координати се показват като точка на точното място.
 */

export type KartaGrad = {
  /** Име на населеното място. */
  n: string;
  /** Област. */
  o: string;
  /** Община (може да липсва при стари записи). */
  m: string;
  la: number;
  ln: number;
  /** Село. */
  v: boolean;
};

export type KartaObyava = {
  id: string;
  /** Заглавие, съкратено. */
  t: string;
  /** Продажба или наем. */
  d: "sale" | "rent";
  /** Вид имот. */
  p: string;
  /** Цена в евро. */
  c: number | null;
  /** Квадратура. */
  a: number | null;
  /** Пусната от собственик в сайта (не внесена от imot.bg). */
  s: boolean;
  /** Индекс в списъка с населени места. */
  g: number;
  /** Точни координати, ако обявата има. */
  la?: number;
  ln?: number;
};

export type KartaDanni = {
  gradove: KartaGrad[];
  obyavi: KartaObyava[];
  /** Обяви без населено място с координати (не са на картата). */
  bezMyasto: number;
  sabrani: string;
};

const STRANICA = 1000;

type Klient = NonNullable<ReturnType<typeof createAdminClient>>;

type RedObyava = {
  id: string;
  title: string;
  type: "sale" | "rent";
  property_type: string;
  price: number | null;
  area_sqm: number | null;
  lat: number | null;
  lng: number | null;
  city_id: string | null;
  source_url: string | null;
};

type RedGrad = {
  id: string;
  name: string;
  region: string;
  municipality: string | null;
  lat: number | null;
  lng: number | null;
  is_village: boolean;
};

async function sabeti(supabase: Klient): Promise<KartaDanni> {
  const redove: RedObyava[] = [];
  for (let ot = 0; ; ot += STRANICA) {
    const { data, error } = await supabase
      .from("listings")
      .select("id, title, type, property_type, price, area_sqm, lat, lng, city_id, source_url")
      .eq("status", "active")
      .order("id")
      .range(ot, ot + STRANICA - 1);
    if (error) throw new Error(`karta: ${error.message}`);
    redove.push(...((data ?? []) as RedObyava[]));
    if (!data || data.length < STRANICA) break;
  }

  // Само градовете, в които има обяви: стотина реда вместо 5000.
  const idta = [...new Set(redove.map((r) => r.city_id).filter((x): x is string => !!x))];
  const gradRedove: RedGrad[] = [];
  for (let i = 0; i < idta.length; i += 200) {
    const { data, error } = await supabase
      .from("cities")
      .select("id, name, region, municipality, lat, lng, is_village")
      .in("id", idta.slice(i, i + 200));
    if (error) throw new Error(`karta: ${error.message}`);
    gradRedove.push(...((data ?? []) as RedGrad[]));
  }

  const gradove: KartaGrad[] = [];
  const indeks = new Map<string, number>();
  for (const g of gradRedove) {
    if (g.lat == null || g.lng == null) continue;
    indeks.set(g.id, gradove.length);
    gradove.push({
      n: g.name,
      o: g.region,
      m: g.municipality ?? g.name,
      la: g.lat,
      ln: g.lng,
      v: g.is_village,
    });
  }

  const obyavi: KartaObyava[] = [];
  let bezMyasto = 0;
  for (const r of redove) {
    const g = r.city_id ? indeks.get(r.city_id) : undefined;
    if (g === undefined) {
      bezMyasto++;
      continue;
    }
    const o: KartaObyava = {
      id: r.id,
      t: r.title.length > 70 ? r.title.slice(0, 68) + "…" : r.title,
      d: r.type,
      p: r.property_type,
      c: r.price == null ? null : Number(r.price),
      a: r.area_sqm == null ? null : Number(r.area_sqm),
      s: r.source_url == null,
      g,
    };
    if (r.lat != null && r.lng != null) {
      o.la = Math.round(r.lat * 1e6) / 1e6;
      o.ln = Math.round(r.lng * 1e6) / 1e6;
    }
    obyavi.push(o);
  }

  return { gradove, obyavi, bezMyasto, sabrani: new Date().toISOString() };
}

const keshirani = unstable_cache(
  async () => {
    const admin = createAdminClient();
    if (!admin) throw new Error("karta: няма service ключ");
    return sabeti(admin);
  },
  ["admin-karta-v1"],
  { revalidate: 600 },
);

/** Вика се само след requireAdmin(). */
export async function danniZaKartata(): Promise<KartaDanni> {
  if (createAdminClient()) return keshirani();
  // Без service ключ (локално): със сесията на админа, без кеш.
  return sabeti((await createClient()) as unknown as Klient);
}
