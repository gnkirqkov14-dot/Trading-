import type { ListingDealType, PropertyType } from "@/lib/types/database";
import { PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";

/**
 * Обяви „Търся имот“: купувач/наемател казва какво търси, собственик
 * вижда търсенето и му предлага имота си през сайта.
 *
 * Ключалката (телефон + писане до купувача) е в базата:
 * tarsene_otklyuchen() -> ima_aktiven_abonament(). Днес значи „влязъл е“,
 * т.е. безплатно за всеки регистриран. Когато абонаментът се върне, само
 * ima_aktiven_abonament() се сменя и тук нищо не трябва да се пипа.
 */

export type Kvartal = { id: string; name: string };

export type TarseneKarta = {
  id: string;
  vid_sdelka: ListingDealType;
  vid_imot: PropertyType;
  city_id: string;
  grad: string;
  oblast: string;
  e_selo: boolean;
  kvartali: Kvartal[];
  budzhet_do: number | null;
  plosht_ot: number | null;
  stai_ot: number | null;
  iziskvaniya: string;
  created_at: string;
  moe: boolean;
};

export type TarseneDetaili = TarseneKarta & {
  kvartali_ids: string[];
  status: "aktivno" | "zatvoreno" | "skrito";
  izticha_na: string;
  otklyuchen: boolean;
  kupuvach_id: string | null;
  telefon: string | null;
  ime: string | null;
};

// Множествено число за заглавие: „Търси апартамент“, „Търси къща“.
const VID_VINITELEN: Partial<Record<PropertyType, string>> = {
  apartment: "апартамент",
  house: "къща",
  plot: "парцел",
  office: "офис",
  shop: "магазин",
  garage: "гараж",
  parking_space: "паркомясто",
  warehouse: "склад",
  industrial: "промишлено помещение",
  room: "стая",
  auto_service: "автосервиз",
  commercial_complex: "търговски комплекс",
  salon: "салон",
};

export function vidImotMalki(vid: PropertyType) {
  return VID_VINITELEN[vid] ?? PROPERTY_TYPE_LABELS[vid].toLowerCase();
}

export function zaglavieNaTarsene(t: Pick<TarseneKarta, "vid_sdelka" | "vid_imot">) {
  const deystvie = t.vid_sdelka === "rent" ? "Търси под наем" : "Търси да купи";
  return `${deystvie} ${vidImotMalki(t.vid_imot)}`;
}

export function mestoNaTarsene(
  t: Pick<TarseneKarta, "grad" | "e_selo" | "kvartali">,
) {
  const grad = `${t.e_selo ? "с." : "гр."} ${t.grad}`;
  if (t.kvartali.length === 0) return `${grad}, всички квартали`;
  return `${grad}, ${t.kvartali.map((k) => k.name).join(", ")}`;
}

const EVRO = new Intl.NumberFormat("bg-BG", { maximumFractionDigits: 0 });

export function budzhetTekst(t: Pick<TarseneKarta, "budzhet_do" | "vid_sdelka">) {
  if (!t.budzhet_do) return "Без точен бюджет";
  const suma = `${EVRO.format(t.budzhet_do)} €`;
  return t.vid_sdelka === "rent" ? `до ${suma} на месец` : `до ${suma}`;
}

export function faktiNaTarsene(t: Pick<TarseneKarta, "plosht_ot" | "stai_ot">) {
  const f: string[] = [];
  if (t.plosht_ot) f.push(`от ${EVRO.format(t.plosht_ot)} м²`);
  if (t.stai_ot) f.push(t.stai_ot === 1 ? "от 1 стая" : `от ${t.stai_ot} стаи`);
  return f;
}

export function predi(data: string) {
  const dni = Math.floor((Date.now() - new Date(data).getTime()) / 86_400_000);
  if (dni <= 0) return "днес";
  if (dni === 1) return "вчера";
  return `преди ${dni} дни`;
}

/** „търсят 5“ / „търси 1“ */
export function tarsyatBroy(broy: number) {
  return broy === 1 ? "търси 1 човек" : `търсят ${broy}`;
}

// Видовете, които купувач/наемател избира. Същите като в обявите.
export const VIDOVE_ZA_TARSENE: PropertyType[] = [
  "apartment",
  "house",
  "plot",
  "office",
  "shop",
  "garage",
  "parking_space",
  "room",
  "warehouse",
  "industrial",
];
