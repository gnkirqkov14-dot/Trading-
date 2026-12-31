import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ListingCard } from "@/components/listing-card";
import {
  MIN_OBYAVI_ZA_INDEKS,
  getCeniGrad,
  getObyaviZaCeni,
} from "@/lib/ceni-kvm";
import { SEO_CITIES, seoCityBySlug } from "@/lib/seo-cities";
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
} from "../ui";
import { Tur } from "@/components/tur";

type Props = { params: Promise<{ city: string }> };

async function zaredi(slug: string) {
  const city = seoCityBySlug(slug);
  if (!city) return null;
  const ceni = await getCeniGrad(city.name);
  if (!ceni) return null;
  return { city, ceni };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const data = await zaredi((await params).city);
  if (!data) return { title: "Цени на имоти" };
  const { city, ceni } = data;
  const s = prodazhba(ceni);
  const title = `Цени на апартаменти в ${city.name} по квартали — ${mesec(ceni.smetnato)}`;
  const description = s
    ? `Средна цена на кв.м в ${city.name}: ${naKvm(s.sredna)} по ${s.broy} обяви. Цени по квартали и по брой стаи, обновявани всеки ден, и обявите директно от собственик.`
    : `Цени на апартаменти в ${city.name} по квартали, сметнати от обявите в imotpoint.com.`;
  return {
    title,
    description,
    alternates: { canonical: `/ceni/${city.slug}` },
    openGraph: { title, description },
    ...(s && s.broy >= MIN_OBYAVI_ZA_INDEKS
      ? {}
      : { robots: { index: false, follow: true } }),
  };
}

export default async function CeniGradPage({ params }: Props) {
  const data = await zaredi((await params).city);
  if (!data) notFound();
  const { city, ceni } = data;
  const s = prodazhba(ceni);
  const n = naem(ceni);
  const obyavi = await getObyaviZaCeni(ceni.cityId, null, 12);

  const sCeni = ceni.kvartali
    .map((k) => ({ k, s: prodazhba(k) }))
    .filter((r): r is { k: typeof r.k; s: NonNullable<typeof r.s> } => Boolean(r.s))
    .sort((a, b) => b.s.sredna - a.s.sredna);
  const bezCena = ceni.kvartali.filter((k) => !prodazhba(k) && k.po_vid["sale:apartment"]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <Patechka
        chasti={[
          { ime: "Начало", href: "/" },
          { ime: `Имоти в ${city.name}`, href: `/imoti/${city.slug}` },
          { ime: `Цени в ${city.name}`, href: `/ceni/${city.slug}` },
        ]}
      />
      <h1 className="text-2xl font-semibold text-slate-900 sm:text-3xl">
        Цени на апартаменти в {city.name} по квартали
      </h1>
      <p className="mt-3 max-w-3xl text-slate-600">
        Колко струва квадратен метър в {city.name} — {mesec(ceni.smetnato)}.
        Сметнато от обявите в imotpoint.com, публикувани директно от
        собственици и строители, без агенции.
      </p>

      <Tur id="ceni" />

      {s ? (
        <div data-tur="ceni-sredna" className="mt-6 grid gap-4 sm:grid-cols-3">
          <Karta
            tamna
            etiket="Средна цена на кв.м"
            stoynost={naKvm(s.sredna)}
            pod={`по ${s.broy} обяви за продажба`}
          />
          <Karta
            etiket="Средна цена на апартамент"
            stoynost={evro(s.srednaCena)}
            pod={`средно ${s.srednaPlosht} кв.м`}
          />
          {n ? (
            <Karta
              etiket="Среден наем на апартамент"
              stoynost={`${evro(n.srednaCena)}/месец`}
              pod={`по ${n.broy} обяви за наем`}
            />
          ) : (
            <Karta
              etiket="Диапазон на кв.м"
              stoynost={`${s.min.toLocaleString("bg-BG")}–${naKvm(s.max)}`}
            />
          )}
        </div>
      ) : (
        <p className="mt-6 rounded-2xl bg-slate-50 p-5 text-slate-600">
          Още няма достатъчно обяви за продажба на апартаменти в {city.name},
          за да сметнем средна цена.
        </p>
      )}

      <PoStai g={ceni} kade={`в ${city.name}`} />

      <PoEtap g={ceni} kade={`в ${city.name}`} />

      {sCeni.length > 0 && s && (
        <section className="mt-10" data-tur="ceni-kvartali">
          <h2 className="text-lg font-semibold text-slate-900">
            Цена на кв.м по квартали в {city.name}
          </h2>
          <div className="mt-3 overflow-x-auto rounded-2xl border border-slate-200">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead className="bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Квартал</th>
                  <th className="px-4 py-3 font-medium">Средна цена на кв.м</th>
                  <th className="px-4 py-3 font-medium">Спрямо средната цена в {city.name}</th>
                  <th className="px-4 py-3 font-medium">Обяви</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sCeni.map(({ k, s: ks }) => {
                  const r = razlika(ks.sredna, s.sredna);
                  return (
                    <tr key={k.id}>
                      <td className="px-4 py-3">
                        <Link
                          href={`/ceni/${city.slug}/${k.slug}`}
                          className="font-medium text-brand-600 underline-offset-4 hover:underline"
                        >
                          {k.name}
                        </Link>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {naKvm(ks.sredna)}
                      </td>
                      <td className={`px-4 py-3 ${r.klas}`}>{r.tekst}</td>
                      <td className="px-4 py-3 text-slate-500">{ks.broy}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {bezCena.length > 0 && (
            <p className="mt-4 text-sm text-slate-500">
              Квартали с малко обяви за средна цена:{" "}
              {bezCena.map((k, i) => (
                <span key={k.id}>
                  {i > 0 && " · "}
                  <Link
                    href={`/ceni/${city.slug}/${k.slug}`}
                    className="text-slate-700 underline-offset-4 hover:underline"
                  >
                    {k.name}
                  </Link>
                </span>
              ))}
            </p>
          )}
        </section>
      )}

      {obyavi.length > 0 && (
        <section className="mt-12">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-900">
              Нови обяви за апартаменти в {city.name}
            </h2>
            <Link
              href={`/listings?city=${ceni.cityId}&type=sale`}
              className="text-sm font-medium text-brand-600 hover:underline"
            >
              Всички обяви →
            </Link>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {obyavi.map((o) => (
              <ListingCard key={o.id} listing={o} />
            ))}
          </div>
        </section>
      )}

      <Metodika smetnato={ceni.smetnato} />

      <nav className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-500">
        Цени в други градове:{" "}
        {SEO_CITIES.filter((c) => c.slug !== city.slug).map((c, i) => (
          <span key={c.slug}>
            {i > 0 && " · "}
            <Link
              href={`/ceni/${c.slug}`}
              className="text-slate-700 underline-offset-4 hover:underline"
            >
              {c.name}
            </Link>
          </span>
        ))}
      </nav>
    </div>
  );
}
