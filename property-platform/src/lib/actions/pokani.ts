"use server";

import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthedUser, requireAdmin } from "@/lib/supabase/dal";
import { sendPokanaPoemane } from "@/lib/email";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

async function adminIds(admin: NonNullable<ReturnType<typeof createAdminClient>>) {
  const { data } = await admin.from("profiles").select("id").eq("is_admin", true);
  return (data ?? []).map((r) => r.id);
}

/**
 * Админът праща лична покана за конкретни внесени обяви. Обявите трябва
 * да са на админ профил (внесени), иначе не са наши, за да ги даваме.
 */
export async function izpratiPokana(formData: FormData) {
  const profil = await requireAdmin();
  const admin = createAdminClient();
  if (!admin) throw new Error("Липсва ключът за базата.");

  const nazad = String(formData.get("nazad") ?? "");
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const ids = formData.getAll("obyava").map(String).filter(Boolean);
  const cenaRaw = String(formData.get("predlozhenie") ?? "").replace(/\D/g, "");
  const predlozhenie = cenaRaw ? Number(cenaRaw) : null;

  if (!EMAIL_RE.test(email)) throw new Error("Невалиден имейл.");
  if (ids.length === 0) throw new Error("Избери поне една обява.");

  const admini = await adminIds(admin);
  const { data: obyavi } = await admin
    .from("listings")
    .select("id, title, phone, user_id")
    .in("id", ids);
  const nashi = (obyavi ?? []).filter((o) => admini.includes(o.user_id));
  if (nashi.length !== ids.length) {
    throw new Error("Някоя от обявите вече не е внесена (има собственик).");
  }

  // Повторно натискане: ако до същия имейл за същите обяви вече е
  // тръгнала покана през последните 15 минути, второ писмо не пращаме.
  const { data: skorosht } = await admin
    .from("pokani_poemane")
    .select("token")
    .eq("email", email)
    .overlaps("listing_ids", nashi.map((o) => o.id))
    .is("izpolzvana_na", null)
    .gt("created_at", new Date(Date.now() - 15 * 60 * 1000).toISOString())
    .limit(1);
  if (skorosht && skorosht.length > 0) {
    redirect(`/admin/pokana?${nazad}&izpratena=1`);
  }

  const token = randomBytes(24).toString("base64url");
  const { error } = await admin.from("pokani_poemane").insert({
    token,
    listing_ids: nashi.map((o) => o.id),
    email,
    telefon: nashi[0]?.phone ?? null,
    izpratena_ot: profil.id,
  });
  if (error) throw new Error("Поканата не беше записана.");

  await sendPokanaPoemane(email, {
    obyavi: nashi.map((o) => ({ id: o.id, title: o.title })),
    link: `${SITE_URL}/poemi/${token}`,
    predlozhenie,
  });

  redirect(`/admin/pokana?${nazad}&izpratena=1`);
}

/**
 * Собственикът (влязъл в профила си) поема обявите от поканата. Линкът
 * работи веднъж и до 14 дни. Предложенията по тези обяви минават при него.
 */
export async function poemiObyavite(token: string) {
  const user = await getAuthedUser();
  const admin = createAdminClient();
  if (!admin) throw new Error("Опитай пак след малко.");

  const admini = await adminIds(admin);
  if (admini.includes(user.id)) {
    throw new Error("Влязъл си с админ профил. Линкът е за собственика.");
  }

  // Първо отбелязваме поканата като използвана, за да не мине два пъти.
  const { data: pokana } = await admin
    .from("pokani_poemane")
    .update({ izpolzvana_na: new Date().toISOString(), izpolzvana_ot: user.id })
    .eq("token", token)
    .is("izpolzvana_na", null)
    .gt("izticha_na", new Date().toISOString())
    .select("listing_ids")
    .maybeSingle();
  if (!pokana) throw new Error("Линкът вече е използван или е изтекъл.");

  const { data: poeti } = await admin
    .from("listings")
    .update({
      user_id: user.id,
      source_url: null,
      source_checked_at: null,
      last_confirmed_at: new Date().toISOString(),
      reminder_count: 0,
    })
    .in("id", pokana.listing_ids)
    .in("user_id", admini)
    .select("id");
  const poetiIds = (poeti ?? []).map((r) => r.id);

  if (poetiIds.length) {
    await admin
      .from("predlozheniya_cena")
      .update({ sobstvenik_id: user.id })
      .in("listing_id", poetiIds)
      .in("sobstvenik_id", admini);
  }

  revalidatePath("/dashboard");
  redirect("/dashboard/predlozheniya?poeti=" + poetiIds.length);
}
