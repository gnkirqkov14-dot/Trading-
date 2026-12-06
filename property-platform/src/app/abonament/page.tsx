import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { eAktiven, moyatAbonament } from "@/lib/abonament";
import { SAGLASIE_TEKST, TARGOVETS } from "@/lib/abonament-tekst";
import { SUPPORT_EMAIL } from "@/lib/listing-labels";
import { ABONAMENT_CENA, stripeVklyuchen } from "@/lib/stripe";
import { safeNext } from "@/lib/phone";
import { AbonamentForma } from "@/components/abonament-forma";

export const metadata: Metadata = {
  title: "Абонамент",
  description: `Достъп до телефона и името на собственика във всички обяви — ${ABONAMENT_CENA} на месец.`,
  alternates: { canonical: "/abonament" },
};

export default async function AbonamentPage({
  searchParams,
}: {
  searchParams: Promise<{ sled?: string; otkaz?: string }>;
}) {
  const { sled: sledParam, otkaz } = await searchParams;
  const sled = sledParam ? safeNext(sledParam) : "/listings";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const aktiven = user
    ? eAktiven(await moyatAbonament(supabase, user.id))
    : false;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-semibold text-slate-900">
        Абонамент ImotPoint
      </h1>
      <p className="mt-3 text-slate-700">
        Разглеждането на обявите е безплатно. С абонамента виждаш{" "}
        <strong>телефона и името на собственика</strong> във всички обяви и
        се свързваш директно, без посредник.
      </p>

      <div className="mt-8 rounded-2xl border border-slate-200 p-6">
        <p className="text-4xl font-bold text-slate-900">
          {ABONAMENT_CENA}
          <span className="text-lg font-normal text-slate-500"> / месец</span>
        </p>
        <ul className="mt-4 flex list-disc flex-col gap-1.5 pl-5 text-slate-700">
          <li>Телефон и име на собственика във всички обяви</li>
          <li>Подновява се автоматично всеки месец</li>
          <li>Спираш по всяко време от „Моят абонамент“</li>
        </ul>

        <div className="mt-6">
          {otkaz === "1" && !aktiven && (
            <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
              Плащането беше прекъснато. Нищо не е таксувано.
            </p>
          )}
          {aktiven ? (
            <div className="flex flex-col gap-3">
              <p className="font-medium text-emerald-700">
                Абонаментът ти е активен.
              </p>
              <Link
                href="/moyat-abonament"
                className="self-start rounded-lg bg-slate-900 px-5 py-2.5 font-medium text-white hover:bg-slate-700"
              >
                Моят абонамент
              </Link>
            </div>
          ) : !stripeVklyuchen() ? (
            <p className="text-slate-500">
              Плащането скоро ще бъде включено.
            </p>
          ) : (
            <>
              {!user && (
                <p className="mb-4 text-sm text-slate-600">
                  Нужен е профил.{" "}
                  <Link
                    href={`/login?redirectTo=${encodeURIComponent(`/abonament?sled=${encodeURIComponent(sled)}`)}`}
                    className="font-medium underline"
                  >
                    Влез
                  </Link>{" "}
                  или{" "}
                  <Link href="/register" className="font-medium underline">
                    се регистрирай
                  </Link>{" "}
                  безплатно.
                </p>
              )}
              <AbonamentForma
                saglasieTekst={SAGLASIE_TEKST}
                sled={sled}
              />
            </>
          )}
        </div>
      </div>

      <p className="mt-6 text-xs text-slate-500">
        {TARGOVETS.ime}, ЕИК {TARGOVETS.eik},{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">
          {SUPPORT_EMAIL}
        </a>
      </p>
    </div>
  );
}
