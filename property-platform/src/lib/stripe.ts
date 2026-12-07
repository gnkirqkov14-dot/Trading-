import "server-only";
import { headers } from "next/headers";
import Stripe from "stripe";

/** Цените за показване са в `lib/abonament-cena.ts`. */
export {
  ABONAMENT_CENA,
  ABONAMENT_PARVI_MESEC,
  ABONAMENT_SLED_TOVA,
} from "@/lib/abonament-cena";
export const ABONAMENT_IME = "ImotPoint абонамент";

let klient: Stripe | null = null;

/** Stripe клиент или null, ако ключът липсва (локално, преди настройка). */
export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return null;
  klient ??= new Stripe(key, {
    appInfo: { name: "imotpoint.com" },
  });
  return klient;
}

/** Плащането е включено само ако има и ключ, и цена. */
export function stripeVklyuchen() {
  return Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_PRICE_ID);
}

/**
 * Адресът, от който е дошла заявката (живият сайт или preview-то), за да се
 * върне човекът от Stripe на същото място.
 */
export async function adresNaSaita() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto =
      h.get("x-forwarded-proto") ??
      (host.startsWith("localhost") ? "http" : "https");
    return `${proto}://${host}`;
  }
  return process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";
}
