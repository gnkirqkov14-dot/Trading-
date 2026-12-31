import { godenZaCena, type CeniRed } from "@/lib/ceni-smetki";
import type { ListingDealType, PropertyType } from "@/lib/types/database";

/**
 * „Колко струва моят имот?“ — ориентировъчна цена по обявите в сайта.
 *
 * Тук е само сметката (без база), за да се тества лесно. Данните идват от
 * `ocenka-danni.ts` (кеширани 6 часа), а страницата е `app/ocenka-na-imot`.
 * Явно сгрешените цени се режат с `godenZaCena` от `ceni-smetki.ts` —
 * същото правило като страниците с цени по квартали.
 *
 * Как смятаме:
 * 1. Сравними обяви от същия вид и сделка — първо в квартала с близка площ
 *    (0,7–1,4 пъти), после целия квартал, после квартала + 2 съседни
 *    (`sasedni-kvartali.ts`), после + 4 съседни, и чак накрая града.
 *    Първата група с достатъчно обяви печели.
 * 2. Медианата на цената на кв.м в групата × площта.
 * 3. Поправка за това, по което имотът се различава от сравнимите: етаж,
 *    асансьор, обзавеждане, етап на строителството, тухла/панел, ремонт.
 *    Поправката е спрямо средното на сравнимите, не спрямо нула: ако
 *    всички сравними са обзаведени, обзаведеният имот не се вдига.
 *
 * Коефициентите са измерени на 31.12.2026 върху ~1900 апартамента за
 * продажба и ~1600 под наем (всяка обява оценена без самата нея) и после
 * закръглени. Шумните (под 50 обяви) са сведени към нула. С тях
 * медианната грешка при продажба падна от 12,7% на 10,8%, а 70% от
 * обявите са в рамките на ±19% (беше ±22%). При наема почти не помагат —
 * там решават кварталът и площта. Брой стаи също беше пробван: при
 * близка площ не подобрява оценката, затова не се пита.
 */

/** Леките редове + признаците, по които правим поправката. */
export type OcenkaRed = CeniRed & {
  id?: string;
  floor?: number | null;
  has_elevator?: boolean | null;
  is_furnished?: boolean | null;
  construction_stage?: string | null;
  /** Извлечено от описанието на сървъра (самото описание не се пази). */
  konstrukciya?: Konstrukciya | null;
  novoObzavezhdane?: boolean;
  remont?: boolean;
  posleden?: boolean;
};

export type Konstrukciya = "tuhla" | "panel" | "epk";

/**
 * Признаците от описанието: тухла/панел/ЕПК, ново обзавеждане, ремонт,
 * последен етаж („последен етаж“ или „етаж 5 от 5“, „5/5 ет.“).
 * Същите изрази, с които са мерени коефициентите в `ocenka.ts`.
 */
export function priznaciOtOpisanie(opisanie: string | null, etazh?: number | null) {
  const t = opisanie ?? "";
  let posleden = /последен\s+(жилищен\s+)?етаж/i.test(t);
  if (!posleden && etazh != null && etazh >= 2) {
    const f = String(etazh);
    posleden =
      new RegExp(`етаж\\D{0,12}${f}\\s*(от|/)\\s*${f}(\\D|$)`, "i").test(t) ||
      new RegExp(`(^|\\D)${f}\\s*/\\s*${f}\\s*ет`, "i").test(t);
  }
  const konstrukciya: Konstrukciya | null = /епк|едроплощ/i.test(t)
    ? "epk"
    : /панел/i.test(t)
      ? "panel"
      : /тухл/i.test(t)
        ? "tuhla"
        : null;
  return {
    konstrukciya,
    novoObzavezhdane: /ново\s+обзаве|напълно\s+обзаведен|луксозно\s+обзаведен/i.test(t),
    remont: /след\s+ремонт|ремонтиран|основен ремонт/i.test(t),
    posleden,
  };
}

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

export type Vapros =
  | "etazh"
  | "posleden"
  | "asansyor"
  | "obzavezhdane"
  | "etap"
  | "konstrukciya"
  | "remont";

