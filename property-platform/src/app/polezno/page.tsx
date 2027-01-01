import type { Metadata } from "next";
import Link from "next/link";
import {
  VideoBiblioteka,
  type VideoZapis,
} from "@/components/polezno/video-biblioteka";
import { NOVINI, PATEKI, snimkaZaTema, temiZaPateka, type Tema } from "@/lib/polezno";

export const metadata: Metadata = {
  title: "Полезно: видеа за купуване, продаване, ремонт и наем на имот",
  description:
    "Кратки видеа на прост език: как се купува имот, капаро, нотариус, данъци, ремонт и наем. Проверени закони, калкулатор на разходите и чеклисти.",
  alternates: { canonical: "/polezno" },
};

const STATUS_CVYAT = {
  "в сила": "text-accent-700",
  прието: "text-brand-600",
  проект: "text-amber-700",
} as const;

function zapis(t: Tema): VideoZapis | null {
  if (!t.video) return null;
  return {
    slug: t.slug,
    zaglavie: t.zaglavie,
    opisanie: t.opisanie,
    pateka: t.pateka,
    patekaIme: PATEKI.find((p) => p.id === t.pateka)!.ime,
    snimka: snimkaZaTema(t),
    src: t.video.src,
    poster: t.video.poster,
    subs: t.video.subs,
    dalzhina: t.video.dalzhina,
    hor: !!t.video.hor,
  };
}

const INSTRUMENTI = [
  {
    href: "/polezno/kalkulator",
    ime: "Колко струва покупката",
    tekst: "Местен данък, нотариус и вписване за твоята цена и град.",
  },
  {
    href: "/polezno/kalkulator-nasledstvo",
    ime: "Кой колко наследява",
    tekst: "Каква част от имота се пада на съпруга, децата, родителите и братята.",
  },
  {
    href: "/proverka-na-imot",
    ime: "Проверка на имот",
    tekst: "Кои документи да поискаш, преди да дадеш капаро.",
  },
  {
    href: "/polezno/rechnik",
    ime: "Речник",
    tekst: "Тежест, задатък, данъчна оценка и другите думи от документите.",
  },
];

export default function PoleznoPage() {
  // Видеата вървят в реда на пътеките: първо купуване, после продажба и т.н.
  const videa = PATEKI.flatMap((p) => temiZaPateka(p.id))
    .map(zapis)
    .filter((v): v is VideoZapis => v !== null);
  // Темите без видео (още): показват се като статии под видеата.
  const statii = PATEKI.flatMap((p) => temiZaPateka(p.id)).filter((t) => !t.video);
  const glavno = videa[0];
  const sledGlavnoto = videa.slice(1, 4);
  const filtri = PATEKI.filter((p) => videa.some((v) => v.pateka === p.id)).map((p) => ({
    id: p.id,
    ime: p.ime,
  }));

  return (
    <div className="pb-16">
      <header className="mx-auto max-w-6xl px-4 pb-8 pt-10 sm:pt-14">
        <h1 className="font-display text-4xl text-slate-900 sm:text-6xl">Полезно за имота</h1>
        <p className="mt-4 max-w-2xl text-lg text-slate-600">
          Кратки видеа за купуване, продаване, ремонт и наем. Обясняваме
          с прости думи и казваме кой член от закона го пише.
        </p>
        <a
          href="#kak-se-polzva-saytat"
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent-50 px-4 py-2.5 text-sm font-semibold text-accent-800 hover:bg-accent-100"
        >
          Как се ползва сайтът · 6 видеа <span aria-hidden>↓</span>
        </a>
      </header>

      <VideoBiblioteka
        glavno={glavno}
        sledGlavnoto={sledGlavnoto}
        videa={videa}
        filtri={filtri}
      />

      {statii.length > 0 && (
        <section id="statii" className="mx-auto mt-20 max-w-6xl scroll-mt-24 px-4">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="font-display text-3xl text-slate-900">Нови ръководства</h2>
            <p className="text-sm text-slate-500">Стъпки, примери и чеклист. Видеата идват скоро.</p>
          </div>
          <ul className="mt-6 grid gap-x-8 gap-y-2 border-t border-slate-200 md:grid-cols-2">
            {statii.map((t) => (
              <li key={t.slug} className="border-b border-slate-200">
                <Link href={`/polezno/${t.slug}`} className="group flex items-start justify-between gap-6 py-5">
                  <span>
                    <span className="block text-xs font-semibold uppercase tracking-wider text-accent-700">
                      {PATEKI.find((p) => p.id === t.pateka)!.ime}
                    </span>
                    <span className="mt-1 block text-lg font-semibold leading-snug text-slate-900 group-hover:text-brand-700">
                      {t.zaglavie}
                    </span>
                    <span className="mt-1 block text-sm text-slate-600">{t.opisanie}</span>
                  </span>
                  <span
                    aria-hidden
                    className="mt-6 text-2xl text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-700"
                  >
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mx-auto mt-20 grid max-w-6xl gap-14 px-4 lg:grid-cols-2">
        <section>
          <h2 className="font-display text-3xl text-slate-900">Сметни и провери</h2>
          <ul className="mt-5 divide-y divide-slate-200 border-y border-slate-200">
            {INSTRUMENTI.map((i) => (
              <li key={i.href}>
                <Link href={i.href} className="group flex items-center justify-between gap-6 py-5">
                  <span>
                    <span className="block text-lg font-semibold text-slate-900 group-hover:text-brand-700">
                      {i.ime}
                    </span>
                    <span className="mt-0.5 block text-sm text-slate-600">{i.tekst}</span>
                  </span>
                  <span
                    aria-hidden
                    className="text-2xl text-slate-400 transition group-hover:translate-x-1 group-hover:text-brand-700"
                  >
                    →
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <h2 className="font-display text-3xl text-slate-900">Какво се промени в законите</h2>
          <ul className="mt-5 divide-y divide-slate-200 border-y border-slate-200">
            {NOVINI.map((n) => (
              <li key={n.zaglavie} className="py-5">
                <p className="text-xs font-semibold uppercase tracking-wider">
                  <span className="text-slate-500">{n.data}</span>
                  <span className="mx-2 text-slate-300">·</span>
                  <span className={STATUS_CVYAT[n.status]}>{n.status}</span>
                </p>
                <p className="mt-1.5 font-semibold text-slate-900">{n.zaglavie}</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">{n.tekst}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="mx-auto mt-14 max-w-6xl px-4 text-sm text-slate-500">
        Информацията е обща и не е правен или данъчен съвет. Под всяка тема
        пише кога е проверена. Преди капаро или подпис покажи документите на
        адвокат или нотариус. Снимки: Unsplash.
      </p>
    </div>
  );
}
