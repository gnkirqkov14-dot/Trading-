/** Отговорите на admin_novosti / admin_izvestiya (миграция 20270101090205). */

export type NovostiStranica = {
  kluch: string;
  hora: number;
  pregledi: number;
  sredno_sek: number;
  mediana_sek: number;
};

export type NovostiSabitie = {
  funkciya: string;
  deystvie: string;
  detayl: string | null;
  broy: number;
  hora: number;
};

export type NovostiStat = {
  stranici: NovostiStranica[];
  sabitiya: NovostiSabitie[];
  predlozheniya: {
    obshto: number;
    kupuvachi: number;
    obyavi: number;
    novi: number;
    prieti: number;
    otkazani: number;
    ottegleni: number;
  };
  tarseniya: {
    novi: number;
    hora: number;
    aktivni_sega: number;
    saobshteniya: number;
  };
};

export type Izvestie = {
  vid: "predlozhenie" | "tarsene" | "tarsene-saobshtenie";
  koga: string;
  id: string;
  ot_id: string | null;
  ot_ime: string | null;
  ot_telefon: string | null;
  do_id: string | null;
  do_ime: string | null;
  do_telefon: string | null;
  do_admin: boolean;
  listing_id: string | null;
  zaglavie: string | null;
  iskana_cena: number | null;
  vnesena: boolean | null;
  cena: number | null;
  tekst: string | null;
  status: string | null;
  otgovoreno_na: string | null;
  grad: string | null;
  kvartali: string | null;
  test: boolean;
};
