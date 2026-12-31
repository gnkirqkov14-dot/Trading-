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
  greshka: string | null;
};

const ID_RE = /^\d{5}(\.\d{1,4}){2,4}$/;

// Таблицата не е в ръчно писаните типове, затова заявките са без типизация.
async function tablica() {
  const supabase = await createClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = supabase as unknown as { from: (t: string) => any };
  return db.from("tejesti_zayavki");
}

/** Последната заявка за този идентификатор (или null). */
export async function poslednaZayavka(
  cadnum: string,
): Promise<TejestiZayavka | null> {
  await requireAdmin();
  if (!ID_RE.test(cadnum)) return null;
  const t = await tablica();
  const { data } = await t
    .select("id,cadnum,status,rezultat,created_at,gotovo_at,greshka")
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
    .select("id,cadnum,status,rezultat,created_at,gotovo_at,greshka")
    .single();
  if (error) throw new Error(`Грешка: ${error.message}`);
  return data as TejestiZayavka;
}

/** Ръчно одобрение: админът записва (или потвърждава) крайното резюме. */
export async function odobriRezultat(
  id: string,
  rezultat: string,
): Promise<TejestiZayavka> {
  await requireAdmin();
  const tekst = rezultat.trim();
  if (!tekst) throw new Error("Резюмето е празно.");
  if (tekst.length > 4000) throw new Error("Резюмето е твърде дълго.");
  const t = await tablica();
  const { data, error } = await t
    .update({
      status: "gotovo",
      rezultat: tekst,
      greshka: null,
      gotovo_at: new Date().toISOString(),
    })
    .eq("id", id)
    .select("id,cadnum,status,rezultat,created_at,gotovo_at,greshka")
    .single();
  if (error) throw new Error(`Грешка: ${error.message}`);
  return data as TejestiZayavka;
}
