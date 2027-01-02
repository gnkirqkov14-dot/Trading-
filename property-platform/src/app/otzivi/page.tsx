import type { Metadata } from "next";
import { getPublichniOtzivi } from "@/lib/otzivi-server";
import { OtziviSekciya } from "@/components/otzivi/otzivi-sekciya";
import { OstaviOtzivButon } from "@/components/otzivi/otziv-forma";

export const metadata: Metadata = {
  title: "Отзиви от потребители",
  description:
    "Какво казват собственици и купувачи, които ползват imotpoint — обяви за имоти директно от собственик, без посредници.",
  alternates: { canonical: "/otzivi" },
};

export default async function OtziviPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const params = await searchParams;
  const danni = await getPublichniOtzivi(100, params["primerni-otzivi"] === "1");

  return (
    <div className="flex flex-1 flex-col">
      {danni.otzivi.length > 0 ? (
        <OtziviSekciya danni={danni} primerni={danni.primerni} vsichkiLink={false} />
      ) : (
        <section className="mx-auto max-w-xl px-4 py-16 text-center">
          <h1 className="font-display text-3xl font-semibold text-slate-900">
            Отзиви от потребители
          </h1>
          <p className="mt-3 text-slate-600">
            Още събираме първите отзиви. Ползвал ли си imotpoint? Кажи ни как беше и какво
            да подобрим.
          </p>
          <OstaviOtzivButon className="mt-6 rounded-full bg-[#2DBA88] px-6 py-3 text-base font-bold text-white hover:bg-[#25a578]" />
        </section>
      )}
    </div>
  );
}
