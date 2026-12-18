import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { PLASHTANIYA_SPRENI } from "@/lib/abonament-cena";

type Supabase = Awaited<ReturnType<typeof createClient>>;

export type MoyatAbonament = {
  status: string;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  stripe_price_id?: string | null;
};

/** Активен = статус active/trialing и периодът още не е свършил. */
export function eAktiven(a: MoyatAbonament | null) {
  return (
    a !== null &&
    (a.status === "active" || a.status === "trialing") &&
    a.current_period_end !== null &&
    new Date(a.current_period_end).getTime() > Date.now()
  );
}

/**
 * Последният абонамент на влезлия потребител. Чете се с неговата сесия:
 * RLS пуска само собствения ред, затова не може да се пита за чужд.
 */
export async function moyatAbonament(
  supabase: Supabase,
  userId: string,
): Promise<MoyatAbonament | null> {
  const { data, error } = await supabase
    .from("subscriptions")
    .select("status, current_period_end, cancel_at_period_end, stripe_price_id")
    .eq("user_id", userId)
    .order("current_period_end", { ascending: false, nullsFirst: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    // Преди миграцията за Stripe колоната cancel_at_period_end я няма.
    console.error("moyatAbonament", error.message);
    return null;
  }
  return data;
}

export const STATUS_NA_ABONAMENT: Record<string, string> = {
  active: "Активен",
  trialing: "Активен (пробен период)",
  past_due: "Неуспешно плащане — опитваме отново",
  unpaid: "Неплатен",
  canceled: "Прекратен",
  incomplete: "Плащането не е завършено",
  incomplete_expired: "Плащането не е завършено",
  paused: "Спрян",
};

/**
 * Може ли влезлият потребител да види телефона и името на собственика на
 * обява: собственикът, админът или абонат с активен абонамент.
 */
export async function vizhdaKontakti(
  supabase: Supabase,
  userId: string,
  listingUserId: string,
): Promise<boolean> {
  if (userId === listingUserId) return true;
  // Плащанията са спрени: всеки влязъл вижда всичко, както преди абонамента.
  // Базата прави същото (20261218100000_dostap_bez_abonament.sql).
  if (PLASHTANIYA_SPRENI) return true;
  const [{ data: profil }, abonament] = await Promise.all([
    supabase.from("profiles").select("is_admin").eq("id", userId).single(),
    moyatAbonament(supabase, userId),
  ]);
  return Boolean(profil?.is_admin) || eAktiven(abonament);
}
