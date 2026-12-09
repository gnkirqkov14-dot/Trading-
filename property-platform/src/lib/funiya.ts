/**
 * Пътят към абонамента (таблица `abonament_stapki`, миграция
 * 20261208050404_abonament_stapki.sql). Стъпките и имената им за
 * /admin/statistika.
 */

export const STAPKI = [
  "vidya_kutiya",
  "klik_kutiya",
  "klik_menu",
  "otvori_abonament",
  "nujna_registraciya",
  "registriran_ot_abonament",
  "natisna_plati",
  "varna_se_bez_plashtane",
  "iztekla_bez_plashtane",
  "otkazana_karta",
  "platil",
] as const;

export type Stapka = (typeof STAPKI)[number];

/** Стъпките, които браузърът може да съобщи през /api/funiya. */
export const STAPKI_OT_BRAUZARA: ReadonlySet<Stapka> = new Set<Stapka>([
  "vidya_kutiya",
  "klik_kutiya",
  "klik_menu",
  "otvori_abonament",
  "nujna_registraciya",
  "registriran_ot_abonament",
  "varna_se_bez_plashtane",
]);

export const IMENA_STAPKI: Record<Stapka, string> = {
  vidya_kutiya: "Видели кутията „Абонирай се“ в обява",
  klik_kutiya: "Натиснали бутона в кутията",
  klik_menu: "Натиснали „Абонамент“ в менюто",
  otvori_abonament: "Отворили страницата /abonament",
  nujna_registraciya: "Пратени към вход/регистрация",
  registriran_ot_abonament: "Влезли или регистрирали се оттам",
  natisna_plati: "Натиснали „Плати“ (отишли в Stripe)",
  varna_se_bez_plashtane: "Върнали се от Stripe без плащане",
  iztekla_bez_plashtane: "Оставили плащането (изтекло след 1 час)",
  otkazana_karta: "Отказана карта",
  platil: "Платили",
};

export const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
