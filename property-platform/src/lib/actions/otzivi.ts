"use server";

import { updateTag } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/dal";
import {
  MAKS_TEKST,
  type OtzivCel,
  type OtzivIztochnik,
  type OtzivPolezna,
} from "@/lib/otzivi";

/**
 * Записва отзив. Гост също може (отзивът му не се показва публично).
 * Правилата (звезди, дължина, лимит на ден) са в базата — RPC-то връща
 * текст на български, който показваме направо.
 */
export async function ostaviOtziv(input: {
  zvezdi: number;
  tekst?: string;
  iztochnik: OtzivIztochnik;
  cel?: OtzivCel | null;
  polezna?: OtzivPolezna | null;
  listingId?: string | null;
}) {
  const zvezdi = Math.round(Number(input.zvezdi));
  if (!(zvezdi >= 1 && zvezdi <= 5)) throw new Error("Избери от 1 до 5 звезди.");
  const tekst = (input.tekst ?? "").trim().slice(0, MAKS_TEKST) || null;

  const supabase = await createClient();
  const { error } = await supabase.rpc("ostavi_otziv", {
    p_zvezdi: zvezdi,
    p_tekst: tekst,
    p_iztochnik: input.iztochnik,
    p_cel: input.cel ?? null,
    p_polezna: input.polezna ?? null,
    p_listing: input.listingId ?? null,
  });
  if (error) {
    const msg = error.message ?? "";
    throw new Error(/[а-я]/i.test(msg) ? msg : "Отзивът не беше записан. Опитай пак.");
  }
  updateTag("otzivi");
}

export async function adminSkriyOtziv(id: string, skrit: boolean) {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_skriy_otziv", { p_id: id, p_skrit: skrit });
  if (error) throw new Error(error.message);
  updateTag("otzivi");
}
