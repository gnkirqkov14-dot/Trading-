import { godenZaCena, type CeniRed } from "@/lib/ceni-smetki";
import type { ListingDealType, PropertyType } from "@/lib/types/database";

/**
 * „Колко струва моят имот?“ — ориентировъчна цена по обявите в сайта.
 *
 * Явно сгрешените цени се режат с `godenZaCena` от `ceni-smetki.ts`.
 * Тук е само сметката (без база), за да се тества лесно. Данните идват от
 * `getCeniRedove()` в `ceni-kvm.ts` (кеширани, общи със страниците с цени
 * по квартали), а страницата е `app/ocenka-na-imot`.
 *
 * Как смятаме: взимаме цената на кв.м на обявите от същия вид и сделка —
 * първо в квартала и с близка площ (от 0,7 до 1,4 пъти площта), после
 * само в квартала, после в целия град с близка площ и накрая в целия
 * град. Първата група с достатъчно обяви печели. Оценката е медианата
 * на цената на кв.м × площта, а диапазонът е ± грешката, която сметнахме
 * на реалните обяви (31.12.2026, всяка обява оценена без самата нея):
 * при апартаментите медианната грешка е ~13%, а 70% от обявите са в
 * рамките на ±22%. Затова диапазонът е широк и го казваме честно.
 */

/** Същите леки редове, които ползват и страниците с цени по квартали. */
export type OcenkaRed = CeniRed;

/** Видовете, за които има смисъл да даваме оценка. */
export const VIDOVE_ZA_OCENKA = [
  "apartment",
  "house",
  "office",
  "shop",
  "garage",
] as const satisfies readonly PropertyType[];

export type VidZaOcenka = (typeof VIDOVE_ZA_OCENKA)[number];

export function eVidZaOcenka(vid: string | undefined): vid is VidZaOcenka {
  return (VIDOVE_ZA_OCENKA as readonly string[]).includes(vid ?? "");
}

/**
 * Половината ширина на диапазона по вид. Мерено на обявите (вж. горе):
 * апартаменти ±22% за 70% от случаите, къщи/офиси/магазини ±35–45%.
 */
const SHIRINA: Record<VidZaOcenka, number> = {
  apartment: 0.2,
  garage: 0.25,
  house: 0.3,
  office: 0.3,
  shop: 0.35,
};

/** Колко обяви трябват, за да се доверим на една група. */
const MIN_S_PLOSHT = 6;
const MIN_BEZ_PLOSHT = 5;

export type NivoOcenka = "kvartal-plosht" | "kvartal" | "grad-plosht" | "grad";

export type OcenkaVhod = {
  sdelka: ListingDealType;
  vid: VidZaOcenka;
  plosht: number;
  kvartalId: string | null;
};

export type OcenkaRezultat = {
  cena: number;
  ot: number;
  do: number;
  naKvm: number;
  broy: number;
  nivo: NivoOcenka;
};

function mediana(chisla: number[]) {
  const s = [...chisla].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Закръгля към „човешки“ суми: продажба до 500 €, наем до 10 €. */
export function zakragli(suma: number, sdelka: ListingDealType) {
  const stapka = sdelka === "sale" ? (suma >= 20000 ? 500 : 100) : suma >= 200 ? 10 : 5;
  return Math.max(stapka, Math.round(suma / stapka) * stapka);
}

/**
 * Оценката. Връща null, ако в града няма достатъчно подобни обяви —
 * тогава по-добре да не казваме число, отколкото да излъжем.
 */
export function ocenka(
  redove: OcenkaRed[],
  vhod: OcenkaVhod,
): OcenkaRezultat | null {
  const { sdelka, vid, plosht, kvartalId } = vhod;
  if (!(plosht > 0)) return null;

  const grad = redove.filter(
    (r) => r.type === sdelka && r.property_type === vid && godenZaCena(r),
  );
  const kvartal = kvartalId
    ? grad.filter((r) => r.neighborhood_id === kvartalId)
    : [];
  const blizka = (rs: OcenkaRed[]) =>
    rs.filter((r) => {
      const k = (r.area_sqm as number) / plosht;
      return k >= 0.7 && k <= 1.4;
    });

  const grupi: [NivoOcenka, OcenkaRed[], number][] = [
    ["kvartal-plosht", blizka(kvartal), MIN_S_PLOSHT],
    ["kvartal", kvartal, MIN_BEZ_PLOSHT],
    ["grad-plosht", blizka(grad), MIN_S_PLOSHT],
    ["grad", grad, MIN_BEZ_PLOSHT],
  ];
  const nameren = grupi.find(([, rs, min]) => rs.length >= min);
  if (!nameren) return null;
  const [nivo, rs] = nameren;

  const naKvm = mediana(rs.map((r) => (r.price as number) / (r.area_sqm as number)));
  // Без квартал или без близки по площ обяви грешката е по-голяма.
  const shirina = SHIRINA[vid] + (nivo === "kvartal-plosht" ? 0 : 0.05);
  const cena = naKvm * plosht;

  return {
    cena: zakragli(cena, sdelka),
    ot: zakragli(cena * (1 - shirina), sdelka),
    do: zakragli(cena * (1 + shirina), sdelka),
    naKvm,
    broy: rs.length,
    nivo,
  };
}
