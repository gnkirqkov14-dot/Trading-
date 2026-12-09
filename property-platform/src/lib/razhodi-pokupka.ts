/**
 * Разходите при покупка на имот: единственото място в кода със суми и
 * проценти за таксите. Калкулаторът в /polezno/kalkulator и текстовете
 * в `lib/polezno.ts` разчитат на тях.
 *
 * Проверено на 09.12.2026:
 * - Местен данък: ЗМДТ чл. 46–47, от 0,1 до 3% по решение на общината;
 *   основата е цената, но не по-малко от данъчната оценка.
 * - Нотариална такса: Тарифа за нотариалните такси към ЗННД,
 *   пропорционална скала (лева, превърнати по 1,95583), таван 3 068 €,
 *   плюс 20% ДДС.
 * - Вписване: 0,1% от материалния интерес (Тарифа за таксите на
 *   Агенцията по вписванията).
 * Ставките по общини: innovires.com, „Нотариални такси и разходи при
 * сделки с имоти (2026, EUR)“. Общината може да ги смени с наредба.
 */

export const OBSHTINI: { ime: string; procent: number }[] = [
  { ime: "София", procent: 3 },
  { ime: "Пловдив", procent: 3 },
  { ime: "Варна", procent: 3 },
  { ime: "Бургас", procent: 3 },
  { ime: "Стара Загора", procent: 3 },
  { ime: "Русе", procent: 3 },
  { ime: "Перник", procent: 3 },
  { ime: "Плевен", procent: 2.85 },
  { ime: "Габрово", procent: 2.5 },
  { ime: "Ловеч", procent: 2 },
];

export const MIN_DANAK = 0.1;
export const MAX_DANAK = 3;

/** Пропорционалната скала на нотариалната такса, в евро. */
const SKALA: { do: number; baza: number; procent: number; nad: number }[] = [
  { do: 51, baza: 15, procent: 0, nad: 0 },
  { do: 511, baza: 15, procent: 1.5, nad: 51 },
  { do: 5113, baza: 22, procent: 1.3, nad: 511 },
  { do: 25565, baza: 82, procent: 0.8, nad: 5113 },
  { do: 51130, baza: 246, procent: 0.5, nad: 25565 },
  { do: 255646, baza: 374, procent: 0.2, nad: 51130 },
  { do: Infinity, baza: 783, procent: 0.1, nad: 255646 },
];
const NOTARIUS_TAVAN = 3068;
const DDS = 0.2;
const VPISVANE = 0.001;

export function notarialnaTaksa(interes: number) {
  if (interes <= 0) return 0;
  const red = SKALA.find((r) => interes <= r.do)!;
  const bezDds = Math.min(
    red.baza + ((interes - red.nad) * red.procent) / 100,
    NOTARIUS_TAVAN,
  );
  return bezDds * (1 + DDS);
}

export type Razhodi = {
  osnova: number;
  danak: number;
  notarius: number;
  vpisvane: number;
  obshto: number;
  broker: { ot: number; do: number };
};

/**
 * @param cena договорената цена в евро
 * @param danachnaOcenka данъчната оценка в евро (0, ако не е известна)
 * @param procentDanak местният данък на общината, в проценти
 */
export function smetniRazhodi(
  cena: number,
  danachnaOcenka: number,
  procentDanak: number,
): Razhodi {
  const osnova = Math.max(cena, danachnaOcenka, 0);
  const procent = Math.min(Math.max(procentDanak, MIN_DANAK), MAX_DANAK);
  const danak = (osnova * procent) / 100;
  const notarius = notarialnaTaksa(osnova);
  const vpisvane = osnova * VPISVANE;
  return {
    osnova,
    danak,
    notarius,
    vpisvane,
    obshto: danak + notarius + vpisvane,
    broker: { ot: cena * 0.02, do: cena * 0.03 },
  };
}

export function evro(suma: number) {
  return `${Math.round(suma).toLocaleString("bg-BG")} €`;
}
