"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { eAktiven, moyatAbonament } from "@/lib/abonament";
import {
  PLASHTANIYA_SPRENI,
  PLASHTANIYA_SPRENI_TEKST,
} from "@/lib/abonament-cena";
import { SAGLASIE_TEKST, SAGLASIE_VERSIYA } from "@/lib/abonament-tekst";
import { adresNaSaita, getStripe } from "@/lib/stripe";
import { safeNext } from "@/lib/phone";
import { zapishiStapka } from "@/lib/funiya-server";
import { UUID_RE } from "@/lib/funiya";

export type SastoyanieAbonament = { error: string } | null;

const NE_E_VKLYUCHENO =
  "Плащането още не е включено. Опитай отново по-късно.";

/** Клиентът в Stripe за профила: взима записания или прави нов. */
async function stripeKlient(
  userId: string,
  email: string | undefined,
): Promise<string | null> {
  const stripe = getStripe();
  const admin = createAdminClient();
  if (!stripe || !admin) return null;

  const { data: profil } = await admin
    .from("profiles")
    .select("name, stripe_customer_id")
    .eq("id", userId)
    .single();

  if (profil?.stripe_customer_id) {
    try {
      const c = await stripe.customers.retrieve(profil.stripe_customer_id);
      if (!c.deleted) return c.id;
    } catch {
      // Клиентът е от другия режим (тестов/истински) или е изтрит.
    }
  }

  const customer = await stripe.customers.create({
    email,
    name: profil?.name ?? undefined,
    metadata: { user_id: userId },
  });
  await admin
    .from("profiles")
    .update({ stripe_customer_id: customer.id })
    .eq("id", userId);
  return customer.id;
}

/**
 * „Абонирай се“: изисква вход и отметката за съгласие, записва съгласието
 * и пренасочва към плащането в Stripe.
 */
export async function zapochniAbonament(
  _prev: SastoyanieAbonament,
  formData: FormData,
): Promise<SastoyanieAbonament> {
  // Плащанията са спрени: нищо не стига до Stripe.
  if (PLASHTANIYA_SPRENI) return { error: PLASHTANIYA_SPRENI_TEKST };

  const sled = safeNext(String(formData.get("sled") ?? "/moyat-abonament"));
  const posetitelRaw = String(formData.get("posetitel") ?? "");
  const posetitel = UUID_RE.test(posetitelRaw) ? posetitelRaw : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect(
      `/login?redirectTo=${encodeURIComponent(`/abonament?sled=${encodeURIComponent(sled)}`)}`,
    );
  }

  if (formData.get("saglasie") !== "da") {
    return { error: "Отбележи съгласието, за да продължиш." };
  }

  const stripe = getStripe();
  const priceId = process.env.STRIPE_PRICE_ID;
  const admin = createAdminClient();
  if (!stripe || !priceId || !admin) return { error: NE_E_VKLYUCHENO };

  if (eAktiven(await moyatAbonament(supabase, user.id))) {
    redirect("/moyat-abonament");
  }

  let url: string | null = null;
  try {
    const customerId = await stripeKlient(user.id, user.email);
    if (!customerId) return { error: NE_E_VKLYUCHENO };

    const { data: saglasie, error: greshkaSaglasie } = await admin
      .from("abonament_saglasie")
      .insert({
        user_id: user.id,
        tekst: SAGLASIE_TEKST,
        versiya: SAGLASIE_VERSIYA,
      })
      .select("id, koga")
      .single();
    if (greshkaSaglasie || !saglasie) {
      console.error("abonament_saglasie", greshkaSaglasie?.message);
      return { error: "Не успяхме да запишем съгласието. Опитай отново." };
    }

    // Купонът за първия месец е само за първия абонамент на профила.
    const { count: predishni } = await admin
      .from("subscriptions")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    const kupon =
      predishni === 0 ? process.env.STRIPE_FIRST_MONTH_COUPON_ID : undefined;

    const baza = await adresNaSaita();
    const session = await stripe.checkout.sessions.create({
      mode: "subscription",
      customer: customerId,
      client_reference_id: user.id,
      line_items: [{ price: priceId, quantity: 1 }],
      locale: "bg",
      // Първият месец е с купон (59,90 € − 30 € = 29,90 €). Stripe не
      // приема `discounts` заедно с `allow_promotion_codes`, а без купон
      // промо кодовете остават изключени.
      ...(kupon
        ? { discounts: [{ coupon: kupon }] }
        : { allow_promotion_codes: false }),
      metadata: {
        user_id: user.id,
        saglasie_id: saglasie.id,
        saglasie_koga: saglasie.koga,
        // За пътя към абонамента: уебхукът записва „платил“/„изтекло“ на
        // същия браузър.
        ...(posetitel && { posetitel }),
      },
      // Оставеното плащане изтича след час (най-малкото позволено е 30
      // мин.) и уебхукът го записва като „оставил плащането“.
      expires_at: Math.floor(Date.now() / 1000) + 60 * 60,
      subscription_data: { metadata: { user_id: user.id } },
      success_url: `${baza}/moyat-abonament?plateno=1&sled=${encodeURIComponent(sled)}`,
      cancel_url: `${baza}/abonament?otkaz=1&sled=${encodeURIComponent(sled)}`,
    });

    await admin
      .from("abonament_saglasie")
      .update({ checkout_session_id: session.id })
      .eq("id", saglasie.id);
    // Админът не се брои в пътя към абонамента.
    const { data: azAdmin } = await admin
      .from("profiles")
      .select("is_admin")
      .eq("id", user.id)
      .maybeSingle();
    if (!azAdmin?.is_admin) {
      await zapishiStapka(
        {
          stapka: "natisna_plati",
          posetitel,
          user_id: user.id,
          checkout_session_id: session.id,
        },
        admin,
      );
    }
    url = session.url;
  } catch (err) {
    console.error("zapochniAbonament", err);
    return { error: "Плащането не тръгна. Опитай отново след малко." };
  }

  if (!url) return { error: "Плащането не тръгна. Опитай отново след малко." };
  redirect(url);
}

