import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { eAktiven, moyatAbonament } from "@/lib/abonament";

/**
 * Кой разглежда сайта: влязъл ли е, админ ли е, има ли активен абонамент.
 * С `cache` шапката и замъгляването в layout-а питат базата веднъж.
 */
export const statusNaPosetitelya = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { user: null, isAdmin: false, abonat: false };

  const [{ data }, abonament] = await Promise.all([
    supabase.from("profiles").select("is_admin").eq("id", user.id).single(),
    moyatAbonament(supabase, user.id),
  ]);
  return {
    user,
    isAdmin: Boolean(data?.is_admin),
    abonat: eAktiven(abonament),
  };
});
