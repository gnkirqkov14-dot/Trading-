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
  /**
   * Мястото е приблизително: селото няма свои координати в базата и стои
   * при центъра на общината или на областта (вижда се с пунктир).
   */
  pr?: true;
};

export type KartaKvartal = { n: string; la?: number; ln?: number };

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
  /** Индекс в списъка с квартали, ако има. */
  k?: number;
  /** Точни координати, ако обявата има. */
  la?: number;
  ln?: number;
};

export type KartaDanni = {
  gradove: KartaGrad[];
  kvartali: KartaKvartal[];
  obyavi: KartaObyava[];
  /** Обяви без населено място с координати (не са на картата). */
  bezMyasto: number;
  sabrani: string;
};

const STRANICA = 1000;

/** Центровете на областите (от public/data/bulgaria-provinces.geojson). */
const CENTAR_NA_OBLAST: Record<string, [number, number]> = {
  "Благоевград": [41.7226, 23.4366], "Бургас": [42.5004, 27.3025], "Варна": [43.1856, 27.58],
  "Велико Търново": [43.1925, 25.6228], "Видин": [43.8034, 22.6985], "Враца": [43.4294, 23.8107],
  "Габрово": [42.9322, 25.2336], "Добрич": [43.6493, 27.9271], "Кърджали": [41.5275, 25.5292],
  "Кюстендил": [42.2617, 22.8753], "Ловеч": [43.0235, 24.5481], "Монтана": [43.515, 23.2131],
  "Пазарджик": [42.1521, 24.1452], "Перник": [42.6248, 22.8467], "Плевен": [43.5007, 24.6593],
  "Пловдив": [42.2901, 24.8064], "Разград": [43.6574, 26.5658], "Русе": [43.6733, 25.954],
  "Силистра": [43.9479, 27.0195], "Сливен": [42.643, 26.2052], "Смолян": [41.6511, 24.6675],
  "София (област)": [42.7082, 23.6007], "София-град": [42.6726, 23.377], "Стара Загора": [42.4294, 25.5222],
  "Търговище": [43.2463, 26.3504], "Хасково": [41.8919, 25.8298], "Шумен": [43.2942, 26.9833],
  "Ямбол": [42.2554, 26.6033],
};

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
  neighborhood_id: string | null;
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
      .select("id, title, type, property_type, price, area_sqm, lat, lng, city_id, neighborhood_id, source_url")
      .eq("status", "active")
      .order("id")
      .range(ot, ot + STRANICA - 1);
    if (error) throw new Error(`karta: ${error.message}`);
    redove.push(...((data ?? []) as RedObyava[]));
    if (!data || data.length < STRANICA) break;
  }

  // Само градовете, в които има обяви: няколкостотин реда вместо 5000.
  // Плюс всички с координати (около 30), за центровете на общините.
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
  const { data: sKoordinati } = await supabase
    .from("cities")
    .select("id, name, region, municipality, lat, lng, is_village")
    .not("lat", "is", null);
  const centrove = new Map<string, { la: number; ln: number }>();
  for (const c of (sKoordinati ?? []) as RedGrad[]) {
    if (c.lat == null || c.lng == null || !c.municipality) continue;
    const k = `${c.region}|${c.municipality}`;
    // Общинският център (едноименният град) печели пред другите.
    if (!centrove.has(k) || c.name === c.municipality) centrove.set(k, { la: c.lat, ln: c.lng });
  }

  const gradove: KartaGrad[] = [];
  const indeks = new Map<string, number>();
  for (const g of gradRedove) {
    let la = g.lat, ln = g.lng, pr = false;
    if (la == null || ln == null) {
      const c = centrove.get(`${g.region}|${g.municipality}`);
      const o = CENTAR_NA_OBLAST[g.region];
      const baza = c ?? (o ? { la: o[0], ln: o[1] } : null);
      if (!baza) continue;
      // Леко разместване по името, за да не легнат селата едно върху друго.
      const h = [...g.name].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7);
      const r = c ? 0.03 : 0.12;
      la = baza.la + (((h % 1000) / 1000) - 0.5) * r;
      ln = baza.ln + ((((h >>> 10) % 1000) / 1000) - 0.5) * r * 1.4;
      pr = true;
    }
    indeks.set(g.id, gradove.length);
    const zapis: KartaGrad = {
      n: g.name,
      o: g.region,
      m: g.municipality ?? g.name,
      la: Math.round(la * 1e5) / 1e5,
      ln: Math.round(ln * 1e5) / 1e5,
      v: g.is_village,
    };
    if (pr) zapis.pr = true;
    gradove.push(zapis);
  }

  // Кварталите: за големите градове списъкът се дели по тях.
  const nbIdta = [...new Set(redove.map((r) => r.neighborhood_id).filter((x): x is string => !!x))];
  const kvartali: KartaKvartal[] = [];
  const kvIndeks = new Map<string, number>();
  for (let i = 0; i < nbIdta.length; i += 200) {
    const { data, error } = await supabase
      .from("neighborhoods")
      .select("id, name, lat, lng")
      .in("id", nbIdta.slice(i, i + 200));
    if (error) throw new Error(`karta: ${error.message}`);
    for (const k of (data ?? []) as { id: string; name: string; lat: number | null; lng: number | null }[]) {
      kvIndeks.set(k.id, kvartali.length);
      kvartali.push(k.lat != null && k.lng != null ? { n: k.name, la: k.lat, ln: k.lng } : { n: k.name });
    }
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
    const k = r.neighborhood_id ? kvIndeks.get(r.neighborhood_id) : undefined;
    if (k !== undefined) o.k = k;
    if (r.lat != null && r.lng != null) {
      o.la = Math.round(r.lat * 1e6) / 1e6;
      o.ln = Math.round(r.lng * 1e6) / 1e6;
    }
    obyavi.push(o);
  }

  return { gradove, kvartali, obyavi, bezMyasto, sabrani: new Date().toISOString() };
}

const keshirani = unstable_cache(
  async () => {
    const admin = createAdminClient();
    if (!admin) throw new Error("karta: няма service ключ");
    return sabeti(admin);
  },
  ["admin-karta-v2"],
  { revalidate: 600 },
);

/** Вика се само след requireAdmin(). */
export async function danniZaKartata(): Promise<KartaDanni> {
  if (createAdminClient()) return keshirani();
  // Без service ключ (локално): със сесията на админа, без кеш.
  return sabeti((await createClient()) as unknown as Klient);
}

/**
 * Същите данни за публичната карта (/karta), без белега „от собственик“:
 * филтърът по него е само за админа.
 */
export async function danniZaPublichnataKarta(): Promise<KartaDanni> {
  const d = await danniZaKartata();
  return { ...d, obyavi: d.obyavi.map((o) => ({ ...o, s: false })) };
}

/**
 * Колко търсят имот по квартали и градове (от „Търся имот“), за слоя
 * „Търсят“ на картата. Само броеве и места, без хора.
 */
export async function tarsyatZaKartata(): Promise<
  { c: string; g: string; k: string | null; kn: string | null; la: number; ln: number; b: number }[]
> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("tarseniya_po_kvartali", { p_city: null });
  return (data ?? [])
    .filter((r) => r.lat != null && r.lng != null)
    .map((r) => ({ c: r.city_id, g: r.grad, k: r.kvartal_id, kn: r.kvartal, la: r.lat!, ln: r.lng!, b: Number(r.broy) }));
}
