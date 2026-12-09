import type {
  ConstructionStage,
  ListingDealType,
  ListingStatus,
  PropertyType,
} from "@/lib/types/database";

export const DEAL_TYPE_LABELS: Record<ListingDealType, string> = {
  rent: "Под наем",
  sale: "Продажба",
};

// Видовете, които могат да се обявяват и за продажба. Същият списък е в
// базата: 20261209100000_garazhi_i_parkomesta_za_prodazhba.sql.
const STANDARD_PROPERTY_LABELS = {
  apartment: "Апартамент",
  house: "Къща",
  plot: "Парцел",
  office: "Офис",
  shop: "Магазин",
  garage: "Гараж",
  parking_space: "Паркомясто",
};

export const PROPERTY_TYPE_LABELS: Record<PropertyType, string> = {
  ...STANDARD_PROPERTY_LABELS,
  warehouse: "Склад",
  industrial: "Промишлено помещение",
  room: "Стая",
  auto_service: "Автосервиз",
  commercial_complex: "Търговски комплекс",
  salon: "Фризьорски/козметичен салон",
};

export function propertyTypesForDeal(deal: string | null): PropertyType[] {
  const labels = deal === "sale" ? STANDARD_PROPERTY_LABELS : PROPERTY_TYPE_LABELS;
  return Object.keys(labels) as PropertyType[];
}

export function propertyTypeFromLabel(value: string): PropertyType | undefined {
  const label = value.trim().toUpperCase();
  if (/^(?:[1-9]-СТАЕН|МНОГОСТАЕН|МЕЗОНЕТ)$/.test(label)) return "apartment";
  if (label === "ПРОМ. ПОМЕЩЕНИЕ") return "industrial";
  if (label === "ЕТАЖ ОТ КЪЩА") return "house";
  if (label === "БАНКОВ ОФИС") return "office";
  return propertyTypesForDeal(null).find(type => PROPERTY_TYPE_LABELS[type].toUpperCase() === label);
}

export function validListingPrice(price: number | null, deal: ListingDealType) {
  return price === null ? deal === "rent" : Number.isFinite(price) && price > 0;
}

export const STATUS_LABELS: Record<ListingStatus, string> = {
  active: "Активна",
  inactive: "Неактивна",
  expired: "Неактуална",
  archived: "Архивирана",
};

// Етапите на новото строителство, както ги знае купувачът. „Акт 16“
// се пояснява, защото точно той значи „можеш да се нанесеш“.
export const CONSTRUCTION_STAGE_LABELS: Record<ConstructionStage, string> = {
  planned: "Предстоящ",
  building: "В строеж",
  act14: "Акт 14",
  act15: "Акт 15",
  act16: "Акт 16 — готов",
};

/**
 * Етапът, както да го прочете купувачът — заедно със срока, когато го има.
 *
 * Самият етап отговаря само наполовина: „в строеж“ не казва дали чакаш
 * една година или пет. imot.bg дава срока („Ще бъде въведен в експлоатация
 * 2029 г.“) и той е по-важният от двата за човек, който избира.
 */
export function constructionLabel(
  stage: ConstructionStage | null,
  completionYear: number | null,
) {
  if (!stage) return completionYear ? `Готов ${completionYear}` : null;
  const base = CONSTRUCTION_STAGE_LABELS[stage];
  if (stage === "act16" || !completionYear) return base;
  return `${base} · готов ${completionYear}`;
}

export const HEATING_OPTIONS = [
  "ТЕЦ",
  "Климатик",
  "Локално отопление (газ)",
  "Термопомпа",
  "Без отопление",
];

// Снимките не са задължителни — това е само препоръка, показвана в UI-то.
export const MIN_LISTING_PHOTOS_HINT = 5;
export const MAX_LISTING_PHOTOS = 30;

// Съвпада с default-а на profiles.listing_limit в базата (0023_listing_limit.sql) —
// само fallback, ако полето по някаква причина липсва в отговора.
export const DEFAULT_LISTING_LIMIT = 3;

// Показван при достигнат лимит на обяви (виж createListing).
export const SUPPORT_EMAIL = "imotpoint@gmail.com";

export function formatPrice(price: number | null) {
  return price === null ? "При запитване" : `${price.toLocaleString("bg-BG")} €`;
}

/**
 * Цената на квадрат: „1 850 €/кв.м“ при продажба, „12,5 €/кв.м“ при наем
 * (там сумите са малки и стотинките имат значение). Без цена или без
 * площ не показваме нищо.
 */
export function cenaNaKvm(price: number | null, areaSqm: number | null) {
  if (!price || !areaSqm || areaSqm <= 0) return null;
  const naKvm = price / areaSqm;
  const tekst = naKvm.toLocaleString("bg-BG", {
    maximumFractionDigits: naKvm < 100 ? 1 : 0,
  });
  return `${tekst} €/кв.м`;
}
