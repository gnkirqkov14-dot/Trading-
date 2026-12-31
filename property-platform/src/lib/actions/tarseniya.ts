"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthedUser } from "@/lib/supabase/dal";
import { sendNovoPoTarsene } from "@/lib/email";
import { zaglavieNaTarsene } from "@/lib/tarseniya";
import type { ListingDealType, PropertyType } from "@/lib/types/database";

// Проверките (телефон, лимити, ключалка) са в базата. Нейните грешки са
// на български и се показват направо.
function grashka(message: string, fallback: string) {
  return new Error(/[а-я]/i.test(message) ? message : fallback);
}

function chislo(v: string | number | null | undefined) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(String(v).replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function zapaziTarsene(input: {
  id?: string | null;
  vidSdelka: ListingDealType;
  vidImot: PropertyType;
  cityId: string;
  kvartali: string[];
  budzhet: string | null;
  plosht: string | null;
  stai: string | null;
  iziskvaniya: string;
}) {
  await getAuthedUser();
  const supabase = await createClient();
  const stai = chislo(input.stai);
  const { data, error } = await supabase.rpc("zapazi_tarsene", {
    p_id: input.id ?? null,
    p_vid_sdelka: input.vidSdelka,
    p_vid_imot: input.vidImot,
    p_city: input.cityId,
    p_kvartali: input.kvartali,
    p_budzhet: chislo(input.budzhet),
    p_plosht: chislo(input.plosht),
    p_stai: stai === null ? null : Math.round(stai),
    p_iziskvaniya: input.iziskvaniya,
  });
  if (error || !data) {
    throw grashka(error?.message ?? "", "Търсенето не беше запазено. Опитай пак.");
  }
  revalidatePath("/tarsya-imot");
  return data as string;
}

export async function tarseneDeystvie(
  id: string,
  deystvie: "zatvori" | "podnovi" | "iztriy" | "skriy",
) {
  await getAuthedUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("tarsene_deystvie", {
    p_id: id,
    p_deystvie: deystvie,
  });
  if (error) throw grashka(error.message, "Не стана. Опитай пак.");
  revalidatePath("/tarsya-imot");
  revalidatePath("/tarsya-imot/moi");
  revalidatePath(`/tarsya-imot/${id}`);
}

export async function pishiPoTarsene(input: {
  tarseneId: string;
  doUserId: string | null;
  content: string;
}) {
  const user = await getAuthedUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("pishi_po_tarsene", {
    p_tarsene: input.tarseneId,
    p_do: input.doUserId,
    p_text: input.content,
  });
  if (error || !data) {
    throw grashka(error?.message ?? "", "Съобщението не беше изпратено. Опитай пак.");
  }
  const rezultat = data as { do: string; parvo: boolean };

  // Първото съобщение в разговор -> писмо до другия, иначе той няма как
  // да разбере, че някой му е предложил имот.
  if (rezultat.parvo) {
    const { data: t } = await supabase.rpc("tarsene", { p_id: input.tarseneId });
    const tarsene = t as { vid_sdelka: ListingDealType; vid_imot: PropertyType; moe: boolean } | null;
    after(async () => {
      const admin = createAdminClient();
      if (!admin || !tarsene) return;
      const { data: p } = await admin
        .from("profiles")
        .select("email, name")
        .eq("id", rezultat.do)
        .maybeSingle();
      if (!p?.email) return;
      const otKupuvacha = tarsene.moe;
      await sendNovoPoTarsene({
        email: p.email,
        name: p.name,
        zaglavie: zaglavieNaTarsene(tarsene),
        link: `/tarsya-imot/${input.tarseneId}/razgovor/${user.id}`,
        otKupuvacha,
      }).catch((e) => console.error("tarsene email", e));
    });
  }

  revalidatePath(`/tarsya-imot/${input.tarseneId}`);
  revalidatePath(`/tarsya-imot/${input.tarseneId}/razgovor/${rezultat.do}`);
  revalidatePath("/dashboard/messages");
}
