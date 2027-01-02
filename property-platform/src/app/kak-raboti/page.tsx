import type { Metadata } from "next";
import Link from "next/link";
import {
  FUNKCII,
  STAPKI_PRODAVAM,
  STAPKI_TARSYA,
  VAPROSI,
  type Stapka,
} from "@/lib/kak-raboti";
import { SUPPORT_EMAIL } from "@/lib/listing-labels";
import { TurLink } from "@/components/tur";

export const metadata: Metadata = {
  title: "Как работи сайтът",
  description:
    "Как да намериш имот или да публикуваш обява в IMOT POINT: стъпка по стъпка, без брокер и без комисиона. Карта, проверка на имот и полезни съвети.",
  alternates: { canonical: "/kak-raboti" },
};

function Stapki({ stapki }: { stapki: Stapka[] }) {
  return (
    <ol className="mt-5 space-y-3">
      {stapki.map((s, i) => (
        <li
          key={s.zaglavie}
          className="flex gap-3.5 rounded-2xl border border-slate-200 bg-white p-4"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-600 font-bold text-white">
            {i + 1}
          </span>
          <div>
            <p className="font-semibold text-slate-900">{s.zaglavie}</p>
            <p className="mt-1 text-[0.95rem] leading-relaxed text-slate-600">
              {s.tekst}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export default function KakRabotiPage() {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:py-12">
      <p className="text-[0.68rem] font-extrabold uppercase tracking-[0.17em] text-brand-600">
        За 2 минути
      </p>
      <h1 className="mt-2 font-display text-[1.9rem] font-semibold leading-tight text-slate-900 sm:text-4xl">
        Как работи сайтът
      </h1>
      <p className="mt-3 text-lg leading-relaxed text-slate-600">
        IMOT POINT събира собственици и хора, които търсят имот, директно.
        Без брокер и без комисиона. Всичко в сайта е безплатно.
      </p>

      <TurLink
        className="mt-5 flex items-center justify-center gap-2 rounded-2xl bg-accent-500 px-5 py-4 text-center font-extrabold text-[#04231a] shadow-[0_14px_30px_-14px_rgba(43,185,140,0.8)] transition hover:bg-accent-400"
      >
        Покажи ми сайта с подсказки
        <span aria-hidden>→</span>
      </TurLink>
      <p className="mt-2 text-center text-sm text-slate-500">
        Екранът се затъмнява и ти показва бутоните един по един.
      </p>

      <Link
        href="/polezno#kak-se-polzva-saytat"
        className="mt-4 flex min-h-11 items-center justify-center gap-2 rounded-2xl border border-slate-200 px-4 py-3 text-center font-semibold text-brand-700 hover:bg-brand-50"
      >
        Виж как се ползва сайтът в 6 кратки видеа <span aria-hidden>→</span>
      </Link>

      {/* Двата пътя — повечето хора идват за едното от двете. */}
      <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
        <a
          href="#tarsya"
          className="rounded-2xl border border-slate-200 bg-white p-4 font-semibold text-slate-900 transition hover:border-slate-300"
        >
          Търся имот
          <span className="mt-0.5 block text-sm font-normal text-slate-500">
            Купувам или наемам
          </span>
        </a>
        <a
          href="#prodavam"
          className="rounded-2xl border border-slate-900 bg-slate-900 p-4 font-semibold text-white transition hover:bg-slate-800"
        >
          Имам имот
          <span className="mt-0.5 block text-sm font-normal text-slate-300">
            Продавам или давам под наем
          </span>
        </a>
      </div>

      <section id="tarsya" className="scroll-mt-24 pt-10">
        <h2 className="font-display text-2xl font-semibold text-slate-900">
          Ако търсиш имот
        </h2>
        <Stapki stapki={STAPKI_TARSYA} />
        <Link
          href="/listings"
          className="mt-4 inline-block rounded-full bg-brand-600 px-6 py-3 font-bold text-white transition hover:bg-brand-700"
        >
          Към обявите
        </Link>
      </section>

      <section id="prodavam" className="scroll-mt-24 pt-10">
        <h2 className="font-display text-2xl font-semibold text-slate-900">
          Ако продаваш или даваш под наем
        </h2>
        <Stapki stapki={STAPKI_PRODAVAM} />
        <Link
          href="/dashboard/listings/new"
          className="mt-4 inline-block rounded-full bg-slate-900 px-6 py-3 font-bold text-white transition hover:bg-slate-700"
        >
          Публикувай обява безплатно
        </Link>
      </section>

      <section id="instrumenti" className="scroll-mt-24 pt-10">
        <h2 className="font-display text-2xl font-semibold text-slate-900">
          Какво още има в сайта
        </h2>
        <p className="mt-2 text-slate-600">
          Инструменти, които помагат да решиш, преди да звъннеш.
        </p>
        <ul className="mt-5 grid gap-3 sm:grid-cols-2">
          {FUNKCII.map((f) => {
            const sadarzhanie = (
              <>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-slate-900">
                    {f.zaglavie}
                  </span>
                  {!f.gotovo ? (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-wide text-slate-500">
                      Скоро
                    </span>
                  ) : f.novo ? (
                    <span className="rounded-full bg-accent-100 px-2 py-0.5 text-[0.7rem] font-bold uppercase tracking-wide text-accent-800">
                      Ново
                    </span>
                  ) : null}
                </span>
                <span className="mt-1 block text-[0.92rem] leading-relaxed text-slate-600">
                  {f.kratko}
                </span>
                {f.samoRegistrirani && (
                  <span className="mt-1.5 block text-xs font-semibold text-slate-500">
                    За регистрирани (безплатно)
                  </span>
                )}
              </>
            );
            return (
              <li key={f.id}>
                {f.gotovo ? (
                  <Link
                    href={f.href}
                    className="block h-full rounded-2xl border border-slate-200 bg-white p-4 transition hover:border-brand-300"
                  >
                    {sadarzhanie}
                  </Link>
                ) : (
                  <div className="h-full rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4">
                    {sadarzhanie}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      <section id="vaprosi" className="scroll-mt-24 pt-10">
        <h2 className="font-display text-2xl font-semibold text-slate-900">
          Често питат
        </h2>
        <div className="mt-4 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
          {VAPROSI.map((v) => (
            <details key={v.vapros} className="group px-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold text-slate-900">
                {v.vapros}
                <span
                  aria-hidden
                  className="text-xl text-slate-400 transition group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="pb-4 text-[0.95rem] leading-relaxed text-slate-600">
                {v.otgovor}
              </p>
            </details>
          ))}
        </div>
        <p className="mt-4 text-sm text-slate-500">
          Имейл за връзка:{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-semibold text-brand-700 underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>
        </p>
      </section>

      <section className="mt-10 rounded-2xl bg-slate-50 p-5">
        <p className="font-semibold text-slate-900">Подсказките по страниците</p>
        <p className="mt-1 text-sm text-slate-600">
          На началната, обявите, картата, цените и в профила подсказките
          излизат сами, по веднъж. Ако искаш да ги видиш пак:
        </p>
        <TurLink className="mt-3 inline-block rounded-full border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50">
          Покажи подсказките отначало
        </TurLink>
      </section>
    </div>
  );
}