/** Кои въпроси задаваме за всеки вид (останалите полета се крият). */
export const VAPROSI: Record<VidZaOcenka, readonly Vapros[]> = {
  apartment: ["etazh", "posleden", "asansyor", "obzavezhdane", "etap", "konstrukciya", "remont"],
  house: ["obzavezhdane", "etap", "remont"],
  office: ["etazh", "obzavezhdane", "etap"],
  shop: ["etazh", "etap"],
  garage: [],
};

/**
 * Половината ширина на диапазона по вид. Мерено на обявите: апартаменти
 * ±19–22% за 70% от случаите, къщи/офиси/магазини ±35–45%.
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

export type NivoOcenka =
  | "kvartal-plosht"
  | "kvartal"
  | "sasedi-plosht"
  | "sasedi"
  | "grad-plosht"
  | "grad";

export type Etazh = "parter" | "parvi" | "sreden" | "visok";
export type Obzavezhdane = "ne" | "staro" | "novo";
export type Etap = "stroezh" | "akt14" | "akt16" | "stara";

/** Какво казва човекът за своя имот. Празно = „не знам“, без поправка. */
export type Priznaci = {
  etazh?: Etazh;
  /** Последен етаж (отделно от етажа: може и 3-и от 3). */
  posleden?: boolean;
  asansyor?: boolean;
  obzavezhdane?: Obzavezhdane;
  etap?: Etap;
  konstrukciya?: Konstrukciya;
  remont?: boolean;
};

export type OcenkaVhod = {
  sdelka: ListingDealType;
  vid: VidZaOcenka;
  plosht: number;
  kvartalId: string | null;
  /** Съседните квартали, от най-близкия (`sasedni-kvartali.ts`). */
  sasedi?: string[];
  priznaci?: Priznaci;
};

export type Popravka = { tekst: string; procent: number };

export type OcenkaRezultat = {
  cena: number;
  ot: number;
  do: number;
  naKvm: number;
  broy: number;
  nivo: NivoOcenka;
  /** Кварталите, от които са сравнимите (без града); първият е твоят. */
  kvartali: string[];
  /** Id-тата на най-подобните обяви, от най-близката (до 6). */
  sravnimi: string[];
  /** Поправките за посоченото от човека (≠ 0%), за да ги покажем. */
  popravki: Popravka[];
};

/**
 * Коефициенти (дял, 0,07 = +7%) по сделка, спрямо обявите без този
 * признак. Закръглени от измерването (вж. горе).
 */
const KOEF: Record<ListingDealType, Record<string, number>> = {
  sale: {
    "etazh:parter": -0.07,
    "etazh:parvi": -0.02,
    "etazh:visok": 0.03,
    // ~50 обяви с „последен етаж“ в описанието: около −3…−5% спрямо квартала.
    posleden: -0.04,
    "bez-asansyor": -0.03,
    "obzav:ne": -0.1,
    "obzav:novo": 0.1,
    "etap:stroezh": -0.08,
    "etap:akt14": -0.04,
    "etap:akt16": 0.08,
    "konstr:tuhla": 0.03,
    "konstr:panel": -0.03,
    "konstr:epk": -0.03,
    remont: 0.06,
  },
  rent: {
    "etazh:parter": -0.03,
    "bez-asansyor": -0.02,
    "obzav:ne": -0.12,
    "obzav:novo": 0.05,
    "etap:akt16": 0.08,
    "konstr:tuhla": 0.01,
    "konstr:panel": -0.06,
    "konstr:epk": -0.06,
    remont: 0.02,
  },
};

const ETIKET: Record<string, string> = {
  "etazh:parter": "партер",
  "etazh:parvi": "първи етаж",
  "etazh:visok": "висок етаж",
  posleden: "последен етаж",
  "bez-asansyor": "без асансьор",
  "obzav:ne": "необзаведен",
  "obzav:novo": "ново обзавеждане",
  "etap:stroezh": "в строеж",
  "etap:akt14": "акт 14",
  "etap:akt16": "акт 16, нова сграда",
  "konstr:tuhla": "тухла",
  "konstr:panel": "панел",
  "konstr:epk": "ЕПК",
  remont: "след ремонт",
};

