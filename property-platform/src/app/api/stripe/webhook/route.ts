import type Stripe from "stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { getStripe } from "@/lib/stripe";
import { eAktiven } from "@/lib/abonament";
import { zapishiStapka } from "@/lib/funiya-server";

/**
 * Уебхук на Stripe. Stripe праща тук събитията за абонаментите; ние
 * записваме състоянието в `subscriptions` и в профила.
 *
 * - Подписът се проверява със STRIPE_WEBHOOK_SECRET върху суровото тяло.
 * - Всяко събитие се обработва веднъж (`stripe_events`). Самата обработка
 *   винаги чете абонамента наново от Stripe, затова и повторение, и
 *   разбъркан ред на събитията дават същия краен резултат.
 */

const SABITIYA = new Set([
  "checkout.session.completed",
  "customer.subscription.updated",
  "customer.subscription.deleted",
  "invoice.payment_failed",
  // Само за пътя към абонамента (abonament_stapki).
  "checkout.session.expired",
  "payment_intent.payment_failed",
]);

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

function idNa(x: string | { id: string } | null | undefined) {
  if (!x) return null;
  return typeof x === "string" ? x : x.id;
}

/** Профилът по клиента в Stripe (за събитията без user_id). */
async function profilPoKlient(admin: Admin, customer: unknown) {
  const customerId = idNa(customer as string | { id: string } | null);
  if (!customerId) return null;
  const { data } = await admin
    .from("profiles")
    .select("id, is_admin")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return data;
}

/**
 * Стъпка от пътя към абонамента за плащане в Checkout. Админът не се
 * брои. Не хвърля грешка — броенето не пречи на абонамента.
 */
async function stapkaZaSesiya(
  admin: Admin,
  session: Stripe.Checkout.Session,
  stapka: "platil" | "iztekla_bez_plashtane",
) {
  if (session.mode !== "subscription") return;
  const userId =
    session.client_reference_id ?? session.metadata?.user_id ?? null;
  if (userId) {
    const { data } = await admin
      .from("profiles")
      .select("is_admin")
      .eq("id", userId)
      .maybeSingle();
    if (data?.is_admin) return;
  }
  await zapishiStapka(
    {
      stapka,
      posetitel: session.metadata?.posetitel ?? null,
      user_id: userId,
      checkout_session_id: session.id,
    },
    admin,
  );
}

/** Краят на платения период: при новите версии на API-то стои по артикулите. */
function kraiNaPerioda(sub: Stripe.Subscription): number | null {
  const kraishta = sub.items.data
    .map((item) => item.current_period_end)
    .filter((n): n is number => typeof n === "number");
  if (kraishta.length > 0) return Math.max(...kraishta);
  const star = (sub as unknown as { current_period_end?: number })
    .current_period_end;
  return typeof star === "number" ? star : null;
}

async function potrebitelZa(
  admin: Admin,
  sub: Stripe.Subscription,
  rezerven: string | null,
): Promise<string | null> {
  const otMeta = sub.metadata?.user_id;
  if (otMeta) return otMeta;
  if (rezerven) return rezerven;
  const customerId = idNa(sub.customer);
  if (!customerId) return null;
  const { data } = await admin
    .from("profiles")
    .select("id")
    .eq("stripe_customer_id", customerId)
    .maybeSingle();
  return data?.id ?? null;
}

