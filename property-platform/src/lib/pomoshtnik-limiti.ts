/**
 * Лимитите на AI помощника „Питай тук“ (само на сървъра). Ползват ги
 * app/api/pomoshtnik/route.ts и админ страницата /admin/pomoshtnik.
 * Сменят се с env във Vercel, без промяна в кода.
 */
function chislo(v: string | undefined, poPodrazbirane: number) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : poPodrazbirane;
}

export const POMOSHTNIK_MODEL = process.env.POMOSHTNIK_MODEL || "gpt-6-luna";
export const NA_AKAUNT = chislo(process.env.POMOSHTNIK_NA_AKAUNT, 30);
export const NA_IP = chislo(process.env.POMOSHTNIK_NA_IP, 60);
export const TAVAN_DEN_USD = chislo(process.env.POMOSHTNIK_TAVAN_DEN_USD, 1);
export const TAVAN_MESEC_USD = chislo(process.env.POMOSHTNIK_TAVAN_MESEC_USD, 10);
