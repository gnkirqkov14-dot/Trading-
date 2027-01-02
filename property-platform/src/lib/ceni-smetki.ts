import type { ListingDealType, PropertyType } from "@/lib/types/database";

/**
 * Чистите сметки за цените на кв.м (без база и без кеш), за да се
 * тестват отделно. Данните и кешът са в `ceni-kvm.ts`.
 */

/** Под толкова обяви не показваме средна цена — числото е случайно. */
export const MIN_OBYAVI_ZA_CENA = 3;
/** Под толкова обяви страницата на квартала е noindex и не е в sitemap-а. */
export const MIN_OBYAVI_ZA_INDEKS = 5;

export type Statistika = {
  broy: number;
  /** Средна €/кв.м без най-евтините и най-скъпите 10% (при 10+ обяви). */
  sredna: number;
  mediana: number;
  min: number;
  max: number;
  /** Средна цена на имот (не на кв.м). */
  srednaCena: number;
  srednaPlosht: number;
};

/** Ключ „сделка:вид“, напр. `sale:apartment`. */
export type VidKlyuch = `${ListingDealType}:${PropertyType}`;

export type StaiKlyuch = "1" | "2" | "3" | "4+";

/** Етап на сградата: в строеж (до акт 15), готова с акт 16, стара или непосочено. */
export type EtapKlyuch = "stroezh" | "akt16" | "drugo";
/** Обзавеждане: да, не, или всички заедно (вкл. непосочено). */
export type ObzavKlyuch = "vsichki" | "ne" | "da";

export type CeniGrupa = {
  /** По сделка и вид имот. */
  po_vid: Partial<Record<VidKlyuch, Statistika>>;
  /** Само апартаменти за продажба, по брой стаи. */
  po_stai: Partial<Record<StaiKlyuch, Statistika>>;
  /** Само апартаменти за продажба, по етап на сградата и обзавеждане. */
  po_etap?: Partial<Record<EtapKlyuch, Partial<Record<ObzavKlyuch, Statistika>>>>;
};

export type CeniKvartal = CeniGrupa & {
  id: string;
  name: string;
  slug: string;
};

export type CeniGrad = CeniGrupa & {
  cityId: string;
  name: string;
  kvartali: CeniKvartal[];
  /** Кога е сметнато (ISO). */
  smetnato: string;
};

export type CeniRed = {
  type: ListingDealType;
  property_type: PropertyType;
  price: number | null;
  area_sqm: number;
  rooms: number | null;
  neighborhood_id: string | null;
  neighborhoods: { id: string; name: string } | null;
  construction_stage?: string | null;
  is_furnished?: boolean | null;
};

export function etap(stage: string | null | undefined): EtapKlyuch {
  if (stage === "act16") return "akt16";
  if (stage === "planned" || stage === "building" || stage === "act14" || stage === "act15") {
    return "stroezh";
  }
  return "drugo";
}

const LATINICA: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", е: "e", ж: "zh", з: "z",
  и: "i", й: "y", к: "k", л: "l", м: "m", н: "n", о: "o", п: "p",
  р: "r", с: "s", т: "t", у: "u", ф: "f", х: "h", ц: "ts", ч: "ch",
  ш: "sh", щ: "sht", ъ: "a", ь: "y", ю: "yu", я: "ya",
};

/** „Кючук Париж“ → `kyuchuk-parizh` (обтекаемата система за транслитерация). */
export function slugKvartal(name: string) {
  return name
    .toLowerCase()
    .split("")
    .map((ch) => LATINICA[ch] ?? ch)
    .join("")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Апартамент за продажба с годна цена и площ — основата на цените. */
export function godenZaCena(red: CeniRed): red is CeniRed & { price: number } {
  if (!red.price || red.price <= 0 || !red.area_sqm || red.area_sqm < 10) {
    return false;
  }
  const naKvm = red.price / red.area_sqm;
  // Грешно въведени цени (напр. наем вместо продажна цена) кривят
  // средното. Границите са широки — режат само явните грешки.
  return red.type === "sale" ? naKvm >= 150 && naKvm <= 20000 : naKvm >= 0.5 && naKvm <= 200;
}

function stai(rooms: number | null): StaiKlyuch | null {
  if (!rooms || rooms < 1) return null;
  if (rooms >= 4) return "4+";
  return String(rooms) as StaiKlyuch;
}

function zakragli(value: number, naKvm: boolean, malko: boolean) {
  if (!naKvm) return Math.round(value);
  return malko ? Math.round(value * 10) / 10 : Math.round(value);
}

export function statistika(redove: (CeniRed & { price: number })[]): Statistika | null {
  if (!redove.length) return null;
  const naKvm = redove.map((red) => red.price / red.area_sqm).sort((a, b) => a - b);
  const n = naKvm.length;
  const otrez = n >= 10 ? Math.floor(n * 0.1) : 0;
  const sredata = naKvm.slice(otrez, n - otrez);
  const sredna = sredata.reduce((sum, v) => sum + v, 0) / sredata.length;
  const mediana =
    n % 2 ? naKvm[(n - 1) / 2] : (naKvm[n / 2 - 1] + naKvm[n / 2]) / 2;
  const malko = sredna < 100; // наемите: 9,5 €/кв.м
  return {
    broy: n,
    sredna: zakragli(sredna, true, malko),
    mediana: zakragli(mediana, true, malko),
    min: zakragli(naKvm[0], true, malko),
    max: zakragli(naKvm[n - 1], true, malko),
    srednaCena: Math.round(redove.reduce((s, r) => s + r.price, 0) / n),
    srednaPlosht: Math.round(redove.reduce((s, r) => s + r.area_sqm, 0) / n),
  };
}

export function grupa(redove: CeniRed[]): CeniGrupa {
  const godni = redove.filter(godenZaCena);
  const poVid = new Map<VidKlyuch, (CeniRed & { price: number })[]>();
  const poStai = new Map<StaiKlyuch, (CeniRed & { price: number })[]>();
  const poEtap = new Map<string, (CeniRed & { price: number })[]>();
  const dobavi = (k: string, red: CeniRed & { price: number }) =>
    poEtap.set(k, [...(poEtap.get(k) ?? []), red]);
  for (const red of godni) {
    const klyuch = `${red.type}:${red.property_type}` as VidKlyuch;
    poVid.set(klyuch, [...(poVid.get(klyuch) ?? []), red]);
    if (red.type === "sale" && red.property_type === "apartment") {
      const s = stai(red.rooms);
      if (s) poStai.set(s, [...(poStai.get(s) ?? []), red]);
      const e = etap(red.construction_stage);
      dobavi(`${e}:vsichki`, red);
      if (red.is_furnished === true) dobavi(`${e}:da`, red);
      if (red.is_furnished === false) dobavi(`${e}:ne`, red);
    }
  }
  const po_vid: CeniGrupa["po_vid"] = {};
  for (const [k, v] of poVid) po_vid[k] = statistika(v) ?? undefined;
  const po_stai: CeniGrupa["po_stai"] = {};
  for (const [k, v] of poStai) po_stai[k] = statistika(v) ?? undefined;
  const po_etap: NonNullable<CeniGrupa["po_etap"]> = {};
  for (const [k, v] of poEtap) {
    const [e, o] = k.split(":") as [EtapKlyuch, ObzavKlyuch];
    const st = statistika(v);
    if (st) po_etap[e] = { ...(po_etap[e] ?? {}), [o]: st };
  }
  return { po_vid, po_stai, po_etap };
}

