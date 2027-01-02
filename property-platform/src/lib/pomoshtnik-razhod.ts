/**
 * Колко струва един въпрос към AI помощника, в долари. Цените са за
 * милион токена (официалният ценоразпис на OpenAI, проверен 02.01.2027).
 * Непознат модел се смята по най-скъпата цена от списъка, за да не
 * подценим разхода и таванът да не се надхвърли.
 */
export const CENI_ZA_MILION: Record<string, { vhod: number; izhod: number }> = {
  "gpt-6-luna": { vhod: 0.1, izhod: 0.5 },
  "gpt-4o-mini": { vhod: 0.15, izhod: 0.6 },
  "gpt-5.4-nano": { vhod: 0.2, izhod: 1.25 },
};

const NAI_SKAPA = { vhod: 2.5, izhod: 15 };

export function razhodUsd(model: string, vhod: number, izhod: number): number {
  const c = CENI_ZA_MILION[model] ?? NAI_SKAPA;
  return (Math.max(0, vhod) * c.vhod + Math.max(0, izhod) * c.izhod) / 1_000_000;
}