/** Признаците на една обява като ключове от KOEF. */
export function klyuchoveNaRed(r: OcenkaRed): string[] {
  const k: string[] = [];
  const f = r.floor;
  if (f != null) {
    if (f <= 0) k.push("etazh:parter");
    else if (f === 1) k.push("etazh:parvi");
    else if (f >= 8) k.push("etazh:visok");
  }
  if (r.posleden) k.push("posleden");
  if (r.has_elevator === false && f != null && f >= 4) k.push("bez-asansyor");
  if (r.is_furnished === false) k.push("obzav:ne");
  else if (r.novoObzavezhdane) k.push("obzav:novo");
  if (r.construction_stage === "building") k.push("etap:stroezh");
  else if (r.construction_stage === "act14") k.push("etap:akt14");
  else if (r.construction_stage === "act16") k.push("etap:akt16");
  if (r.konstrukciya) k.push(`konstr:${r.konstrukciya}`);
  if (r.remont) k.push("remont");
  return k;
}

/** Към кой въпрос принадлежи всеки ключ от KOEF. */
function vaprosNaKlyuch(k: string): Vapros {
  if (k.startsWith("etazh:")) return "etazh";
  if (k === "posleden") return "posleden";
  if (k === "bez-asansyor") return "asansyor";
  if (k.startsWith("obzav:")) return "obzavezhdane";
  if (k.startsWith("etap:")) return "etap";
  if (k.startsWith("konstr:")) return "konstrukciya";
  return "remont";
}

/**
 * Признаците, които човекът е посочил, като ключове от KOEF, и въпросите,
 * на които е отговорил. На въпрос без отговор („не знам“) не правим
 * поправка изобщо — иначе бихме приели, че имотът няма признака.
 */
function vhodKlyuchove(p: Priznaci, vaprosi: readonly Vapros[]) {
  const k = new Set<string>();
  const otgovoreni = new Set<Vapros>();
  const pita = (v: Vapros) => vaprosi.includes(v);
  if (pita("etazh") && p.etazh) {
    otgovoreni.add("etazh");
    if (p.etazh !== "sreden") k.add(`etazh:${p.etazh}`);
  }
  if (pita("posleden") && p.posleden !== undefined) {
    otgovoreni.add("posleden");
    if (p.posleden) k.add("posleden");
  }
  // Асансьорът има значение само над третия етаж.
  if (pita("asansyor") && p.asansyor !== undefined && (p.etazh === "sreden" || p.etazh === "visok")) {
    otgovoreni.add("asansyor");
    if (p.asansyor === false) k.add("bez-asansyor");
  }
  if (pita("obzavezhdane") && p.obzavezhdane) {
    otgovoreni.add("obzavezhdane");
    if (p.obzavezhdane !== "staro") k.add(`obzav:${p.obzavezhdane}`);
  }
  if (pita("etap") && p.etap) {
    otgovoreni.add("etap");
    if (p.etap !== "stara") k.add(`etap:${p.etap}`);
  }
  if (pita("konstrukciya") && p.konstrukciya) {
    otgovoreni.add("konstrukciya");
    k.add(`konstr:${p.konstrukciya}`);
  }
  if (pita("remont") && p.remont !== undefined) {
    otgovoreni.add("remont");
    if (p.remont) k.add("remont");
  }
  return { k, otgovoreni };
}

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

