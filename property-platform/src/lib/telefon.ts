import "server-only";
import { headers } from "next/headers";
import type { createClient } from "@/lib/supabase/server";
import { TURNSTILE_SITE_KEY } from "@/lib/turnstile";
import { createAdminClient } from "@/lib/supabase/admin";

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Телефонът се крие зад „не съм робот“ само ако има и двата ключа. */
export function telefonSProverka() {
  return Boolean(TURNSTILE_SITE_KEY && process.env.TURNSTILE_SECRET_KEY);
}

/**
 * Телефонът на обява. Функцията в базата иска тайния низ на сървъра, за да
 * не може да се вика направо с профил на робот. Връща null, ако контактите
 * на обявата не са отворени.
 *
 * ⚠️ Викащият трябва вече да е проверил, че потребителят има право да види
 * телефона (`vizhdaKontakti` в lib/abonament.ts) — абонат, собственик или
 * админ. След миграцията 20261206200000 базата проверява абонамента и сама.
 *
 * Без тайния низ (preview на Vercel го няма) телефонът се чете със service
 * role ключа, но само ако контактите на обявата са отворени през
 * `obyava_kontakti` през последното денонощие — същото условие като в базата.
 */
export async function telefonNaObyava(supabase: Supabase, listingId: string) {
  const taen = process.env.REMINDERS_DB_SECRET;
  if (!taen) return telefonBezTaenNiz(supabase, listingId);
  const { data, error } = await supabase.rpc("obyava_telefon", {
    p_id: listingId,
    p_secret: taen,
  });
  if (error) {
    console.error("obyava_telefon", error.message);
    return null;
  }
  return data;
}

async function telefonBezTaenNiz(supabase: Supabase, listingId: string) {
  const admin = createAdminClient();
  if (!admin) return null;
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: obyava } = await admin
    .from("listings")
    .select("phone, user_id")
    .eq("id", listingId)
    .maybeSingle();
  if (!obyava) return null;
  if (obyava.user_id === user.id) return obyava.phone;

  const { data: profil } = await admin
    .from("profiles")
    .select("is_admin")
    .eq("id", user.id)
    .single();
  if (profil?.is_admin) return obyava.phone;

  // При спрени плащания функцията пуска всеки влязъл (виж
  // 20261218100000_dostap_bez_abonament.sql).
  const { data: aktiven } = await admin.rpc("ima_aktiven_abonament", {
    p_user: user.id,
  });
  if (!aktiven) return null;

  const { data: pregled } = await admin
    .from("kontakt_pregledi")
    .select("listing_id")
    .eq("user_id", user.id)
    .eq("listing_id", listingId)
    .gt("koga", new Date(Date.now() - 86_400_000).toISOString())
    .limit(1)
    .maybeSingle();
  return pregled ? obyava.phone : null;
}

/** Пита Cloudflare дали жетонът от джаджата е истински. */
export async function proveriTurnstile(token: string) {
  const taen = process.env.TURNSTILE_SECRET_KEY;
  if (!taen || !token) return false;
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim();
  const telo = new URLSearchParams({ secret: taen, response: token });
  if (ip) telo.set("remoteip", ip);
  try {
    const res = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      { method: "POST", body: telo },
    );
    const data = (await res.json()) as { success?: boolean };
    return data.success === true;
  } catch (err) {
    console.error("turnstile", err);
    return false;
  }
}
