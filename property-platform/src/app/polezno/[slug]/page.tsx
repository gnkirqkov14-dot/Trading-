import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Cheklist } from "@/components/polezno/cheklist";
import { TemaVideo } from "@/components/polezno/tema-video";
import { PATEKI, TEMI, snimkaZaTema, temaPoSlug, temiZaPateka } from "@/lib/polezno";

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
    <div className="pb-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <header className="mx-auto max-w-5xl px-4 pt-8 sm:pt-10">
        <nav className="text-sm text-slate-500">
          <Link href="/polezno" className="hover:text-slate-900">
            Полезно
          </Link>
          <span className="mx-2 text-slate-300">/</span>
          <span>{pateka.ime}</span>
        </nav>
        <h1 className="mt-3 max-w-4xl font-display text-3xl leading-tight text-slate-900 sm:text-5xl">
          {tema.zaglavie}
        </h1>
        <p className="mt-3 text-sm text-slate-500">
          {tema.video ? `Видео ${tema.video.dalzhina} · ` : ""}Проверено {data(tema.provereno)}
        </p>
      </header>

      {tema.video && (
        <section className="mt-6 bg-slate-950 py-0 sm:mt-8 sm:py-8">
          <div className="mx-auto max-w-5xl sm:px-4">
            <TemaVideo
              slug={tema.slug}
              src={tema.video.src}
              poster={tema.video.poster}
              subs={tema.video.subs}
              hor={tema.video.hor}
            />
            {tema.video.belezhka && (
              <p className="mx-4 mt-3 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:mx-0">
                {tema.video.belezhka}
              </p>
            )}
          </div>
        </section>
      )}

    <article className="mx-auto max-w-3xl px-4 pt-10">
      <div className="border-l-2 border-accent-500 pl-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-700">
          Накратко
        </p>
        <ul className="mt-3 space-y-2.5 text-[1.075rem] leading-relaxed text-slate-800">
          {tema.nakratko.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </div>

      {tema.stapki && (
        <section className="mt-10">
          <h2 className="font-display text-2xl text-slate-900 sm:text-3xl">Стъпка по стъпка</h2>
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
          <h2 className="font-display text-2xl text-slate-900 sm:text-3xl">{r.zaglavie}</h2>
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
        <section id="cheklist" className="mt-10 scroll-mt-24">
          <Cheklist slug={tema.slug} tochki={tema.cheklist} />
        </section>
      )}

      {tema.greshki && (
        <section className="mt-10 border-l-2 border-rose-400 pl-5">
          <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-rose-700">Чести грешки</h2>
          <ul className="mt-3 space-y-2 text-[1.05rem] text-slate-800">
            {tema.greshki.map((g) => (
              <li key={g} className="flex gap-2">
                <span className="text-rose-500">✕</span>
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
          className="group mt-12 block rounded-xl bg-slate-900 p-6 text-white transition hover:bg-brand-800"
        >
          <span className="text-xs font-semibold uppercase tracking-[0.18em] text-accent-300">
            Следваща стъпка
          </span>
          <span className="mt-2 flex items-center justify-between gap-4 font-display text-2xl">
            {sledvashta.zaglavie}
            <span aria-hidden className="text-2xl transition group-hover:translate-x-1">→</span>
          </span>
        </Link>
      )}

    </article>

      {oshte.length > 0 && (
        <section className="mx-auto mt-16 max-w-5xl border-t border-slate-200 px-4 pt-10">
          <h2 className="font-display text-2xl text-slate-900 sm:text-3xl">
            Още по темата: {pateka.ime.toLowerCase()}
          </h2>
          <ul className="mt-6 grid gap-x-6 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {oshte.map((t) => {
              const snimka = snimkaZaTema(t);
              return (
                <li key={t.slug}>
                  <Link href={`/polezno/${t.slug}`} className="group block">
                    <span className="relative block aspect-video overflow-hidden rounded-xl bg-slate-800">
                      {snimka && (
                        <Image
                          src={snimka}
                          alt=""
                          fill
                          unoptimized={!snimka.includes("images.unsplash.com")}
                          sizes="(min-width: 1024px) 320px, (min-width: 640px) 50vw, 100vw"
                          className="object-cover transition duration-500 group-hover:scale-[1.03]"
                        />
                      )}
                      {!snimka && (
                        <span className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-brand-700 to-slate-900 px-6 text-center font-display text-lg leading-snug text-white/90">
                          {t.zaglavie}
                        </span>
                      )}
                      <span className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                      {t.video && (
                        <span className="absolute bottom-2.5 right-2.5 rounded-md bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">
                          {t.video.dalzhina}
                        </span>
                      )}
                    </span>
                    <span className="mt-3 block font-semibold leading-snug text-slate-900 group-hover:text-brand-700">
                      {t.zaglavie}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