/**
 * Отваря портала на Stripe (карта, фактури, спиране). С `cel=spirane` от
 * екрана „Сигурен ли си?“ отива направо на стъпката за спиране.
 */
export async function otvoriPortal(formData?: FormData): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirectTo=/moyat-abonament");

  const stripe = getStripe();
  const admin = createAdminClient();
  if (!stripe || !admin) redirect("/moyat-abonament?greshka=portal");

  const { data: profil } = await admin
    .from("profiles")
    .select("stripe_customer_id")
    .eq("id", user.id)
    .single();
  if (!profil?.stripe_customer_id) redirect("/abonament");

  const vrashtane = `${await adresNaSaita()}/moyat-abonament`;

  // Ако иска да спре — абонаментът му в Stripe, за директната стъпка.
  let zaSpirane: string | null = null;
  if (formData?.get("cel") === "spirane") {
    const { data: abonament } = await admin
      .from("subscriptions")
      .select("stripe_subscription_id")
      .eq("user_id", user.id)
      .in("status", ["active", "trialing", "past_due"])
      .order("current_period_end", { ascending: false, nullsFirst: false })
      .limit(1)
      .maybeSingle();
    zaSpirane = abonament?.stripe_subscription_id ?? null;
  }

  let url: string;
  try {
    const portal = await stripe.billingPortal.sessions.create({
      customer: profil.stripe_customer_id,
      return_url: vrashtane,
      locale: "bg",
      ...(zaSpirane && {
        flow_data: {
          type: "subscription_cancel",
          subscription_cancel: { subscription: zaSpirane },
          after_completion: {
            type: "redirect",
            redirect: { return_url: `${vrashtane}?spryan=1` },
          },
        },
      }),
    });
    url = portal.url;
  } catch (err) {
    console.error("otvoriPortal", err);
    redirect("/moyat-abonament?greshka=portal");
  }
  redirect(url);
}
