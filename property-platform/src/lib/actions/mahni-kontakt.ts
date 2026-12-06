"use server";

import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { sendMahniKontaktEmail } from "@/lib/email";

export type SastoyanieMolba = { ok: true } | { error: string } | null;

const POLE = (f: FormData, k: string, max: number) =>
  String(f.get(k) ?? "")
    .trim()
    .slice(0, max);

/** Записва молбата и праща писмо до админа. */
export async function izpratiMolbaMahniKontakt(
  _prev: SastoyanieMolba,
  formData: FormData,
): Promise<SastoyanieMolba> {
  // Скрито поле: попълват го само роботите.
  if (POLE(formData, "uebsait", 200)) return { ok: true };

  const molba = {
    ime: POLE(formData, "ime", 120),
    telefon: POLE(formData, "telefon", 40),
    email: POLE(formData, "email", 200),
    obyava: POLE(formData, "obyava", 500),
    belezhka: POLE(formData, "belezhka", 2000),
  };
  if (!/\d{6,}/.test(molba.telefon.replace(/\D/g, ""))) {
    return { error: "Напиши телефона, който искаш да махнем." };
  }
  if (molba.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(molba.email)) {
    return { error: "Имейлът не изглежда верен." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const admin = createAdminClient();
  let zapisano = false;
  if (admin) {
    const { error } = await admin
      .from("mahni_kontakt_molbi")
      .insert({ ...molba, user_id: user?.id ?? null });
    if (error) console.error("mahni_kontakt_molbi", error.message);
    else zapisano = true;
  }
  const prateno = await sendMahniKontaktEmail(molba).catch(() => false);

  if (!zapisano && !prateno) {
    return {
      error:
        "Не успяхме да приемем молбата. Пиши ни направо на имейла по-долу.",
    };
  }
  return { ok: true };
}
