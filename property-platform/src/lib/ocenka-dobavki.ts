import type { ListingDealType } from "@/lib/types/database";
import type { VidZaOcenka } from "@/lib/ocenka";

/**
 * Добавките към „Колко струва моят имот?“: веранда/голяма тераса,
 * паркомясто и гараж — всяко на отделна цена, плюс обща крайна цена.
 *
 * Тук е само сметката. Справочните цени идват от `ocenka-danni.ts`:
 * - продажба: суми, които собствениците пишат в описанията на
 *   апартаментите („гараж 25 000 €“, „паркомясто срещу 12 000 €“),
 *   медиана по град, ако са поне 5;
 * - наем: обявите за гаражи и паркоместа под наем в града.
 * Без достатъчно данни ползваме правило спрямо цената на кв.м в района.
 */

/** Терасата се смята с част от цената на кв.м (обичайната практика). */
export const DYAL_TERASA: Record<ListingDealType, number> = {
  sale: 0.35,
  rent: 0.25,
};

/**
 * Резервно правило, когато няма достатъчно суми от обявите: колко
 * „квадратни метра от имота“ струва гаражът / паркомястото.
 * Продажба: калибрирано на Пловдив (гараж ~26 000 €, паркомясто
 * ~13 000 € при ~1 700 €/кв.м). Наем: гараж ~150 €/месец при ~8 €/кв.м.
 */
const KVM_PRAVILO: Record<ListingDealType, { garazh: number; parkomyasto: number }> = {
  sale: { garazh: 15, parkomyasto: 8 },
  rent: { garazh: 19, parkomyasto: 13 },
};

/** Какво има имотът отгоре. Празно = няма / не е казано. */
export type Dobavki = {
  /** Веранда или голяма тераса, кв.м. */
  terasaKvm?: number;
  parkomyasto?: boolean;
  garazh?: boolean;
};

export type Iztochnik = "obyavi" | "pravilo";

/** Справочни цени за града/района и откъде е всяка. */
export type SpravochniCeni = {
  garazh: { cena: number; ot: Iztochnik };
  parkomyasto: { cena: number; ot: Iztochnik };
};

export type RedDobavka = {
  tekst: string;
  cena: number;
  /** Кратко обяснение как е сметнато. */
  kak: string;
};

export type KrainaCena = {
  redove: RedDobavka[];
  /** Сумата на добавките. */
  dobavki: number;
  cena: number;
  ot: number;
  do: number;
};

/** Кои видове имат тези въпроси. */
export const VIDOVE_S_DOBAVKI: readonly VidZaOcenka[] = ["apartment", "house"];

function kragla(suma: number, sdelka: ListingDealType) {
  const stapka = sdelka === "sale" ? (suma >= 5000 ? 500 : 100) : 5;
  return Math.max(stapka, Math.round(suma / stapka) * stapka);
}

/**
 * Справочни цени: суми от обявите, ако ги има, иначе правилото спрямо
 * цената на кв.м на самия имот (за наем правилото е от обявите за гаражи).
 */
export function spravochniCeni(
  sdelka: ListingDealType,
  naKvm: number,
  otObyavi: { garazh: number | null; parkomyasto: number | null },
): SpravochniCeni {
  const pravilo = KVM_PRAVILO[sdelka];
  const edno = (suma: number | null, kvm: number) =>
    suma != null
      ? { cena: suma, ot: "obyavi" as const }
      : { cena: naKvm * kvm, ot: "pravilo" as const };
  return {
    garazh: edno(otObyavi.garazh, pravilo.garazh),
    parkomyasto: edno(otObyavi.parkomyasto, pravilo.parkomyasto),
  };
}

/**
 * Крайната цена: имотът + добавките. Диапазонът на добавките е ±20%
 * (и те са от обяви, не от сделки).
 */
export function krainaCena(
  imot: { cena: number; ot: number; do: number; naKvm: number },
  sdelka: ListingDealType,
  dobavki: Dobavki,
  ceni: SpravochniCeni,
): KrainaCena | null {
  const redove: RedDobavka[] = [];
  const kvm = dobavki.terasaKvm ?? 0;
  if (kvm > 0) {
    const dyal = DYAL_TERASA[sdelka];
    redove.push({
      tekst: `Веранда / тераса ${kvm} кв.м`,
      cena: kragla(kvm * imot.naKvm * dyal, sdelka),
      kak: `${Math.round(dyal * 100)}% от цената на кв.м на имота`,
    });
  }
  const kak = (ot: Iztochnik) =>
    ot === "pravilo"
      ? "спрямо цената на кв.м в района (малко данни в града)"
      : sdelka === "sale"
        ? "по сумите, които продавачите в града пишат в обявите"
        : "по обявите под наем в града";
  if (dobavki.parkomyasto) {
    redove.push({
      tekst: "Паркомясто",
      cena: kragla(ceni.parkomyasto.cena, sdelka),
      kak: kak(ceni.parkomyasto.ot),
    });
  }
  if (dobavki.garazh) {
    redove.push({
      tekst: "Гараж",
      cena: kragla(ceni.garazh.cena, sdelka),
      kak: kak(ceni.garazh.ot),
    });
  }
  if (redove.length === 0) return null;
  const suma = redove.reduce((s, r) => s + r.cena, 0);
  return {
    redove,
    dobavki: suma,
    cena: imot.cena + suma,
    ot: imot.ot + kragla(suma * 0.8, sdelka),
    do: imot.do + kragla(suma * 1.2, sdelka),
  };
}

/**
 * Сума за гараж/паркомясто от описание на апартамент за продажба
 * („гараж 25 000 €“, „паркомясто срещу доплащане 12000 евро“).
 * Само разумни суми (2 000–80 000 €), иначе null.
 */
export function sumaOtOpisanie(
  opisanie: string | null,
): { garazh: number | null; parkomyasto: number | null } {
  const rez = { garazh: null as number | null, parkomyasto: null as number | null };
  if (!opisanie) return rez;
  const izraz =
    /(гараж|паркомяст\p{L}*|парко\s*място)[^.\n]{0,60}?(\d{1,3}(?:[ .\u00a0]\d{3})|\d{4,6})\s*(€|евро|eur)/giu;
  for (const m of opisanie.matchAll(izraz)) {
    const suma = Number(m[2].replace(/[ .\u00a0]/g, ""));
    if (!(suma >= 2000 && suma <= 80000)) continue;
    if (/гараж/i.test(m[1])) rez.garazh ??= suma;
    else rez.parkomyasto ??= suma;
  }
  return rez;
}
