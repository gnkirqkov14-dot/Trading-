"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getAuthedUser } from "@/lib/supabase/dal";
import {
  sendAdminNovoPredlozhenie,
  sendNovoPredlozhenie,
  sendOtgovorNaPredlozhenie,
} from "@/lib/email";

// Правилата (вход, телефон, активна обява, лимит на ден) са в базата —
// RPC-тата връщат текст на български, който показваме направо.
function grashka(msg: string, inache: string) {
  return new Error(/[а-я]/i.test(msg) ? msg : inache);
}

/** „85 000“, „85.000“, „85000 €“ -> 85000. */
function procheti(cena: string | number) {
  if (typeof cena === "number") return cena;
  const chisto = cena.replace(/[\s.\u00a0€]/g, "").replace(",", ".");
  return Number(chisto);
}

export async function predlozhiCena(input: {
  listingId: string;
  cena: string | number;
  zabelezhka: string;
}) {
  const user = await getAuthedUser();
  const cena = procheti(input.cena);
  if (!Number.isFinite(cena) || cena <= 0) {
    throw new Error("Напиши цена в евро.");
  }
  const zabelezhka = input.zabelezhka.trim().slice(0, 500) || null;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("predlozhi_cena", {
    p_listing: input.listingId,
    p_cena: Math.round(cena),
    p_zabelezhka: zabelezhka,
  });
  if (error || !data) {
    throw grashka(error?.message ?? "", "Предложението не беше изпратено. Опитай пак.");
  }

  // Писмо до собственика (или до админа по внесените обяви) — след
  // отговора, за да не чака купувачът Resend.
  after(async () => {
    const admin = createAdminClient();
    if (!admin) return;
    const [{ data: obyava }, { data: sobstvenik }, { data: kupuvach }] =
      await Promise.all([
        admin
          .from("listings")
          .select("title, price")
          .eq("id", input.listingId)
          .maybeSingle(),
        admin
          .from("profiles")
          .select("email, name, phone")
          .eq("id", data.sobstvenik)
          .maybeSingle(),
        admin
          .from("profiles")
          .select("name, phone")
          .eq("id", user.id)
          .maybeSingle(),
      ]);
    if (!obyava) return;
    await sendNovoPredlozhenie({
      doEmail: sobstvenik?.email ?? null,
      doIme: sobstvenik?.name ?? null,
      naAdmin: data.na_admin,
      zaglavie: obyava.title,
      listingId: input.listingId,
      cena: Math.round(cena),
      iskanaCena: obyava.price,
      zabelezhka,
      kupuvachIme: kupuvach?.name ?? null,
      kupuvachTelefon: kupuvach?.phone ?? null,
    }).catch((e) => console.error("predlozhenie email", e));
    // Известие до админа — кой на кого (по внесените писмото по-горе
    // вече е до него).
    if (!data.na_admin) {
      await sendAdminNovoPredlozhenie({
        zaglavie: obyava.title,
        listingId: input.listingId,
        cena: Math.round(cena),
        iskanaCena: obyava.price,
        zabelezhka,
        kupuvachIme: kupuvach?.name ?? null,
        kupuvachTelefon: kupuvach?.phone ?? null,
        sobstvenikIme: sobstvenik?.name ?? null,
        sobstvenikTelefon: sobstvenik?.phone ?? null,
      }).catch((e) => console.error("predlozhenie admin email", e));
    }
  });

  revalidatePath(`/listings/${input.listingId}`);
  revalidatePath("/dashboard/predlozheniya");
}

export async function otgovoriNaPredlozhenie(
  id: string,
  deystvie: "prieto" | "otkazano" | "ottegleno",
) {
  await getAuthedUser();
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("otgovori_na_predlozhenie", {
    p_id: id,
    p_deystvie: deystvie,
  });
  if (error || !data) {
    throw grashka(error?.message ?? "", "Не стана. Опитай пак.");
  }

  if (deystvie !== "ottegleno") {
    after(async () => {
      const admin = createAdminClient();
      if (!admin) return;
      const [{ data: p }, { data: red }] = await Promise.all([
        admin.from("profiles").select("email, name").eq("id", data.ot).maybeSingle(),
        admin
          .from("predlozheniya_cena")
          .select("cena, listings(title)")
          .eq("id", id)
          .maybeSingle(),
      ]);
      const r = red as unknown as { cena: number; listings: { title: string } | null } | null;
      if (!p?.email || !r) return;
      await sendOtgovorNaPredlozhenie({
        email: p.email,
        name: p.name,
        prieto: deystvie === "prieto",
        zaglavie: r.listings?.title ?? "обявата",
        listingId: data.listing,
        cena: Number(r.cena),
      }).catch((e) => console.error("otgovor email", e));
    });
  }

  revalidatePath("/dashboard/predlozheniya");
  revalidatePath(`/listings/${data.listing}`);
}

/** Настройки на профила: включва/изключва „Предложи цена“ по моите обяви. */
export async function zadaiPredlozheniya(vklyucheni: boolean) {
  await getAuthedUser();
  const supabase = await createClient();
  const { error } = await supabase.rpc("zadai_predlozheniya", {
    p_vklyucheni: vklyucheni,
  });
  if (error) throw grashka(error.message, "Не стана. Опитай пак.");
  revalidatePath("/dashboard/profile");
}