async function zapishiAbonament(
  stripe: Stripe,
  admin: Admin,
  subscriptionId: string,
  rezervenUser: string | null,
) {
  const sub = await stripe.subscriptions.retrieve(subscriptionId);
  const userId = await potrebitelZa(admin, sub, rezervenUser);
  if (!userId) {
    throw new Error(`Няма потребител за абонамент ${sub.id}`);
  }

  // Новият портал на Stripe спира с `cancel_at` (дата), а не с
  // `cancel_at_period_end` — и двете значат „спрян, активен до…“.
  const spryan = sub.cancel_at_period_end || sub.cancel_at != null;
  const kraiNaPeriod = kraiNaPerioda(sub);
  const krai =
    sub.cancel_at != null && kraiNaPeriod != null
      ? Math.min(sub.cancel_at, kraiNaPeriod)
      : (kraiNaPeriod ?? sub.cancel_at ?? null);
  const kraiIso = krai ? new Date(krai * 1000).toISOString() : null;
  const customerId = idNa(sub.customer);

  const { error } = await admin.from("subscriptions").upsert(
    {
      user_id: userId,
      plan: "pro",
      status: sub.status,
      current_period_end: kraiIso,
      stripe_subscription_id: sub.id,
      stripe_customer_id: customerId,
      stripe_price_id: sub.items.data[0]?.price.id ?? null,
      cancel_at_period_end: spryan,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "stripe_subscription_id" },
  );
  if (error) throw new Error(`subscriptions: ${error.message}`);

  // Профилът: ако клиентът още няма записан Stripe клиент (напр. платил е
  // от друг път), го записваме, за да работи порталът.
  if (customerId) {
    await admin
      .from("profiles")
      .update({ stripe_customer_id: customerId })
      .eq("id", userId)
      .is("stripe_customer_id", null);
  }

  // Старите полета в профила се държат в синхрон (виждат се в /admin).
  // От самия абонамент, не от ima_aktiven_abonament(): докато плащанията
  // са спрени, тя пуска всеки влязъл.
  const aktiven = eAktiven({
    status: sub.status,
    current_period_end: kraiIso,
    cancel_at_period_end: spryan,
  });
  const { error: greshkaProfil } = await admin
    .from("profiles")
    .update({
      subscription_plan: aktiven ? "pro" : "basic",
      subscription_expires_at: kraiIso,
    })
    .eq("id", userId);
  if (greshkaProfil) throw new Error(`profiles: ${greshkaProfil.message}`);
}

export async function POST(request: Request) {
  const stripe = getStripe();
  const admin = createAdminClient();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !admin || !secret) {
    return new Response("Не е настроено", { status: 503 });
  }

  const podpis = request.headers.get("stripe-signature");
  if (!podpis) return new Response("Липсва подпис", { status: 400 });

  const tyalo = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(tyalo, podpis, secret);
  } catch {
    return new Response("Грешен подпис", { status: 400 });
  }

  if (!SABITIYA.has(event.type)) {
    return Response.json({ received: true, ignored: true });
  }

  const { data: vecheVideno } = await admin
    .from("stripe_events")
    .select("id")
    .eq("id", event.id)
    .maybeSingle();
  if (vecheVideno) return Response.json({ received: true, duplicate: true });

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object as Stripe.Checkout.Session;
        const subId = idNa(session.subscription);
        if (session.mode === "subscription" && subId) {
          await zapishiAbonament(
            stripe,
            admin,
            subId,
            session.client_reference_id ?? session.metadata?.user_id ?? null,
          );
        }
        await stapkaZaSesiya(admin, session, "platil");
        break;
      }
      case "checkout.session.expired": {
        const session = event.data.object as Stripe.Checkout.Session;
        await stapkaZaSesiya(admin, session, "iztekla_bez_plashtane");
        break;
      }
      case "payment_intent.payment_failed": {
        // Отказана карта в Checkout. Броим само наши клиенти.
        const pi = event.data.object as Stripe.PaymentIntent;
        const profil = await profilPoKlient(admin, pi.customer);
        if (profil && !profil.is_admin) {
          await zapishiStapka(
            { stapka: "otkazana_karta", user_id: profil.id },
            admin,
          );
        }
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        await zapishiAbonament(stripe, admin, sub.id, null);
        break;
      }
      case "invoice.payment_failed": {
        const invoice = event.data.object as Stripe.Invoice;
        const subId = idNa(
          invoice.parent?.subscription_details?.subscription ?? null,
        );
        if (subId) await zapishiAbonament(stripe, admin, subId, null);
        // Първото плащане на нов абонамент → отказана карта в пътя.
        if (invoice.billing_reason === "subscription_create") {
          const profil = await profilPoKlient(admin, invoice.customer);
          if (profil && !profil.is_admin) {
            await zapishiStapka(
              { stapka: "otkazana_karta", user_id: profil.id },
              admin,
            );
          }
        }
        break;
      }
    }
  } catch (err) {
    console.error("stripe webhook", event.type, event.id, err);
    // 500 → Stripe ще опита отново по-късно.
    return new Response("Грешка при обработката", { status: 500 });
  }

  await admin
    .from("stripe_events")
    .upsert({ id: event.id, type: event.type }, { onConflict: "id" });

  return Response.json({ received: true });
}
