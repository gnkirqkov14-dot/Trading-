/**
 * Търсенето на търсачката в менюто. Отделно от индекса (`tarsachka.ts`),
 * защото върви в браузъра: тук не бива да се внася нищо голямо
 * (темите от „Полезно“ са стотици редове и идват по мрежата като JSON).
 */

export type VidRezultat = "Инструмент" | "Страница" | "Полезно" | "Речник" | "Град";

export type Zapis = {
  zaglavie: string;
  opisanie: string;
  href: string;
  vid: VidRezultat;
  /** Думи, с които хората търсят, но ги няма в заглавието. */
  dumi?: string;
  /** Дълъг текст (напр. „Накратко“ на темата). Тежи най-малко. */
  tekst?: string;
};

// ─────────────────────────────── търсене ───────────────────────────────

/** Думи, които не казват нищо за темата. */
const SPIRATELNI = new Set([
  "за", "на", "и", "в", "във", "с", "със", "от", "по", "до", "се", "да", "ли",
  "как", "какво", "кой", "коя", "кое", "кои", "колко", "къде", "кога", "мой",
  "моят", "моя", "моето", "ми", "ме", "аз", "ти", "си", "е", "са", "съм",
  "при", "ако", "не", "ще", "има", "няма", "един", "една", "това", "тази",
  "искам", "може", "мога", "можеш", "нещо",
]);

// Латиница → кирилица, за хора без българска клавиатура („naslednici“).
const LATINICA: [string, string][] = [
  ["sht", "щ"], ["zh", "ж"], ["ch", "ч"], ["sh", "ш"], ["yu", "ю"],
  ["ya", "я"], ["ts", "ц"], ["a", "а"], ["b", "б"], ["v", "в"], ["g", "г"],
  ["d", "д"], ["e", "е"], ["z", "з"], ["i", "и"], ["y", "й"], ["j", "й"],
  ["k", "к"], ["l", "л"], ["m", "м"], ["n", "н"], ["o", "о"], ["p", "п"],
  ["r", "р"], ["s", "с"], ["t", "т"], ["u", "у"], ["f", "ф"], ["h", "х"],
  ["c", "ц"], ["w", "в"], ["q", "я"], ["x", "кс"],
];

function kamKirilica(duma: string): string {
  if (!/[a-z]/.test(duma)) return duma;
  let out = "";
  let i = 0;
  while (i < duma.length) {
    const par = LATINICA.find(([lat]) => duma.startsWith(lat, i));
    if (par) {
      out += par[1];
      i += par[0].length;
    } else {
      out += duma[i];
      i += 1;
    }
  }
  return out;
}

export function razdeliNaDumi(tekst: string): string[] {
  return tekst
    .toLowerCase()
    .replace(/ѝ/g, "и")
    .split(/[^a-zа-я0-9]+/)
    .filter(Boolean);
}

/**
 * Грубо „коренуване“: българските думи менят окончанията си
 * (наследник / наследници / наследство), затова сравняваме по началото.
 * Къса дума трябва да съвпадне изцяло като начало, дълга — по първите 5 букви.
 */
function koren(duma: string): string {
  return duma.length <= 5 ? duma : duma.slice(0, Math.max(5, duma.length - 3));
}

function savpada(zayavka: string, duma: string): boolean {
  if (duma.startsWith(zayavka)) return true;
  const k = koren(zayavka);
  return k.length >= 5 && duma.startsWith(k);
}

type Podgotven = {
  zapis: Zapis;
  zaglavie: string[];
  dumi: string[];
  opisanie: string[];
  tekst: string[];
};

export function podgotvi(indeks: Zapis[]): Podgotven[] {
  return indeks.map((zapis) => ({
    zapis,
    zaglavie: razdeliNaDumi(zapis.zaglavie),
    dumi: razdeliNaDumi(zapis.dumi ?? ""),
    opisanie: razdeliNaDumi(zapis.opisanie),
    tekst: razdeliNaDumi(zapis.tekst ?? ""),
  }));
}

const TEGLO_VID: Record<VidRezultat, number> = {
  Инструмент: 1.5,
  Страница: 1.2,
  Град: 1.1,
  Полезно: 1,
  Речник: 0.6,
};

function tochkiZaDuma(z: string, p: Podgotven): number {
  if (p.zaglavie.some((d) => d === z)) return 6;
  if (p.zaglavie.some((d) => savpada(z, d))) return 5;
  if (p.dumi.some((d) => savpada(z, d))) return 4;
  if (p.opisanie.some((d) => savpada(z, d))) return 2;
  if (p.tekst.some((d) => savpada(z, d))) return 1;
  return 0;
}

/**
 * Връща най-подходящите записи. Първо тези, в които има всички думи;
 * ако няма такива — тези с поне една (за да не остане човек с празен екран).
 */
export function tarsi(podgotveni: Podgotven[], zayavka: string, limit = 8): Zapis[] {
  return tarsiSOcenki(podgotveni, zayavka, limit).map((o) => o.zapis);
}

export type Ocenka = {
  zapis: Zapis;
  sbor: number;
  /** Всички значещи думи от въпроса са намерени в записа. */
  vsichki: boolean;
};

/** Същото като `tarsi`, но с точките (за помощника: готов отговор или не). */
export function tarsiSOcenki(podgotveni: Podgotven[], zayavka: string, limit = 8): Ocenka[] {
  const dumi = razdeliNaDumi(zayavka)
    .map(kamKirilica)
    .filter((d) => !SPIRATELNI.has(d) && (d.length >= 2 || /\d/.test(d)));
  if (dumi.length === 0) return [];

  // Цялата фраза в заглавието („колко струва моят имот“) бие отделните думи.
  const fraza = razdeliNaDumi(zayavka).map(kamKirilica).join(" ");

  const ocenki = podgotveni.map((p) => {
    const poDuma = dumi.map((z) => tochkiZaDuma(z, p));
    const bonus = fraza.includes(" ") && p.zaglavie.join(" ").includes(fraza) ? 10 : 0;
    const sbor = (poDuma.reduce((a, b) => a + b, 0) + bonus) * TEGLO_VID[p.zapis.vid];
    return { zapis: p.zapis, sbor, vsichki: poDuma.every((t) => t > 0) };
  });

  const pulni = ocenki.filter((o) => o.vsichki);
  const izbor = pulni.length > 0 ? pulni : ocenki.filter((o) => o.sbor > 0);

  // Един и същ адрес (речникът) да не излиза по пет пъти.
  const vidyani = new Set<string>();
  return izbor
    .sort((a, b) => b.sbor - a.sbor)
    .filter((o) => {
      const kluch = o.zapis.vid === "Речник" ? o.zapis.href : `${o.zapis.href}|${o.zapis.zaglavie}`;
      if (vidyani.has(kluch)) return false;
      vidyani.add(kluch);
      return true;
    })
    .slice(0, limit);
}

/** Какво показваме, преди човек да е написал нещо. */
export const PREDLOZHENIYA: string[] = [
  "/polezno/kalkulator-nasledstvo",
  "/ocenka-na-imot",
  "/polezno/kalkulator",
  "/karta",
  "/proverka-na-imot",
  "/tarsya-imot",
];
