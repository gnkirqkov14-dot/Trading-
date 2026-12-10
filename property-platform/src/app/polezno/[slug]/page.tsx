import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cheklist } from "@/components/polezno/cheklist";
import { PATEKI, TEMI, temaPoSlug, temiZaPateka } from "@/lib/polezno";

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://imotpoint.com";

export const dynamicParams = false;

export function generateStaticParams() {
  return TEMI.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const tema = temaPoSlug(slug);
  if (!tema) return {};
  return {
    title: tema.zaglavie,
    description: tema.opisanie,
    alternates: { canonical: `/polezno/${tema.slug}` },
  };
}

function data(iso: string) {
  const [g, m, d] = iso.split("-");
  return `${d}.${m}.${g}`;
}

export default async function TemaPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const tema = temaPoSlug(slug);
  if (!tema) notFound();

  const pateka = PATEKI.find((p) => p.id === tema.pateka)!;
  const vPatekata = temiZaPateka(tema.pateka);
  const sledvashta = vPatekata[vPatekata.findIndex((t) => t.slug === tema.slug) + 1];
  const oshte = vPatekata.filter((t) => t.slug !== tema.slug && t.slug !== sledvashta?.slug);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: tema.zaglavie,
    description: tema.opisanie,
    dateModified: tema.provereno,
    inLanguage: "bg",
    mainEntityOfPage: `${siteUrl}/polezno/${tema.slug}`,
    publisher: { "@type": "Organization", name: "IMOT POINT", url: siteUrl },
  };

  return (
    <article className="mx-auto max-w-3xl px-4 py-10">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <nav className="text-sm text-slate-500">
        <Link href="/polezno" className="hover:text-slate-900">
          Полезно
        </Link>{" "}
        ›{" "}
        <Link href={`/polezno#${pateka.id}`} className="hover:text-slate-900">
          {pateka.ikona} {pateka.ime}
        </Link>
      </nav>

      <h1 className="mt-3 text-3xl font-semibold text-slate-900 sm:text-4xl">
        {tema.zaglavie}
      </h1>

      <div className="mt-6 rounded-2xl border-l-4 border-accent-500 bg-accent-50 p-5">
        <p className="text-sm font-bold uppercase tracking-wide text-accent-800">
          Накратко
        </p>
        <ul className="mt-2 space-y-2 text-[1.05rem] text-slate-800">
          {tema.nakratko.map((r) => (
            <li key={r} className="flex gap-2">
              <span className="text-accent-600">●</span>
              <span>{r}</span>
            </li>
          ))}
        </ul>
      </div>

      {tema.video && (
        <div className="mt-8 flex justify-center">
          <video
            src={tema.video.src}
            poster={tema.video.poster}
            controls
            playsInline
            preload="metadata"
            className={
              tema.video.hor
                ? "aspect-video w-full rounded-2xl bg-slate-900 shadow-lg"
                : "aspect-[9/16] max-h-[75vh] w-full max-w-sm rounded-2xl bg-slate-900 shadow-lg"
            }
          >
            {tema.video.subs && (
              <track kind="subtitles" src={tema.video.subs} srcLang="bg" label="Български" default />
            )}
          </video>
        </div>
      )}
      {tema.video?.belezhka && (
        <p className="mx-auto mt-3 max-w-3xl rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {tema.video.belezhka}
        </p>
      )}

      {tema.stapki && (
        <section className="mt-10">
          <h2 className="text-2xl font-semibold text-slate-900">Стъпка по стъпка</h2>
          <ol className="mt-4 space-y-4">
            {tema.stapki.map((s, i) => (
              <li key={s.ime} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-600 font-bold text-white">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold text-slate-900">{s.ime}</p>
                  <p className="mt-1 text-slate-600">{s.tekst}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      )}

      {tema.razdeli?.map((r) => (
        <section key={r.zaglavie} className="mt-10">
          <h2 className="text-2xl font-semibold text-slate-900">{r.zaglavie}</h2>
          {r.tekst?.map((p) => (
            <p key={p} className="mt-3 text-[1.05rem] leading-relaxed text-slate-700">
              {p}
            </p>
          ))}
          {r.tochki && (
            <ul className="mt-3 list-disc space-y-1.5 pl-6 text-[1.05rem] text-slate-700">
              {r.tochki.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </section>
      ))}

      {tema.cheklist && (
        <section className="mt-10">
          <Cheklist slug={tema.slug} tochki={tema.cheklist} />
        </section>
      )}

      {tema.greshki && (
        <section className="mt-10 rounded-2xl border border-rose-200 bg-rose-50 p-5">
          <h2 className="text-lg font-semibold text-rose-900">Чести грешки</h2>
          <ul className="mt-2 space-y-1.5 text-rose-900">
            {tema.greshki.map((g) => (
              <li key={g} className="flex gap-2">
                <span>✕</span>
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tema.vrazki && (
        <div className="mt-8 flex flex-wrap gap-3">
          {tema.vrazki.map((v) => (
            <Link
              key={v.href}
              href={v.href}
              className="rounded-full bg-slate-900 px-5 py-2.5 font-semibold text-white transition hover:bg-slate-700"
            >
              {v.tekst} →
            </Link>
          ))}
        </div>
      )}

      <section className="mt-10 text-sm text-slate-500">
        <h2 className="font-semibold text-slate-700">Откъде е информацията</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {tema.iztochnici.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
        <p className="mt-3">
          Проверено на {data(tema.provereno)}. Информацията е обща и не е
          правен съвет.
        </p>
      </section>

      {sledvashta && (
        <Link
          href={`/polezno/${sledvashta.slug}`}
          className="group mt-12 block rounded-2xl bg-brand-600 p-6 text-white shadow-lg transition hover:bg-brand-700"
        >
          <span className="text-sm font-bold uppercase tracking-wide text-accent-300">
            Следваща стъпка
          </span>
          <span className="mt-1 flex items-center justify-between gap-4 text-xl font-semibold">
            {sledvashta.zaglavie}
            <span aria-hidden className="text-2xl transition group-hover:translate-x-1">→</span>
          </span>
        </Link>
      )}

      {oshte.length > 0 && (
        <section className="mt-12 border-t border-slate-200 pt-8">
          <h2 className="text-xl font-semibold text-slate-900">
            Още за {pateka.ime.toLowerCase()}
          </h2>
          <ul className="mt-3 space-y-2">
            {oshte.map((t) => (
              <li key={t.slug}>
                <Link
                  href={`/polezno/${t.slug}`}
                  className="font-medium text-brand-700 underline-offset-2 hover:underline"
                >
                  {t.zaglavie}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
