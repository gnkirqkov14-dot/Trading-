import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import type { Izvestie, NovostiStat } from "@/lib/types/novosti";
import { Opresni } from "../statistika/opresni";

export const metadata: Metadata = { title: "Админ панел — новости" };

/**
 * /admin/novosti: (1) известия — кой на кого предложи цена, кой какво
 * търси в „Търся имот“ и кой на кого писа по търсене; (2) дали новите
 * функции се ползват — хора, отваряния, време, действия вътре.
 * Данни: admin_izvestiya + admin_novosti (миграция 20270101090205).
 */

const PERIODI = {
  dnes: "Днес",
  "7": "7 дни",
  "30": "30 дни",
  vsichko: "От пускането (31.12.2026)",
} as const;
type Period = keyof typeof PERIODI;
const PUSKANE = "2026-12-31";

function dnesSofia(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
}

function pribavi(den: string, n: number): string {
  const d = new Date(`${den}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Полунощ софийско време на дадения ден. */
function polunoshtSofia(den: string): Date {
  const m =
    new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Sofia", timeZoneName: "shortOffset" })
      .formatToParts(new Date(`${den}T00:00:00Z`))
      .find((c) => c.type === "timeZoneName")
      ?.value.match(/GMT([+-])(\d+)/) ?? null;
  return new Date(`${den}T00:00:00${m?.[1] ?? "+"}${(m?.[2] ?? "2").padStart(2, "0")}:00`);
}

function otDen(period: Period): string {
  const dnes = dnesSofia();
  let ot = PUSKANE;
  if (period === "dnes") ot = dnes;
  if (period === "7") ot = pribavi(dnes, -6);
  if (period === "30") ot = pribavi(dnes, -29);
  return ot < PUSKANE ? PUSKANE : ot;
}

function vreme(sek: number | undefined) {
  if (!sek) return "—";
  const m = Math.floor(sek / 60);
  const s = Math.round(sek % 60);
  return m ? `${m} мин ${s} сек` : `${s} сек`;
}

function chas(value: string) {
  return new Date(value).toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const evro = (n: number | null) => (n && n > 0 ? `${Math.round(n).toLocaleString("bg-BG")} €` : "—");

const STATUS_PREDLOZHENIE: Record<string, [string, string]> = {
  novo: ["Чака отговор", "bg-amber-100 text-amber-800"],
  prieto: ["Прието", "bg-emerald-100 text-emerald-800"],
  otkazano: ["Отказано", "bg-rose-100 text-rose-800"],
  ottegleno: ["Оттеглено", "bg-slate-100 text-slate-600"],
};

const IMENA_TUROVE: Record<string, string> = {
  pochetna: "Начална",
  obyavi: "Обяви",
  karta: "Карта",
  proverka: "Проверка на имот",
  "nova-obyava": "Нова обява",
  profil: "Профил",
  ceni: "Цени",
  "tarsya-imot": "Търся имот",
  "kolko-struva": "Колко струва",
};

function Chovek({ ime, tel }: { ime: string | null; tel: string | null }) {
  return (
    <span>
      <b>{ime?.trim() || "(без име)"}</b>
      {tel && <span className="text-slate-500"> · {tel}</span>}
    </span>
  );
}

function IzvestieRed({ z, novo }: { z: Izvestie; novo: boolean }) {
  let ikona = "💬";
  let tyalo: React.ReactNode = null;
  if (z.vid === "predlozhenie") {
    ikona = "💶";
    const [st, klas] = STATUS_PREDLOZHENIE[z.status ?? ""] ?? [z.status ?? "", "bg-slate-100"];
    tyalo = (
      <>
        <p>
          <Chovek ime={z.ot_ime} tel={z.ot_telefon} /> предложи <b>{evro(z.cena)}</b> на{" "}
          {z.do_admin ? (
            <b>теб (внесена обява — предай на собственика)</b>
          ) : (
            <Chovek ime={z.do_ime} tel={z.do_telefon} />
          )}
        </p>
        <p className="text-slate-600">
          за{" "}
          {z.listing_id ? (
            <Link href={`/listings/${z.listing_id}`} className="underline underline-offset-2">
              {z.zaglavie ?? "обявата"}
            </Link>
          ) : (
            "обява"
          )}{" "}
          · иска {evro(z.iskana_cena)}
        </p>
        {z.tekst && <p className="text-slate-500">„{z.tekst}“</p>}
        <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold ${klas}`}>
          {st}
          {z.otgovoreno_na && z.status !== "novo" ? ` · ${chas(z.otgovoreno_na)}` : ""}
        </span>
      </>
    );
  } else if (z.vid === "tarsene") {
    ikona = "🔎";
    tyalo = (
      <>
        <p>
          <Chovek ime={z.ot_ime} tel={z.ot_telefon} /> публикува търсене в{" "}
          <b>{z.grad ?? "—"}</b>
          {z.kvartali ? `: ${z.kvartali}` : ""}
          {z.cena ? `, до ${evro(z.cena)}` : ", без бюджет"}
        </p>
        {z.tekst && <p className="text-slate-500">„{z.tekst}“</p>}
        {z.status && z.status !== "aktivno" && (
          <span className="mt-1 inline-block rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
            {z.status === "zatvoreno" ? "Затворено" : z.status}
          </span>
        )}
      </>
    );
  } else {
    tyalo = (
      <>
        <p>
          <Chovek ime={z.ot_ime} tel={z.ot_telefon} /> писа на{" "}
          <Chovek ime={z.do_ime} tel={z.do_telefon} /> по търсене
        </p>
        {z.tekst && <p className="text-slate-500">„{z.tekst}“</p>}
      </>
    );
  }
  return (
    <li className={`flex gap-3 px-4 py-3 text-sm ${novo ? "bg-emerald-50" : ""}`}>
      <span className="text-lg leading-6" aria-hidden>
        {ikona}
      </span>
      <div className="min-w-0 flex-1">
        <div className="mb-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-500">
          <span>{chas(z.koga)}</span>
          {novo && <span className="rounded-full bg-emerald-600 px-2 py-0.5 font-semibold text-white">ново</span>}
          {z.test && <span className="rounded-full bg-slate-200 px-2 py-0.5">тест</span>}
        </div>
        {tyalo}
      </div>
    </li>
  );
}

