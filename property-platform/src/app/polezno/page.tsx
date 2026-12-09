import type { Metadata } from "next";
import Link from "next/link";
import { NOVINI, PATEKI, TEMI, temiZaPateka } from "@/lib/polezno";

export const metadata: Metadata = {
  title: "Полезно: купуване, продаване, ремонт и наем на имот",
  description:
    "Всичко, което ти трябва при покупка, продажба, ремонт или наем на имот, на прост език и с кратки видеа. Проверени закони, калкулатор на разходите и чеклисти.",
  alternates: { canonical: "/polezno" },
};

const STATUS_CVYAT = {
  "в сила": "bg-accent-100 text-accent-800",
  прието: "bg-brand-100 text-brand-800",
  проект: "bg-amber-100 text-amber-800",
} as const;

export default function PoleznoPage() {
  const sVideo = TEMI.filter((t) => t.video).length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <p className="text-sm font-bold uppercase tracking-wide text-accent-700">
        Безплатно · без регистрация
      </p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-900 sm:text-5xl">
        Полезно за имота
      </h1>
      <p className="mt-4 max-w-3xl text-lg text-slate-600">
        Всичко, което брокерът знае, а ти трябва да знаеш, когато купуваш,
        продаваш, ремонтираш или даваш под наем. На прост език, с видео и с
        члена от закона, който го казва.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Link
          href="/polezno/kalkulator"
          className="rounded-2xl bg-brand-900 p-5 text-white shadow-lg transition hover:bg-brand-800"
        >
          <p className="text-2xl">🧮</p>
          <p className="mt-2 text-lg font-semibold">Колко струва покупката</p>
          <p className="mt-1 text-sm text-brand-100">
            Данък, нотариус и вписване за твоя имот.
          </p>
        </Link>
        <Link
          href="/proverka-na-imot"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300"
        >
          <p className="text-2xl">✅</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            Проверка на имот
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Кои документи да поискаш преди капаро.
          </p>
        </Link>
        <Link
          href="/polezno/rechnik"
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-brand-300"
        >
          <p className="text-2xl">📖</p>
          <p className="mt-2 text-lg font-semibold text-slate-900">
            Речник на думите
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Тежест, задатък, данъчна оценка и още.
          </p>
        </Link>
      </div>

      <p className="mt-8 text-sm text-slate-500">
        {TEMI.length} теми, {sVideo} с видео. Добавяме нови всяка седмица.
      </p>

      <div className="mt-4 space-y-10">
        {PATEKI.map((pateka) => (
          <section key={pateka.id} id={pateka.id} className="scroll-mt-24">
            <h2 className="flex items-center gap-2 text-2xl font-semibold text-slate-900">
              <span>{pateka.ikona}</span> {pateka.ime}
            </h2>
            <p className="mt-1 text-slate-600">{pateka.opisanie}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {temiZaPateka(pateka.id).map((tema) => (
                <Link
                  key={tema.slug}
                  href={`/polezno/${tema.slug}`}
                  className="group flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md"
                >
                  <span className="font-semibold text-slate-900 group-hover:text-brand-700">
                    {tema.zaglavie}
                  </span>
                  <span className="mt-2 text-sm text-slate-600">
                    {tema.opisanie}
                  </span>
                  {tema.video && (
                    <span className="mt-3 inline-flex w-fit items-center gap-1 rounded-full bg-accent-100 px-2.5 py-1 text-xs font-semibold text-accent-800">
                      ▶ Видео {tema.video.dalzhina}
                    </span>
                  )}
                </Link>
              ))}
            </div>
          </section>
        ))}
      </div>

      <section className="mt-12 rounded-2xl border border-slate-200 bg-slate-50 p-6">
        <h2 className="text-2xl font-semibold text-slate-900">
          Какво ново в законите
        </h2>
        <ul className="mt-4 space-y-4">
          {NOVINI.map((n) => (
            <li key={n.zaglavie} className="rounded-xl bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <span className="text-slate-500">{n.data}</span>
                <span
                  className={`rounded-full px-2 py-0.5 text-xs font-semibold ${STATUS_CVYAT[n.status]}`}
                >
                  {n.status}
                </span>
              </div>
              <p className="mt-1 font-semibold text-slate-900">{n.zaglavie}</p>
              <p className="mt-1 text-slate-600">{n.tekst}</p>
            </li>
          ))}
        </ul>
      </section>

      <p className="mt-10 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
        Информацията е обща и не е правен или данъчен съвет. Законите се
        променят, затова под всяка тема пише кога е проверена. Преди капаро
        или подпис покажи документите на адвокат или нотариус.
      </p>
    </div>
  );
}
