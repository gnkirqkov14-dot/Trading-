import type { Metadata } from "next";
import Link from "next/link";
import { getProfile } from "@/lib/supabase/dal";
import { TarseneForma } from "@/components/tarsene-forma";

export const metadata: Metadata = { title: "Публикувай какво търсиш" };

export default async function NovoTarsenePage() {
  const profile = await getProfile();

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/tarsya-imot" className="text-sm text-slate-500 hover:underline">
        ← Търся имот
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Какъв имот търсиш?</h1>
      <p className="mt-2 text-slate-600">
        Собственици, които имат такъв имот, ще ти пишат през сайта. Търсенето
        стои 60 дни и можеш да го подновиш или затвориш по всяко време.
      </p>

      {!profile?.phone ? (
        <div className="mt-8 rounded-2xl border border-amber-200 bg-amber-50 p-6">
          <p className="font-semibold text-amber-900">
            Първо добави телефон в профила си.
          </p>
          <p className="mt-1 text-sm text-amber-800">
            Така собствениците, които имат подходящ имот, ще могат да се свържат с теб.
          </p>
          <Link
            href="/dashboard/profile?telefon=1&next=/tarsya-imot/novo"
            className="mt-4 inline-block rounded-full bg-slate-900 px-5 py-2.5 font-bold text-white hover:bg-slate-700"
          >
            Добави телефон
          </Link>
        </div>
      ) : (
        <div className="mt-8">
          <TarseneForma />
        </div>
      )}
    </div>
  );
}
