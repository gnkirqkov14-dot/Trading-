import type { Metadata } from "next";
import Link from "next/link";
import { KalkulatorNasledstvo } from "@/components/polezno/kalkulator-nasledstvo";
import { SledeneZaPolzvane } from "@/components/sledene";

export const metadata: Metadata = {
  title: "Калкулатор за наследство: каква част от имота получава всеки наследник",
  description:
    "Безплатно: избери съпруг, деца, родители, братя и сестри и виж каква част от наследения имот се пада на всеки по Закона за наследството.",
  alternates: { canonical: "/polezno/kalkulator-nasledstvo" },
};

export default function KalkulatorNasledstvoPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <nav className="text-sm text-slate-500">
        <Link href="/polezno" className="hover:text-slate-900">
          Полезно
        </Link>{" "}
        › Калкулатор за наследство
      </nav>
      <h1 className="mt-3 text-3xl font-semibold text-slate-900 sm:text-4xl">
        Каква част от имота получава всеки наследник
      </h1>
      <p className="mt-3 max-w-2xl text-lg text-slate-600">
        Отговори на няколко въпроса за починалия и семейството му. Ще видиш
        дела на всеки наследник, когато няма завещание. Безплатно е и не иска
        регистрация.
      </p>
      <div className="mt-8">
        <SledeneZaPolzvane funkciya="nasledstvo">
          <KalkulatorNasledstvo />
        </SledeneZaPolzvane>
      </div>
      <p className="mt-8 text-sm text-slate-500">
        Правилата са по Закона за наследството, чл. 5–10, и Семейния кодекс,
        чл. 21 (общ имот на съпрузите). Проверено на 31.12.2026.{" "}
        <Link href="/polezno/nasledstvo-na-imot" className="text-brand-700 underline">
          Какво да направиш с наследен имот
        </Link>
      </p>
    </div>
  );
}
