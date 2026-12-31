"use server";

import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/supabase/dal";

export type TejestiZayavka = {
  id: string;
  cadnum: string;
  status: "chaka" | "v_proces" | "gotovo" | "otkaz" | "greshka";
  rezultat: string | null;
  created_at: string;
  gotovo_at: string | null;
};

const ID_RE = /^\d{5}(\.\d{1,4}){2,4}$/;

// Таблицата не е в ръчно писаните типове, затова заявките са без типизация.
async function tablica() {
  const supabase = await createClient();
  return (supabase as unknown as { from: (t: string) => any }).from(
    "tejesti_zayavki",
  ); // eslint-disable-line @typescript-eslint/no-explicit-any
}

/** Последната заявка за този идентификатор (или null). */
export async function poslednaZayavka(
  cadnum: string,
): Promise<TejestiZayavka | null> {
  await requireAdmin();
  if (!ID_RE.test(cadnum)) return null;
  const t = await tablica();
  const { data } = await t
    .select("id,cadnum,status,rezultat,created_at,gotovo_at")
    .eq("cadnum", cadnum)
    .order("created_at", { ascending: false })
    .limit(1);
  return ((data as TejestiZayavka[] | null) ?? [])[0] ?? null;
}

/** Нова заявка за проверка на тежести. Ако вече чака една, връща нея. */
export async function zayaviProverka(cadnum: string): Promise<TejestiZayavka> {
  await requireAdmin();
  if (!ID_RE.test(cadnum)) throw new Error("Невалиден идентификатор.");
  const sega = await poslednaZayavka(cadnum);
  if (sega?.status === "chaka" || sega?.status === "v_proces") return sega;
  const t = await tablica();
  const { data, error } = await t
    .insert({ cadnum })
    .select("id,cadnum,status,rezultat,created_at,gotovo_at")
    .single();
  if (error) throw new Error(`Грешка: ${error.message}`);
  return data as TejestiZayavka;
}