/** Общата поправка не излиза извън ±30% — повече би било гадаене. */
const MAX_POPRAVKA = 0.3;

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
  const blizka = (rs: OcenkaRed[]) =>
    rs.filter((r) => {
      const k = r.area_sqm / plosht;
      return k >= 0.7 && k <= 1.4;
    });
  const vKvartalite = (ids: string[]) =>
    grad.filter((r) => r.neighborhood_id != null && ids.includes(r.neighborhood_id));

  // Разширяваме постепенно: кварталът, после + 2 съседни, после + 4,
  // и чак накрая целият град.
  const sasedi = (vhod.sasedi ?? []).filter((id) => id !== kvartalId);
  const krugove: string[][] = kvartalId
    ? [[kvartalId], [kvartalId, ...sasedi.slice(0, 2)], [kvartalId, ...sasedi.slice(0, 4)]]
    : [];
  const grupi: [NivoOcenka, OcenkaRed[], number, string[]][] = [];
  krugove.forEach((ids, i) => {
    if (i > 0 && ids.length === krugove[i - 1].length) return;
    const rs = vKvartalite(ids);
    const ime: [NivoOcenka, NivoOcenka] =
      i === 0 ? ["kvartal-plosht", "kvartal"] : ["sasedi-plosht", "sasedi"];
    grupi.push([ime[0], blizka(rs), MIN_S_PLOSHT, ids]);
    grupi.push([ime[1], rs, MIN_BEZ_PLOSHT, ids]);
  });
  grupi.push(["grad-plosht", blizka(grad), MIN_S_PLOSHT, []]);
  grupi.push(["grad", grad, MIN_BEZ_PLOSHT, []]);
  const nameren = grupi.find(([, rs, min]) => rs.length >= min);
  if (!nameren) return null;
  const [nivo, rs, , kvartali] = nameren;

  const naKvmBaza = mediana(rs.map((r) => (r.price as number) / r.area_sqm));

  // Поправка = (признаците на имота) − (средните признаци на сравнимите).
  const { k: moi, otgovoreni } = vhodKlyuchove(vhod.priznaci ?? {}, VAPROSI[vid]);
  const chestota = new Map<string, number>();
  for (const r of rs) {
    for (const k of klyuchoveNaRed(r)) chestota.set(k, (chestota.get(k) ?? 0) + 1);
  }
  const popravki: Popravka[] = [];
  let log = 0;
  for (const [k, b] of Object.entries(KOEF[sdelka])) {
    if (!otgovoreni.has(vaprosNaKlyuch(k))) continue;
    const delta = (moi.has(k) ? 1 : 0) - (chestota.get(k) ?? 0) / rs.length;
    const efekt = Math.log(1 + b) * delta;
    log += efekt;
    // Показваме само това, което човекът е казал за имота си.
    if (moi.has(k)) {
      popravki.push({
        tekst: ETIKET[k],
        procent: Math.round((Math.exp(efekt) - 1) * 100),
      });
    }
  }
  log = Math.max(
    Math.log(1 - MAX_POPRAVKA),
    Math.min(Math.log(1 + MAX_POPRAVKA), log),
  );
  const naKvm = naKvmBaza * Math.exp(log);

  // Без квартал или без близки по площ обяви грешката е по-голяма.
  const shirina =
    SHIRINA[vid] +
    (nivo === "kvartal-plosht" ? 0 : nivo.startsWith("grad") ? 0.08 : 0.05);
  const cena = naKvm * plosht;

  return {
    cena: zakragli(cena, sdelka),
    ot: zakragli(cena * (1 - shirina), sdelka),
    do: zakragli(cena * (1 + shirina), sdelka),
    naKvm,
    broy: rs.length,
    nivo,
    kvartali,
    sravnimi: naiPodobni(rs, vhod, kvartalId, sasedi, otgovoreni, moi),
    popravki: popravki.filter((p) => p.procent !== 0),
  };
}

/**
 * Подрежда сравнимите от най-подобната: първо същият квартал, после
 * съседните по ред, после площ и признаци (само питаните).
 */
function naiPodobni(
  rs: OcenkaRed[],
  vhod: OcenkaVhod,
  kvartalId: string | null,
  sasedi: string[],
  otgovoreni: Set<Vapros>,
  moi: Set<string>,
  broy = 6,
): string[] {
  const rangKvartal = (id: string | null | undefined) => {
    if (id && id === kvartalId) return 0;
    const i = id ? sasedi.indexOf(id) : -1;
    if (i >= 0 && i < 2) return 1;
    if (i >= 0) return 2;
    return 3;
  };
  const tochki = (r: OcenkaRed) => {
    let t = rangKvartal(r.neighborhood_id) * 2;
    t += Math.abs(Math.log(r.area_sqm / vhod.plosht)) * 4;
    const negovi = new Set(klyuchoveNaRed(r));
    for (const k of Object.keys(KOEF[vhod.sdelka])) {
      if (!otgovoreni.has(vaprosNaKlyuch(k))) continue;
      if (moi.has(k) !== negovi.has(k)) t += 0.3;
    }
    return t;
  };
  return rs
    .filter((r) => r.id)
    .map((r) => ({ id: r.id as string, t: tochki(r) }))
    .sort((a, b) => a.t - b.t)
    .slice(0, broy)
    .map((x) => x.id);
}
