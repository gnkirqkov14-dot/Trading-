import "server-only";

import { createAdminClient } from "@/lib/supabase/admin";
import type { Stapka } from "@/lib/funiya";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export type RedStapka = {
  stapka: Stapka;
  posetitel?: string | null;
  user_id?: string | null;
  listing_id?: string | null;
  iztochnik?: string | null;
  checkout_session_id?: string | null;
};

const DUBLIKAT_MIN = 30;

/**
 * Записва стъпка от пътя към абонамента. Същата стъпка от същия човек за
 * същата обява в рамките на 30 минути не се записва втори път. Никога не
 * хвърля грешка — броенето не бива да спира плащането или уебхука.
 */
export async function zapishiStapka(
  red: RedStapka,
  admin: Admin | null = createAdminClient(),
): Promise<void> {
  if (!admin) return;
  try {
    const chovek = red.posetitel ?? null;
    if (chovek || red.user_id) {
      let q = admin
        .from("abonament_stapki")
        .select("id")
        .eq("stapka", red.stapka)
        .gte(
          "koga",
          new Date(Date.now() - DUBLIKAT_MIN * 60_000).toISOString(),
        )
        .limit(1);
      q = chovek ? q.eq("posetitel", chovek) : q.eq("user_id", red.user_id!);
      q = red.listing_id
        ? q.eq("listing_id", red.listing_id)
        : q.is("listing_id", null);
      const { data } = await q;
      if (data && data.length > 0) return;
    }
    const { error } = await admin.from("abonament_stapki").insert({
      stapka: red.stapka,
      posetitel: chovek ? chovek.slice(0, 40) : null,
      user_id: red.user_id ?? null,
      listing_id: red.listing_id ?? null,
      iztochnik: red.iztochnik ? red.iztochnik.slice(0, 40) : null,
      checkout_session_id: red.checkout_session_id ?? null,
    });
    if (error) console.error("abonament_stapki", red.stapka, error.message);
  } catch (err) {
    console.error("abonament_stapki", red.stapka, err);
  }
}
