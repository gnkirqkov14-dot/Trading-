import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingCard } from "@/components/listing-card";
import {
  MIN_OBYAVI_ZA_INDEKS,
  getCeniGrad,
  getObyaviZaCeni,
} from "@/lib/ceni-kvm";
import { seoCityBySlug } from "@/lib/seo-cities";
import {
  Karta,
  Metodika,
  Patechka,
  PoEtap,
  PoStai,
  evro,
  mesec,
  naKvm,
  naem,
  prodazhba,
  razlika,
} from "../../ui";
import { Tur } from "@/components/tur";

type Props = { params: Promise<{ city: string; kvartal: string }> };

async function zaredi(citySlug: string, kvartalSlug: string) {
  const city = seoCityBySlug(citySlug);
  if (!city) return null;
  const ceni = await getCeniGrad(city.name);
  const kvartal = ceni?.kvartali.find((k) => k.slug === kvartalSlug);
  if (!ceni || !kvartal) return null;
  return { city, ceni, kvartal };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await params;
  const data = await zaredi(p.city, p.kvartal);
  if (!data) return { title: "Цени на имоти" };
  const { city, ceni, kvartal } = data;
  const s = prodazhba(kvartal);
  const title = `Цени на апартаменти в ${kvartal.name}, ${city.name} — ${mesec(ceni.smetnato)}`;
  const description = s
    ? `Средна цена на кв.м в кв. ${kvartal.name}, ${city.name}: ${naKvm(s.sredna)} по ${s.broy} обяви. Цени по брой стаи, сравнение с града и обявите директно от собственик.`
    : `Обяви и цени на апартаменти в кв. ${kvartal.name}, ${city.name}, директно от собственик.`;
  return {
    title,
    description,
    alternates: { canonical: `/ceni/${city.slug}/${kvartal.slug}` },
    openGraph: { title, description },
    // Квартал с 1–4 обяви е „тънко“ съдържание за Google.
    ...(s && s.broy >= MIN_OBYAVI_ZA_INDEKS
      ? {}
      : { robots: { index: false, follow: true } }),
  };
}

export default async function CeniKvartalPage({ params }: Props) {
  const p = await params;
  const data = await zaredi(p.city, p.kvartal);
  if (!data) notFound();
  const { city, ceni, kvartal } = data;
  const s = prodazhba(kvartal);
  const sGrad = prodazhba(ceni);
  const n = naem(kvartal);
  const obyavi = await getObyaviZaCeni(ceni.cityId, kvartal.id, 24);

  const drugi = ceni.kvartali
    .filter((k) => k.id !== kvartal.id)
    .map((k) => ({ k, s: prodazhba(k) }))
    .filter((r) => r.s)
    .slice(0, 16);

  const r = s && sGrad ? razlika(s.sredna, sGrad.sredna) : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Patechka
        chasti={[
          { ime: "Начало", href: "/" },
          { ime: `Цени в ${city.name}`, href: `/ceni/${city.slug}` },
          { ime: kvartal.name, href: `/ceni/${city.slug}/${kvartal.slug}` },
        ]}
      />
      <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
        Цени на апартаменти в {kvartal.name}, {city.name}
      </h1>
      <p className="mt-3 max-w-3xl text-slate-600">
        Колко струва квадратен метър в кв. {kvartal.name} —{" "}
        {mesec(ceni.smetnato)}. Сметнато от обявите в imotpoint.com,
        публикувани директно от собственици и строители.
      </p>

      <Tur id="ceni" />

      {s ? (
        <div data-tur="ceni-sredna" className="mt-6 grid gap-4 sm:grid-cols-3">
          <Karta
            tamna
            etiket="Средна цена на кв.м"
            stoynost={naKvm(s.sredna)}
            pod={
              r && sGrad
                ? `${r.tekst} за ${city.name} (${naKvm(sGrad.sredna)})`
                : `по ${s.broy} обяви`
            }
          />
          <Karta
            etiket="Средна цена на апартамент"
            stoynost={evro(s.srednaCena)}
            pod={`средно ${s.srednaPlosht} кв.м, ${s.broy} обяви`}
          />
          {n ? (
            <Karta
              etiket="Среден наем на апартамент"
              stoynost={`${evro(n.srednaCena)}/месец`}
              pod={`по ${n.broy} обяви за наем`}
            />
          ) : (
            <Karta
              etiket="От – до на кв.м"
              stoynost={`${s.min.toLocaleString("bg-BG")}–${naKvm(s.max)}`}
              pod="най-евтината и най-скъпата обява"
            />
          )}
        </div>
      ) : (
        <p className="mt-6 rounded-2xl bg-slate-50 p-5 text-slate-600">
          В {kvartal.name} още има малко обяви за продажба на апартаменти,
          за да сметнем честна средна цена.
          {sGrad && (
            <>
              {" "}
              За сравнение, средната цена за {city.name} е{" "}
              <Link href={`/ceni/${city.slug}`} className="font-medium text-brand-600 hover:underline">
                {naKvm(sGrad.sredna)}
              </Link>
              .
            </>
          )}
        </p>
      )}

      <PoStai g={kvartal} kade={`в ${kvartal.name}`} />

      <PoEtap g={kvartal} kade={`в ${kvartal.name}`} />

      <section className="mt-12">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-900">
            Апартаменти за продажба в {kvartal.name}
          </h2>
          <Link
            href={`/listings?city=${ceni.cityId}&neighborhood=${kvartal.id}`}
            className="text-sm font-medium text-brand-600 hover:underline"
          >
            Всички обяви в квартала →
          </Link>
        </div>
        {obyavi.length > 0 ? (
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {obyavi.map((o) => (
              <ListingCard key={o.id} listing={o} />
            ))}
          </div>
        ) : (
          <p className="mt-3 text-slate-600">
            В момента няма обяви за продажба на апартаменти тук.
          </p>
        )}
        <div className="mt-6 rounded-2xl border border-slate-200 p-5">
          <p className="font-medium text-slate-900">
            Продаваш имот в {kvartal.name}?
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Публикувай го безплатно, директно към купувачите — без агенция и
            без комисиона.
          </p>
          <Link
            href="/dashboard/listings/new"
            className="mt-3 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            Публикувай обява безплатно
          </Link>
        </div>
      </section>

      {drugi.length > 0 && (
        <section className="mt-12">
          <h2 className="text-lg font-semibold text-slate-900">
            Цени в други квартали на {city.name}
          </h2>
          <ul className="mt-3 flex flex-wrap gap-2">
            {drugi.map(({ k, s: ks }) => (
              <li key={k.id}>
                <Link
                  href={`/ceni/${city.slug}/${k.slug}`}
                  className="inline-block rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-700 hover:border-slate-400"
                >
                  {k.name}{" "}
                  <span className="text-slate-400">{ks && naKvm(ks.sredna)}</span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <Link href={`/ceni/${city.slug}`} className="text-brand-600 hover:underline">
              Всички квартали в {city.name} →
            </Link>
          </p>
        </section>
      )}

      <Metodika smetnato={ceni.smetnato} />
    </div>
  );
}
