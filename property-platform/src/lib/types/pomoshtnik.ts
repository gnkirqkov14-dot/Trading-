import type { Deystvie } from "@/lib/pomoshtnik";
import type { Kartinka } from "@/lib/pomoshtnik-tarsene";

/** Една обява, намерена от помощника (карта в чата). */
export type PomoshtnikObyava = {
  id: string;
  zaglavie: string;
  cena: number | null;
  naem: boolean;
  kvm: number | null;
  stai: number | null;
  myasto: string;
  snimka: string | null;
};

/** Отговорът на POST /api/pomoshtnik. */
export type PomoshtnikRezultat = {
  tekst: string;
  butoni: Deystvie[];
  kartinka: Kartinka | null;
  tarsene: {
    obyavi: PomoshtnikObyava[];
    broy: number;
    /** /listings със същите филтри. */
    adres: string;
    /** „Кършияка, Пловдив“ — къде е търсено. */
    myasto: string | null;
    /** Кварталът, в който нямаше нищо (тогава е показан целият град). */
    bezKvartal: string | null;
  } | null;
};

/** Ред за един ден в /admin/pomoshtnik (admin_pomoshtnik). */
export type PomoshtnikDen = {
  den: string;
  vaprosi: number;
  ai: number;
  limit_chovek: number;
  tavan: number;
  greshki: number;
  hora: number;
  razhod_usd: number;
  sredno_ms: number | null;
  otvaryaniya: number;
  hora_otvorili: number;
  sredno_sek: number | null;
  gotovi: number;
};

export type PomoshtnikStat = {
  razhod_dnes: number;
  razhod_mesec: number;
  ai_dnes: number;
  max_chovek_dnes: number;
  hora_dnes: number;
  obshto: {
    vaprosi: number;
    ai: number;
    limit_chovek: number;
    tavan: number;
    greshki: number;
    hora: number;
    razhod_usd: number;
    sredno_ms: number | null;
    otvaryaniya: number;
    hora_otvorili: number;
    sredno_sek: number | null;
    mediana_sek: number | null;
    gotovi: number;
    vlyazli: number;
  };
  dni: PomoshtnikDen[];
  posledni: {
    sazdaden: string;
    vapros: string;
    otgovor: string | null;
    rezultat: string;
    razhod_usd: number;
    ms: number | null;
  }[];
};
