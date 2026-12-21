import type { Metadata } from "next";
import { PLASHTANIYA_SPRENI } from "@/lib/abonament-cena";
import { SUPPORT_EMAIL } from "@/lib/listing-labels";
import { MahniKontaktForma } from "@/components/mahni-kontakt-forma";

export const metadata: Metadata = {
  title: "Махнете контакта ми",
  description:
    "Собственик си и не искаш телефонът ти да се показва в imotpoint.com? Пиши ни тук.",
  alternates: { canonical: "/mahnete-kontakta-mi" },
};

export default function MahneteKontaktaMiPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-12">
      <h1 className="text-3xl font-semibold text-slate-900">
        Махнете контакта ми
      </h1>
      <p className="mt-3 text-slate-700">
        Телефонът и името на собственика се показват само на{" "}
        {PLASHTANIYA_SPRENI
          ? "регистрирани потребители"
          : "потребители с платен абонамент"}
        , за да могат да го потърсят за обявата. Ако си
        собственик и не искаш контактът ти да се вижда, попълни формата. Ще
        го махнем до 3 работни дни.
      </p>
      <p className="mt-2 text-sm text-slate-500">
        Ако имаш профил, можеш и сам да свалиш обявата от „Моите обяви“.
      </p>
      <div className="mt-8">
        <MahniKontaktForma />
      </div>
      <p className="mt-8 text-sm text-slate-500">
        Можеш да пишеш и на{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="underline">
          {SUPPORT_EMAIL}
        </a>
        .
      </p>
    </div>
  );
}
