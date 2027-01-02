import type { Metadata } from "next";
import Link from "next/link";
import { OcenkaForma } from "@/components/ocenka-forma";
import { Tur } from "@/components/tur";
import { SabitiePriPokazvane } from "@/components/sledene";
import { PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";
import { ListingCard } from "@/components/listing-card";
import { getGradoveZaOcenka, getKartichki, getOcenkaRedove } from "@/lib/ocenka-danni";
import { sasedniKvartali } from "@/lib/sasedni-kvartali";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import {
  eVidZaOcenka,
  ocenka,
  type Etap,
  type Etazh,
  type Konstrukciya,
  type NivoOcenka,
  type Obzavezhdane,
  type OcenkaRezultat,
  type Priznaci,
  type Vapros,
  type VidZaOcenka,
} from "@/lib/ocenka";
import type { ListingDealType } from "@/lib/types/database";
import {
  DYAL_TERASA,
  krainaCena,
  spravochniCeni,
  VIDOVE_S_DOBAVKI,
  type Dobavki,
  type KrainaCena,
} from "@/lib/ocenka-dobavki";

export const metadata: Metadata = {
  title: "Колко струва моят имот? Безплатна оценка за продажба и наем",
  description:
    "Разбери за минута колко струва твоят апартамент, къща, офис или гараж — за продажба или под наем. Сметнато от реалните обяви в твоя квартал. Безплатно, без регистрация.",
  alternates: { canonical: "/ocenka-na-imot" },
};

type Params = {
  sdelka?: string;
  vid?: string;
  grad?: string;
  kvartal?: string;
  plosht?: string;
  terasa?: string;
  parkomyasto?: string;
  garazh?: string;
} & Partial<Record<Vapros, string>>;

function prochetiDobavki(p: Params): Dobavki {
  const kvm = Math.round(Number(p.terasa));
  return {
    terasaKvm: kvm >= 1 && kvm <= 500 ? kvm : undefined,
    parkomyasto: p.parkomyasto === "da",
    garazh: p.garazh === "da",
  };
}

/** Само позволените стойности от адреса; всичко друго = „не знам“. */
function ednoOt<T extends string>(stoynost: string | undefined, pozvoleni: readonly T[]) {
  return pozvoleni.find((p) => p === stoynost);
}

function daNe(stoynost: string | undefined) {
  return stoynost === "da" ? true : stoynost === "ne" ? false : undefined;
}

function procheti(p: Params): Priznaci {
  return {
    etazh: ednoOt<Etazh>(p.etazh, ["parter", "parvi", "sreden", "visok"]),
    posleden: daNe(p.posleden),
    asansyor: daNe(p.asansyor),
    obzavezhdane: ednoOt<Obzavezhdane>(p.obzavezhdane, ["ne", "staro", "novo"]),
    etap: ednoOt<Etap>(p.etap, ["stroezh", "akt14", "akt16", "stara"]),
    konstrukciya: ednoOt<Konstrukciya>(p.konstrukciya, ["tuhla", "panel", "epk"]),
    remont: daNe(p.remont),
  };
}

function evro(suma: number) {
  return `${suma.toLocaleString("bg-BG")} €`;
}

function naKvmTekst(naKvm: number, sdelka: ListingDealType) {
  return `${naKvm.toLocaleString("bg-BG", {
    maximumFractionDigits: sdelka === "rent" ? 1 : 0,
  })} €/кв.м`;
}

const MNOZHESTVENO: Record<VidZaOcenka, string> = {
  apartment: "апартаменти",
  house: "къщи",
  office: "офиси",
  shop: "магазини",
  garage: "гаражи",
};

/** „в кв. А и Б“ / „в кв. А, Б и В“. */
function kvartaliTekst(imena: string[]) {
  if (imena.length <= 1) return `в кв. ${imena[0] ?? ""}`;
  return `в кв. ${imena.slice(0, -1).join(", ")} и ${imena[imena.length - 1]}`;
}

function nivoTekst(nivo: NivoOcenka, imena: string[], grad: string) {
  const plosht = nivo.endsWith("plosht") ? " с близка площ" : "";
  if (nivo.startsWith("grad")) return `в ${grad}${plosht}`;
  return `${kvartaliTekst(imena)}${plosht}`;
}

export default async function OcenkaPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const p = await searchParams;
  const [gradove, { user }] = await Promise.all([
    getGradoveZaOcenka().catch(() => []),
    statusNaPosetitelya(),
  ]);
  const publikuvai = user ? "/dashboard/listings/new" : "/register";

  const sdelka: ListingDealType = p.sdelka === "rent" ? "rent" : "sale";
  const vid: VidZaOcenka = eVidZaOcenka(p.vid) ? p.vid : "apartment";
  const plosht = Math.round(Number(p.plosht));
  const grad = gradove.find((g) => g.id === p.grad) ?? null;
  const kvartal = grad?.kvartali.find((k) => k.id === p.kvartal) ?? null;
  const pitane = Boolean(grad && plosht >= 5 && plosht <= 5000);

  const sDobavki = VIDOVE_S_DOBAVKI.includes(vid);
  const dobavki = sDobavki ? prochetiDobavki(p) : {};
  let rezultat: OcenkaRezultat | null = null;
  let kraina: KrainaCena | null = null;
  if (pitane && grad) {
    const danni = await getOcenkaRedove(grad.id).catch(() => null);
    if (danni) {
      const sasedi = kvartal
        ? sasedniKvartali(
            grad.ime,
            kvartal.id,
            grad.kvartali.map((k) => ({ ...k, ...danni.centrove[k.id] })),
          )
        : [];
      rezultat = ocenka(danni.redove, {
        sdelka,
        vid,
        plosht,
        kvartalId: kvartal?.id ?? null,
        sasedi,
        priznaci: procheti(p),
      });
      if (rezultat && sDobavki) {
        kraina = krainaCena(
          rezultat,
          sdelka,
          dobavki,
          spravochniCeni(sdelka, rezultat.naKvm, danni.dobavki[sdelka]),
        );
      }
    }
  }
  const kartichki = rezultat
    ? await getKartichki(rezultat.sravnimi).catch(() => [])
    : [];
  const imeNaKvartal = new Map((grad?.kvartali ?? []).map((k) => [k.id, k.ime]));
  const imenaKvartali = (rezultat?.kvartali ?? [])
    .map((id) => imeNaKvartal.get(id))
    .filter(Boolean) as string[];

  const imeVid: string = MNOZHESTVENO[vid];
  const kade = grad ? (kvartal ? `кв. ${kvartal.ime}, ${grad.ime}` : grad.ime) : "";

  // Сходните обяви — за да види човек сам с какво сравняваме.
  const podobni = grad
    ? `/listings?${new URLSearchParams({
        type: sdelka,
        propertyType: vid,
        city: grad.id,
        // Списъкът филтрира по един квартал: само когато сравнимите са от него.
        ...(kvartal && rezultat?.nivo.startsWith("kvartal")
          ? { neighborhood: kvartal.id }
          : {}),
        ...(rezultat?.nivo.endsWith("plosht")
          ? {
              areaMin: String(Math.floor(plosht * 0.7)),
              areaMax: String(Math.ceil(plosht * 1.4)),
            }
          : {}),
      })}`
    : "/listings";

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Tur id="kolko-struva" />
      <p className="text-sm font-bold uppercase tracking-wide text-accent-700">
        Безплатно · без регистрация
      </p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-900 sm:text-4xl">
        Колко струва моят имот?
      </h1>
      <p className="mt-3 text-lg text-slate-600">
        Избери дали продаваш или даваш под наем, кажи какъв е имотът и къде е,
        и ще видиш ориентировъчна цена, сметната от подобните обяви в сайта.
      </p>

      <div className="mt-8">
        {gradove.length > 0 ? (
          <OcenkaForma
            gradove={gradove}
            nachalo={{
              sdelka,
              vid,
              grad: grad?.id ?? "",
              kvartal: kvartal?.id ?? "",
              plosht: plosht > 0 ? String(plosht) : "",
              priznaci: {
                etazh: p.etazh,
                posleden: p.posleden,
                asansyor: p.asansyor,
                obzavezhdane: p.obzavezhdane,
                etap: p.etap,
                konstrukciya: p.konstrukciya,
                remont: p.remont,
              },
              dobavki: {
                terasa: dobavki.terasaKvm ? String(dobavki.terasaKvm) : "",
                parkomyasto: dobavki.parkomyasto ?? false,
                garazh: dobavki.garazh ?? false,
              },
            }}
          />
        ) : (
          <p className="rounded-xl bg-slate-50 p-4 text-slate-600">
            В момента не можем да заредим данните. Опитай пак след малко.
          </p>
        )}
      </div>

      {pitane && grad && (
        <section
          id="rezultat"
          className="mt-8 scroll-mt-24 rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6"
          aria-live="polite"
        >
          <SabitiePriPokazvane
            funkciya="ocenka"
            deystvie={rezultat ? "izchisli" : "bez-rezultat"}
            detayl={`${sdelka === "sale" ? "prodazhba" : "naem"}-${vid}`}
          />
          {rezultat ? (
            <>
              <p className="text-sm font-medium text-slate-500">
                {PROPERTY_TYPE_LABELS[vid]}, {plosht} кв.м, {kade} ·{" "}
                {sdelka === "sale" ? "продажба" : "месечен наем"}
              </p>
              <p className="mt-2 text-3xl font-semibold text-slate-900 sm:text-4xl">
                {evro(rezultat.ot)} – {evro(rezultat.do)}
                {sdelka === "rent" && (
                  <span className="text-xl font-medium text-slate-500"> на месец</span>
                )}
              </p>
              <p className="mt-2 text-lg text-slate-700">
                Най-вероятно около <strong>{evro(rezultat.cena)}</strong> (
                {naKvmTekst(rezultat.naKvm, sdelka)})
              </p>
              <p className="mt-3 text-sm text-slate-600">
                Сметнато от {rezultat.broy} обяви за {imeVid}{" "}
                {sdelka === "sale" ? "за продажба" : "под наем"}{" "}
                {nivoTekst(rezultat.nivo, imenaKvartali, grad.ime)}.
              </p>
              {kvartal && rezultat.nivo.startsWith("sasedi") && (
                <p className="mt-1 text-sm text-slate-500">
                  В кв. {kvartal.ime} няма достатъчно подобни обяви, затова
                  гледаме и най-близките квартали.
                </p>
              )}
              {kvartal && rezultat.nivo.startsWith("grad") && (
                <p className="mt-1 text-sm text-amber-700">
                  В кв. {kvartal.ime} и съседните няма достатъчно подобни
                  обяви, затова сравняваме с целия град. Оценката е по-груба.
                </p>
              )}

              {rezultat.popravki.length > 0 && (
                <div className="mt-4 text-sm text-slate-600">
                  <p className="font-medium text-slate-700">
                    Спрямо подобните обяви сме отчели:
                  </p>
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {rezultat.popravki.map((pop) => (
                      <li
                        key={pop.tekst}
                        className="rounded-full bg-white px-3 py-1 ring-1 ring-slate-200"
                      >
                        {pop.tekst}{" "}
                        <span className={pop.procent > 0 ? "text-accent-700" : "text-rose-700"}>
                          {pop.procent > 0 ? "+" : "−"}
                          {Math.abs(pop.procent)}%
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {kraina && (
                <div className="mt-5 rounded-xl border border-accent-200 bg-white p-4">
                  <p className="font-semibold text-slate-800">
                    Крайна цена с добавките
                  </p>
                  <table className="mt-2 w-full text-sm">
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="py-2 pr-3 text-slate-700">
                          {PROPERTY_TYPE_LABELS[vid]} {plosht} кв.м
                        </td>
                        <td className="py-2 text-right font-medium whitespace-nowrap text-slate-900">
                          {evro(rezultat.cena)}
                        </td>
                      </tr>
                      {kraina.redove.map((r) => (
                        <tr key={r.tekst}>
                          <td className="py-2 pr-3 text-slate-700">
                            + {r.tekst}
                            <span className="block text-xs text-slate-500">{r.kak}</span>
                          </td>
                          <td className="py-2 text-right font-medium whitespace-nowrap text-slate-900">
                            {evro(r.cena)}
                          </td>
                        </tr>
                      ))}
                      <tr className="border-t-2 border-slate-200">
                        <td className="pt-3 pr-3 font-semibold text-slate-900">
                          Крайна цена
                        </td>
                        <td className="pt-3 text-right text-lg font-semibold whitespace-nowrap text-slate-900">
                          {evro(kraina.cena)}
                          {sdelka === "rent" && (
                            <span className="text-sm font-medium text-slate-500"> / месец</span>
                          )}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <p className="mt-1 text-right text-sm text-slate-600">
                    Диапазон: {evro(kraina.ot)} – {evro(kraina.do)}
                  </p>
                  <p className="mt-3 text-xs text-slate-500">
                    Ако в обявите наоколо паркомястото или гаражът вече са
                    включени в цената, крайната цена може да е малко
                    завишена. Кажи ясно в обявата какво влиза в цената и
                    какво се плаща отделно.
                  </p>
                </div>
              )}

              {kartichki.length > 0 && (
                <div className="mt-6">
                  <p className="font-semibold text-slate-800">
                    Най-подобните обяви
                  </p>
                  <p className="mt-0.5 text-sm text-slate-500">
                    Първо от същия квартал, после от съседните, с най-близка
                    площ и описание.
                  </p>
                  <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {kartichki.map((l) => (
                      <ListingCard key={l.id} listing={l} />
                    ))}
                  </div>
                  <Link
                    href={podobni}
                    className="mt-3 inline-block text-sm font-medium text-brand-700 underline underline-offset-2 hover:text-brand-900"
                  >
                    Виж още подобни обяви{" "}
                    {kvartal && rezultat.nivo.startsWith("kvartal")
                      ? `в кв. ${kvartal.ime}`
                      : `в ${grad.ime}`}
                  </Link>
                </div>
              )}

              <div className="mt-5 rounded-xl bg-white p-4 text-sm text-slate-600">
                <p className="font-semibold text-slate-800">Колко точно е това?</p>
                <p className="mt-1">
                  Това са <strong>цени в обяви</strong>, не на реални сделки, и
                  в тях не влизат изгледът, точното състояние и документите
                  на твоя имот. Затова даваме диапазон: при
                  повечето имоти истинската цена е в него, но не при всички.
                  За точна цена при кредит или наследство трябва
                  лицензиран оценител.
                </p>
              </div>

              <div className="mt-5 rounded-xl bg-brand-600 p-5 text-white">
                <p className="text-lg font-semibold">
                  {sdelka === "sale"
                    ? "Продаваш? Публикувай обявата безплатно."
                    : "Даваш под наем? Публикувай обявата безплатно."}
                </p>
                <p className="mt-1 text-brand-100">
                  Без брокер и без комисиона — купувачите и наемателите ти
                  пишат направо.
                </p>
                <Link
                  href={publikuvai}
                  className="mt-4 inline-block rounded-lg bg-white px-5 py-2.5 font-semibold text-brand-700 hover:bg-brand-50"
                >
                  Публикувай обява
                </Link>
              </div>
            </>
          ) : (
            <>
              <p className="text-lg font-semibold text-slate-900">
                Още нямаме достатъчно подобни обяви
              </p>
              <p className="mt-2 text-slate-600">
                За {imeVid} {sdelka === "sale" ? "за продажба" : "под наем"} в{" "}
                {grad.ime} в сайта има твърде малко обяви, за да кажем честна
                цена. Опитай с целия град или с друг вид имот, или публикувай
                своята обява — тя ще помогне и на следващите.
              </p>
              <Link
                href={publikuvai}
                className="mt-4 inline-block rounded-lg bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700"
              >
                Публикувай обява безплатно
              </Link>
            </>
          )}
        </section>
      )}

      <div className="mt-10 space-y-3 text-slate-600">
        <h2 className="text-xl font-semibold text-slate-900">Как смятаме</h2>
        <p>
          Взимаме цената на квадратен метър на активните обяви от същия вид в
          твоя квартал с близка площ. Ако такива са малко, добавяме първо 1–2
          съседни квартала, после още два, и чак накрая целия град. От тях взимаме средната стойност
          (медианата, тя не се влияе от една прекалено скъпа или евтина обява)
          и я умножаваме по площта на твоя имот.
        </p>
        <p>
          После поправяме цената за това, по което твоят имот се различава от
          тях: етаж, последен етаж, асансьор, обзавеждане, нова или стара сграда, тухла или
          панел, ремонт. Колко тежи всяко нещо сме измерили на обявите в
          сайта. Пример: при продажба партерът е средно с около 7% по-евтин, а
          сграда с акт 16 е с около 8% по-скъпа.
        </p>
        <p>
          Веранда или голяма тераса, паркомясто и гараж смятаме отделно и ги
          добавяме към крайната цена. Терасата влиза с около{" "}
          {Math.round(DYAL_TERASA.sale * 100)}% от цената на квадратен метър
          (при наем {Math.round(DYAL_TERASA.rent * 100)}%), както е прието при
          оценките. Цената на паркомясто и гараж взимаме от сумите, които
          продавачите в града пишат в обявите си, а при наем — от обявите за
          гаражи под наем. Където такива са малко, ги смятаме спрямо цената на
          квадратен метър в района.
        </p>
        <p>
          Данните се обновяват на всеки няколко часа. Всички суми са в евро.
        </p>
      </div>

      <p className="mt-10 rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
        Оценката е ориентировъчна и не е пазарна оценка по Закона за
        независимите оценители. IMOT POINT не носи отговорност за решения,
        взети само по нея.
      </p>
    </div>
  );
}