export default async function AdminNovostiPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  await requireAdmin();
  const q = await searchParams;
  const period: Period = q.period && q.period in PERIODI ? (q.period as Period) : "7";
  const supabase = await createClient();
  const [izv, nov] = await Promise.all([
    supabase.rpc("admin_izvestiya", { p_limit: 60 }),
    supabase.rpc("admin_novosti", {
      p_ot: polunoshtSofia(otDen(period)).toISOString(),
      p_do: null,
    }),
  ]);
  const izvestiya = (izv.data as Izvestie[] | null) ?? [];
  const st = nov.data as NovostiStat | null;
  const predi24 = predi24Chasa();

  const str = (k: string) => st?.stranici.find((s) => s.kluch === k);
  const sab = (f: string, d: string) => {
    const redove = st?.sabitiya.filter((s) => s.funkciya === f && s.deystvie === d) ?? [];
    return {
      broy: redove.reduce((a, r) => a + r.broy, 0),
      hora: redove.reduce((a, r) => a + r.hora, 0),
    };
  };
  const pr = st?.predlozheniya;
  const ts = st?.tarseniya;

  type Red = {
    ime: string;
    href?: string;
    stranica?: string;
    deystviya: React.ReactNode[];
  };
  const redove: Red[] = [
    {
      ime: "Предложи цена",
      stranica: "obyavi",
      deystviya: [
        `Отворили формата: ${sab("predlozhi-cena", "otvori").broy} пъти · изпратили: ${sab("predlozhi-cena", "izprati").broy}`,
        `Изпратени: ${pr?.obshto ?? 0} от ${pr?.kupuvachi ?? 0} купувачи за ${pr?.obyavi ?? 0} обяви`,
        `Чакат ${pr?.novi ?? 0} · приети ${pr?.prieti ?? 0} · отказани ${pr?.otkazani ?? 0} · оттеглени ${pr?.ottegleni ?? 0}`,
      ],
    },
    {
      ime: "Предложения — страницата на собствениците",
      href: "/dashboard/predlozheniya",
      stranica: "predlozheniya",
      deystviya: [],
    },
    {
      ime: "Търся имот",
      href: "/tarsya-imot",
      stranica: "tarsya-imot",
      deystviya: [
        `Нови търсения: ${ts?.novi ?? 0} от ${ts?.hora ?? 0} души`,
        `Активни сега: ${ts?.aktivni_sega ?? 0}`,
        `Съобщения по търсения: ${ts?.saobshteniya ?? 0}`,
      ],
    },
    {
      ime: "Колко струва моят имот",
      href: "/ocenka-na-imot",
      stranica: "ocenka",
      deystviya: [
        `Сметнали оценка: ${sab("ocenka", "izchisli").hora} души (${sab("ocenka", "izchisli").broy} пъти)`,
        `Без резултат (малко обяви): ${sab("ocenka", "bez-rezultat").broy}`,
      ],
    },
    { ime: "Цени по квартали", href: "/ceni/plovdiv", stranica: "ceni", deystviya: [] },
    { ime: "Карта на имотите", href: "/karta", stranica: "karta", deystviya: [] },
    {
      ime: "Проверка на имот",
      href: "/proverka-na-imot",
      stranica: "proverka",
      deystviya: [`Започнали да отмятат: ${sab("proverka", "polzva").hora} души`],
    },
    {
      ime: "Калкулатор за наследство",
      href: "/polezno/kalkulator-nasledstvo",
      stranica: "nasledstvo",
      deystviya: [`Ползвали калкулатора: ${sab("nasledstvo", "polzva").hora} души`],
    },
    { ime: "Как работи сайтът", href: "/kak-raboti", stranica: "kak-raboti", deystviya: [] },
    {
      ime: "Търсачка в менюто (лупата)",
      deystviya: [
        `Отворили: ${sab("tarsachka", "otvori").hora} души`,
        `Избрали резултат: ${sab("tarsachka", "izbra").broy} · от предложенията: ${sab("tarsachka", "izbra-predlozhenie").broy}`,
      ],
    },
    {
      ime: "Обиколка с подсказки",
      deystviya: [
        `Видели: ${sab("tur", "pokaza").hora} · докрай: ${sab("tur", "do-kraya").hora} · пропуснали: ${sab("tur", "propusna").hora}`,
      ],
    },
  ];

  const turove = Object.entries(
    (st?.sabitiya ?? [])
      .filter((s) => s.funkciya === "tur" && s.detayl)
      .reduce<Record<string, { pokaza: number; kraj: number; propusna: number }>>((a, s) => {
        const r = (a[s.detayl!] ??= { pokaza: 0, kraj: 0, propusna: 0 });
        if (s.deystvie === "pokaza") r.pokaza += s.hora;
        if (s.deystvie === "do-kraya") r.kraj += s.hora;
        if (s.deystvie === "propusna") r.propusna += s.hora;
        return a;
      }, {}),
  ).sort((a, b) => b[1].pokaza - a[1].pokaza);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Opresni />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Админ панел — новости</h1>
        <div className="flex gap-4 text-sm">
          {[
            ["/admin", "Обяви"],
            ["/admin/statistika", "Статистика"],
            ["/dashboard/predlozheniya", "Предложения"],
          ].map(([href, ime]) => (
            <Link key={href} href={href} className="text-slate-500 underline underline-offset-2 hover:text-slate-900">
              {ime}
            </Link>
          ))}
        </div>
      </div>

      <section className="mb-8 overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 px-4 py-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Известия — кой на кого
          </h2>
          <p className="text-xs text-slate-500">
            Предложенията идват и на имейла ти. Зелено = последните 24 часа.
          </p>
        </div>
        {izv.error ? (
          <p className="px-4 py-3 text-sm text-amber-800">Не се заредиха: {izv.error.message}</p>
        ) : izvestiya.length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-400">
            Още няма предложения, търсения или съобщения по търсения.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {izvestiya.map((z) => (
              <IzvestieRed key={`${z.vid}-${z.id}`} z={z} novo={new Date(z.koga).getTime() > predi24} />
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
            Ползват ли се новите функции
          </h2>
          <div className="flex flex-wrap gap-1.5 text-sm">
            {(Object.keys(PERIODI) as Period[]).map((p) => (
              <Link
                key={p}
                href={`/admin/novosti?period=${p}`}
                className={`rounded-full border px-3 py-1 ${
                  p === period
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {PERIODI[p]}
              </Link>
            ))}
          </div>
        </div>

        {!st ? (
          <p className="text-sm text-amber-800">Не се зареди{nov.error ? `: ${nov.error.message}` : "."}</p>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Функция</th>
                    <th className="py-2 pr-3 text-right font-medium">Хора</th>
                    <th className="py-2 pr-3 text-right font-medium">Отваряния</th>
                    <th className="py-2 pr-3 text-right font-medium">Обикновено стоят</th>
                    <th className="py-2 pr-3 text-right font-medium">Средно</th>
                    <th className="py-2 pl-3 font-medium">Какво правят вътре</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 align-top">
                  {redove.map((r) => {
                    const s = r.stranica ? str(r.stranica) : undefined;
                    return (
                      <tr key={r.ime}>
                        <td className="py-2 pr-3 font-medium">
                          {r.href ? (
                            <Link href={r.href} className="underline underline-offset-2">
                              {r.ime}
                            </Link>
                          ) : (
                            r.ime
                          )}
                          {r.stranica === "obyavi" && (
                            <p className="text-xs font-normal text-slate-500">хора = отворили обява</p>
                          )}
                        </td>
                        <td className="py-2 pr-3 text-right">{r.stranica ? (s?.hora ?? 0) : "—"}</td>
                        <td className="py-2 pr-3 text-right text-slate-600">{r.stranica ? (s?.pregledi ?? 0) : "—"}</td>
                        <td className="py-2 pr-3 text-right text-slate-600">{vreme(s?.mediana_sek)}</td>
                        <td className="py-2 pr-3 text-right text-slate-600">{vreme(s?.sredno_sek)}</td>
                        <td className="py-2 pl-3 text-slate-600">
                          {r.deystviya.length === 0 ? (
                            <span className="text-slate-400">—</span>
                          ) : (
                            <ul className="space-y-0.5">
                              {r.deystviya.map((d, i) => (
                                <li key={i}>{d}</li>
                              ))}
                            </ul>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {turove.length > 0 && (
              <div className="mt-5">
                <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Обиколки по страници (души)
                </h3>
                <ul className="grid gap-1 text-sm sm:grid-cols-2">
                  {turove.map(([id, r]) => (
                    <li key={id} className="flex justify-between rounded bg-slate-50 px-3 py-1.5">
                      <span>{IMENA_TUROVE[id] ?? id}</span>
                      <span className="text-slate-600">
                        видели {r.pokaza} · докрай {r.kraj} · пропуснали {r.propusna}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <p className="mt-4 text-xs text-slate-500">
              „Обикновено стоят“ е средната стойност по средата (половината стоят по-малко,
              половината повече) — не се влияе от един, забравил страницата отворена. Не се броят
              ти, тестовите профили и браузърите, в които си влизал. Кликовете вътре във
              функциите се броят от 1.1.2027; посещенията и времето — от пускането на всяка
              функция.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

/** Момент преди 24 часа (извън компонента — за правилото за чисти функции). */
function predi24Chasa() {
  return Date.now() - 24 * 3600 * 1000;
}
