import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { eAktiven, moyatAbonament } from "@/lib/abonament";
import { AbonamentOferta } from "@/components/abonament-oferta";
import {
  ABONAMENT_CENA,
  ABONAMENT_PARVI_MESEC,
  stripeVklyuchen,
} from "@/lib/stripe";
import { safeNext } from "@/lib/phone";
import { AbonamentForma } from "@/components/abonament-forma";
import {
  PLASHTANIYA_SPRENI,
  PLASHTANIYA_SPRENI_TEKST,
} from "@/lib/abonament-cena";

export const metadata: Metadata = {
  title: "Абонамент",
  description: `Достъп до телефона и името на собственика във всички обяви — ${ABONAMENT_PARVI_MESEC} първия месец, след това ${ABONAMENT_CENA} на месец.`,
  alternates: { canonical: "/abonament" },
};

export default async function AbonamentPage({
  searchParams,
}: {
  searchParams: Promise<{ sled?: string; otkaz?: string }>;
}) {
  // Плащанията са спрени: страницата я няма, връща към обявите.
  if (PLASHTANIYA_SPRENI) redirect("/listings");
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
{!PLASHTANIYA_SPRENI && <AbonamentOferta golyama />}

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
          ) : PLASHTANIYA_SPRENI ? (
            <p className="text-slate-600">{PLASHTANIYA_SPRENI_TEKST}</p>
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
              <AbonamentForma sled={sled} lognat={Boolean(user)} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
