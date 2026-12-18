import type { Metadata } from "next";
import { PLASHTANIYA_SPRENI } from "@/lib/abonament-cena";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  STATUS_NA_ABONAMENT,
  eAktiven,
  moyatAbonament,
} from "@/lib/abonament";
import { otvoriPortal } from "@/lib/actions/abonament";
import { safeNext } from "@/lib/phone";
import { ABONAMENT_CENA, getStripe } from "@/lib/stripe";

export const metadata: Metadata = {
  title: "Моят абонамент",
  robots: { index: false, follow: false },
};

function data(iso: string) {
  return new Date(iso).toLocaleDateString("bg-BG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Sofia",
  });
}

export default async function MoyatAbonamentPage({
  searchParams,
}: {
  searchParams: Promise<{
    plateno?: string;
    sled?: string;
    greshka?: string;
    spirane?: string;
    spryan?: string;
  }>;
}) {
  const { plateno, sled, greshka, spirane, spryan } = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login?redirectTo=/moyat-abonament");

  const abonament = await moyatAbonament(supabase, user.id);
  const aktiven = eAktiven(abonament);
  const cena = await cenaNaAbonamenta(abonament?.stripe_price_id ?? null);
  const nazad = sled ? safeNext(sled) : null;
  // Може да спре: активен и още не е спрян.
  const mozheDaSpre = aktiven && !abonament?.cancel_at_period_end;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-semibold text-slate-900">Моят абонамент</h1>

      {plateno === "1" && aktiven && (
        <p className="mt-6 rounded-lg bg-emerald-50 p-4 text-emerald-800">
          Благодарим! Абонаментът е активен и вече виждаш контактите във
          всички обяви.
          {nazad && nazad !== "/moyat-abonament" && (
            <>
              {" "}
              <Link href={nazad} className="font-medium underline">
                Обратно към обявата
              </Link>
            </>
          )}
        </p>
      )}
      {plateno === "1" && !aktiven && (
        <p className="mt-6 rounded-lg bg-amber-50 p-4 text-amber-800">
          Плащането се обработва. Обикновено отнема няколко секунди —{" "}
          <Link
            href={`/moyat-abonament?plateno=1${nazad ? `&sled=${encodeURIComponent(nazad)}` : ""}`}
            className="font-medium underline"
          >
            обнови страницата
          </Link>
          .
        </p>
      )}
      {spryan === "1" && (
        <p className="mt-6 rounded-lg bg-slate-50 p-4 text-slate-700">
          Абонаментът е спрян. Няма да таксуваме повече, а достъпът остава до
          края на платения месец.
        </p>
      )}
      {greshka === "portal" && (
        <p className="mt-6 rounded-lg bg-red-50 p-4 text-red-800">
          Не успяхме да отворим управлението на абонамента. Опитай отново след
          малко.
        </p>
      )}

      <div className="mt-8 rounded-2xl border border-slate-200 p-6">
        {abonament ? (
          <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                Състояние
              </dt>
              <dd
                className={`font-medium ${aktiven ? "text-emerald-700" : "text-slate-900"}`}
              >
                {aktiven
                  ? abonament.cancel_at_period_end
                    ? "Активен до края на периода"
                    : (STATUS_NA_ABONAMENT[abonament.status] ?? "Активен")
                  : abonament.status === "active" ||
                      abonament.status === "trialing"
                    ? "Изтекъл"
                    : (STATUS_NA_ABONAMENT[abonament.status] ??
                      abonament.status)}
              </dd>
            </div>
            <div>
              <dt className="text-xs uppercase tracking-wide text-slate-400">
                Цена
              </dt>
              <dd className="font-medium text-slate-900">
                {cena} / месец
              </dd>
            </div>
            {abonament.current_period_end && (
              <div>
                <dt className="text-xs uppercase tracking-wide text-slate-400">
                  {abonament.cancel_at_period_end || !aktiven
                    ? "Достъп до"
                    : "Следващо подновяване"}
                </dt>
                <dd className="font-medium text-slate-900">
                  {data(abonament.current_period_end)}
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="text-slate-700">Нямаш абонамент.</p>
        )}

        {spirane === "1" && mozheDaSpre ? (
          <div className="mt-6 rounded-xl bg-amber-50 p-5">
            <p className="font-medium text-slate-900">Сигурен ли си?</p>
            <p className="mt-1 text-slate-700">
              Ще загубиш достъп до контактите на собствениците във всички
              обяви.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <Link
                href="/moyat-abonament"
                className="rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700"
              >
                Оставам
              </Link>
              <form action={otvoriPortal}>
                <input type="hidden" name="cel" value="spirane" />
                <button
                  type="submit"
                  className="text-sm font-medium text-slate-600 underline underline-offset-2 hover:text-slate-900"
                >
                  Продължи към спиране
                </button>
              </form>
            </div>
          </div>
        ) : (
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {abonament && (
              <form action={otvoriPortal}>
                <button
                  type="submit"
                  className="rounded-lg border border-slate-300 px-5 py-2.5 font-medium text-slate-900 hover:border-slate-500"
                >
                  Управление на абонамента
                </button>
              </form>
            )}
            {!aktiven && !PLASHTANIYA_SPRENI && (
              <Link
                href="/abonament"
                className="rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700"
              >
                {abonament ? "Абонирай се отново" : "Абонирай се"}
              </Link>
            )}
            {mozheDaSpre && (
              <Link
                href="/moyat-abonament?spirane=1"
                className="text-sm text-slate-500 underline underline-offset-2 hover:text-slate-900"
              >
                Спри абонамента
              </Link>
            )}
          </div>
        )}
        {abonament && (
          <p className="mt-4 text-sm text-slate-500">
            От „Управление на абонамента“ сменяш картата и сваляш фактурите.
            При спиране достъпът остава до края на платения месец.
          </p>
        )}
      </div>
    </div>
  );
}

/**
 * Цената, на която е точно този абонамент (старите са на 29,90 €, новите
 * на 59,90 €). Чете се от Stripe; при грешка — редовната цена от сайта.
 */
async function cenaNaAbonamenta(priceId: string | null) {
  const stripe = getStripe();
  if (!stripe || !priceId) return ABONAMENT_CENA;
  try {
    const price = await stripe.prices.retrieve(priceId);
    if (price.unit_amount == null) return ABONAMENT_CENA;
    return `${(price.unit_amount / 100).toLocaleString("bg-BG", {
      minimumFractionDigits: price.unit_amount % 100 ? 2 : 0,
      maximumFractionDigits: 2,
    })} €`;
  } catch {
    return ABONAMENT_CENA;
  }
}
