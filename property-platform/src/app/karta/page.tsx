import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { danniZaPublichnataKarta, tarsyatZaKartata } from "@/lib/admin-karta";
import { AdminKarta } from "@/components/admin-karta/karta";
import { Tur } from "@/components/tur";

export const metadata: Metadata = {
  title: "Карта на имотите",
  description:
    "Обяви за продажба и наем на картата на България, по области, градове и квартали. Парцели от кадастъра и ток наблизо.",
  alternates: { canonical: "/karta" },
};

// Картата е за регистрираните (там е пълният достъп). Данните идват от
// кеша (10 минути), затова отварянето не натоварва базата.
export default async function KartaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="font-display text-3xl text-brand-900">Карта на имотите</h1>
        <p className="mt-4 text-slate-600">
          Всички обяви на картата на България, по градове и квартали. Като приближиш, виждаш парцелите от кадастъра
          и колко далеч е токът.
        </p>
        <p className="mt-3 font-semibold text-brand-900">Картата е за регистрирани потребители. Регистрацията е безплатна.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/register" className="rounded-full bg-brand-900 px-6 py-3 font-semibold text-white">
            Регистрирай се безплатно
          </Link>
          <Link href="/login" className="rounded-full border border-slate-300 px-6 py-3 font-semibold text-brand-900">
            Вход
          </Link>
        </div>
      </div>
    );
  }

  const [danni, tarsyat] = await Promise.all([danniZaPublichnataKarta(), tarsyatZaKartata()]);
  return (
    <>
      <AdminKarta
        danni={danni}
        kluch={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null}
        admin={false}
        tarsyat={tarsyat}
      />
      <Tur id="karta" />
    </>
  );
}
