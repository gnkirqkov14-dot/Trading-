import type { ListingDealType, PropertyType } from "@/lib/types/database";

/**
 * Търсене на обяви от чата на помощника („намери ми двустаен в Кършияка“).
 *
 * AI моделът не пипа базата. Той само слага в отговора си ред
 * `[[ТЪРСИ|град=Пловдив;квартал=Кършияка;вид=апартамент;стаи=2;сделка=продажба;до=120000]]`.
 * Сървърът го маха от текста, превръща го във филтър (тук) и сам търси в
 * обявите (app/api/pomoshtnik/route.ts). Същите филтри като на /listings.
 *
 * Също `[[КАРТИНКА|publikuvai]]`: картинка на екрана „къде да натиснеш“
 * (components/pomoshtnik-ekrani.tsx). Само от позволените.
 */

export type Tarsene = {
  grad?: string;
  kvartal?: string;
  vid?: PropertyType;
  /** 1–4; 4 значи „4 и повече“. */
  stai?: number;
  sdelka?: ListingDealType;
  cenaDo?: number;
  cenaOt?: number;
};

const VIDOVE: [RegExp, PropertyType][] = [
  [/^(апартамент|жилище|стаен|едностаен|двустаен|тристаен|четиристаен|многостаен|мезонет|студио|гарсониера)/, "apartment"],
  [/^(къща|вила|етаж от къща)/, "house"],
  [/^(парцел|земя|място|нива|терен|поле)/, "plot"],
  [/^офис/, "office"],
  [/^(магазин|търговски)/, "shop"],
  [/^гараж/, "garage"],
  [/^(паркомясто|паркинг)/, "parking_space"],
  [/^склад/, "warehouse"],
  [/^стая/, "room"],
];

function chislo(v: string | undefined): number | undefined {
  if (!v) return undefined;
  const n = Number(v.replace(/[\s€.,]|евро|eur/gi, ""));
  return Number.isFinite(n) && n > 0 && n < 100_000_000 ? Math.round(n) : undefined;
}

function tekst(v: string | undefined): string | undefined {
  const t = v?.replace(/[<>[\]{}|]/g, "").trim().slice(0, 40);
  return t ? t : undefined;
}

/** Разчита съдържанието след `ТЪРСИ|`. Празно търсене = null. */
export function razcheti(sadarzhanie: string): Tarsene | null {
  const t: Tarsene = {};
  for (const chast of sadarzhanie.split(";")) {
    const i = chast.indexOf("=");
    if (i < 1) continue;
    const kluch = chast.slice(0, i).trim().toLowerCase();
    const st = chast.slice(i + 1).trim();
    if (!st) continue;
    const malko = st.toLowerCase();
    if (kluch === "град") t.grad = tekst(st);
    else if (kluch === "квартал") t.kvartal = tekst(st);
    else if (kluch === "вид") t.vid = VIDOVE.find(([re]) => re.test(malko))?.[1];
    else if (kluch === "стаи") {
      const n = chislo(st.replace("+", ""));
      if (n) t.stai = Math.min(n, 4);
    } else if (kluch === "сделка") {
      if (/^(наем|под наем|rent)/.test(malko)) t.sdelka = "rent";
      else if (/^(продажба|купува|купя|sale)/.test(malko)) t.sdelka = "sale";
    } else if (kluch === "до") t.cenaDo = chislo(st);
    else if (kluch === "от") t.cenaOt = chislo(st);
  }
  if (t.stai && !t.vid) t.vid = "apartment";
  return Object.keys(t).length ? t : null;
}

export const KARTINKI = ["publikuvai", "vhod", "cena", "opisanie", "snimki", "predlozhi-cena", "filtri"] as const;
export type Kartinka = (typeof KARTINKI)[number];

/** Вади от AI отговора търсенето и картинката; връща чистия текст. */
export function izvadiTarseneIKartinka(otgovor: string): {
  tekst: string;
  tarsene: Tarsene | null;
  kartinka: Kartinka | null;
} {
  let tarsene: Tarsene | null = null;
  let kartinka: Kartinka | null = null;
  const tekstBez = otgovor
    .replace(/\[\[\s*ТЪРСИ\s*\|([^\]\n]{0,300})\]\]/g, (_, s: string) => {
      tarsene ??= razcheti(s);
      return "";
    })
    .replace(/\[\[\s*КАРТИНКА\s*\|\s*([a-z-]{2,30})\s*\]\]/g, (_, id: string) => {
      if (!kartinka && (KARTINKI as readonly string[]).includes(id)) kartinka = id as Kartinka;
      return "";
    })
    .replace(/[ \t]+\n/g, "\n")
    .trim();
  return { tekst: tekstBez, tarsene, kartinka };
}

/** За сравняване на имена на квартали: малки букви, без тирета и интервали. */
export function normalizirai(s: string): string {
  return s
    .toLowerCase()
    .replace(/^(кв\.?|ж\.?\s?к\.?|квартал)\s*/u, "")
    .replace(/[^a-zа-я0-9]/gu, "");
}

function razstoyanie(a: string, b: string): number {
  const d = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let predishno = d[0];
    d[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const t = d[j];
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, predishno + (a[i - 1] === b[j - 1] ? 0 : 1));
      predishno = t;
    }
  }
  return d[b.length];
}

/**
 * Най-близкото име от списъка (кварталите на града). Хората пишат
 * и казват имената неточно („крашака“ за Кършияка), затова търпим малко
 * грешки. Няма достатъчно близко = null.
 */
export function naiBlizko<T extends { name: string }>(ime: string, spisak: T[]): T | null {
  const n = normalizirai(ime);
  if (n.length < 2) return null;
  let nai: T | null = null;
  let naiT = Infinity;
  for (const e of spisak) {
    const m = normalizirai(e.name);
    if (!m) continue;
    let t: number;
    if (m === n) t = 0;
    else if (m.startsWith(n) || n.startsWith(m)) t = 0.5 + Math.abs(m.length - n.length) / 10;
    else t = razstoyanie(n, m);
    if (t < naiT) {
      naiT = t;
      nai = e;
    }
  }
  const dopustimo = Math.max(1, Math.floor(n.length / 3));
  return naiT <= dopustimo ? nai : null;
}

/** Адресът на /listings със същите филтри („Виж всички“). */
export function adresNaFiltara(f: {
  cityId?: string;
  neighborhoodId?: string;
  vid?: PropertyType;
  stai?: number;
  sdelka?: ListingDealType;
  cenaDo?: number;
  cenaOt?: number;
}): string {
  const p = new URLSearchParams();
  if (f.sdelka) p.set("type", f.sdelka);
  if (f.vid) p.set("propertyType", f.vid);
  if (f.cityId) p.set("city", f.cityId);
  if (f.neighborhoodId) p.set("neighborhood", f.neighborhoodId);
  if (f.stai) p.set("rooms", f.stai >= 4 ? "4+" : String(f.stai));
  if (f.cenaOt) p.set("priceMin", String(f.cenaOt));
  if (f.cenaDo) p.set("priceMax", String(f.cenaDo));
  const q = p.toString();
  return q ? `/listings?${q}` : "/listings";
}
