/**
 * Отзиви от потребители — общи типове и текстове (сървър и браузър).
 * Базата: миграция 20270102180000_otzivi.sql.
 */

export type OtzivCel = "prodazhba" | "naem" | "naddavane" | "tarsene";
export type OtzivPolezna = "da" | "otchasti" | "ne";
export type OtzivIztochnik = "sait" | "prilozhenie" | "svalyane";

export const CELI: { id: OtzivCel; ime: string }[] = [
  { id: "prodazhba", ime: "Продажба" },
  { id: "naem", ime: "Наем" },
  { id: "naddavane", ime: "Наддаване" },
  { id: "tarsene", ime: "Търсене на имот" },
];

export const CEL_IME: Record<OtzivCel, string> = {
  prodazhba: "Продава",
  naem: "Отдава под наем",
  naddavane: "Наддаване",
  tarsene: "Търси имот",
};

export const POLEZNA: { id: OtzivPolezna; ime: string }[] = [
  { id: "da", ime: "Да" },
  { id: "otchasti", ime: "Отчасти" },
  { id: "ne", ime: "Не" },
];

export const MAKS_TEKST = 300;

export type PublichenOtziv = {
  ime: string;
  zvezdi: number;
  tekst: string | null;
  cel: OtzivCel | null;
  data: string;
};

export type PublichniOtzivi = {
  sredno: number | null;
  broy: number;
  otzivi: PublichenOtziv[];
};

export const PRAZNI_OTZIVI: PublichniOtzivi = { sredno: null, broy: 0, otzivi: [] };

/**
 * Примерни отзиви САМО за преглед (?primerni-otzivi=1), за да се види как
 * изглежда секцията, преди да има истински. Никога не се показват без
 * параметъра и винаги носят надпис „Примерни“.
 */
export const PRIMERNI_OTZIVI: PublichniOtzivi = {
  sredno: 4.8,
  broy: 4,
  otzivi: [
    {
      ime: "Мария К.",
      zvezdi: 5,
      tekst: "Обадиха ми се купувачи още първата седмица, без нито един брокер.",
      cel: "prodazhba",
      data: "2027-01-02T10:00:00Z",
    },
    {
      ime: "Георги П.",
      zvezdi: 5,
      tekst: "Лесно качих обявата от телефона, а картата с цените ми помогна да не сбъркам.",
      cel: "naem",
      data: "2027-01-01T10:00:00Z",
    },
    {
      ime: "Иван С.",
      zvezdi: 5,
      tekst: null,
      cel: null,
      data: "2026-12-31T10:00:00Z",
    },
    {
      ime: "Елена Д.",
      zvezdi: 4,
      tekst: "Намерих апартамент директно от собственика. Бих искала повече снимки в обявите.",
      cel: "tarsene",
      data: "2026-12-30T10:00:00Z",
    },
  ],
};
