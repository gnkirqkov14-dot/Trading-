import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { TEMI } from "@/lib/polezno";
import type { PoleznoStat } from "@/lib/types/statistika";

/**
 * Блок „Полезно“ в /admin/statistika: колко хора отварят темите в /polezno
 * и колко пускат и догледват видеата (`admin_polezno`, миграция
 * 20261214170000_polezno_broyach.sql).
 */

export const PERIODI_POLEZNO = {
  dnes: "Днес",
  "7": "7 дни",
  "30": "30 дни",
  vsichko: "От пускането (10.12.2026)",
} as const;
export type PeriodPolezno = keyof typeof PERIODI_POLEZNO;

const PUSKANE = "2026-12-10";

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

export function periodPoleznoOtAdresa(q: { polezno?: string }): PeriodPolezno {
  return q.polezno && q.polezno in PERIODI_POLEZNO ? (q.polezno as PeriodPolezno) : "30";
}

function otDen(period: PeriodPolezno): string {
  const dnes = dnesSofia();
  if (period === "dnes") return dnes;
  if (period === "7") return pribavi(dnes, -6);
  if (period === "30") {
    const ot = pribavi(dnes, -29);
    return ot < PUSKANE ? PUSKANE : ot;
  }
  return PUSKANE;
}

const IMENA: Record<string, string> = {
  "": "Начало на „Полезно“ (/polezno)",
  kalkulator: "Калкулатор на разходите",
  rechnik: "Речник",
  ...Object.fromEntries(TEMI.map((t) => [t.slug, t.zaglavie])),
};

function vreme(sek: number) {
  if (!sek) return "—";
  const m = Math.floor(sek / 60);
  const s = Math.round(sek % 60);
  return m ? `${m} мин ${s} сек` : `${s} сек`;
}

function den(d: string) {
  const [g, m, dd] = d.split("-");
  return `${dd}.${m}.${g}`;
}

function Chislo({ ime, n, pod }: { ime: string; n: number; pod?: string }) {
  return (
    <div className="rounded-lg bg-slate-50 px-4 py-3">
      <p className="text-xs uppercase tracking-wide text-slate-500">{ime}</p>
      <p className="text-2xl font-semibold">{n}</p>
      {pod && <p className="text-xs text-slate-500">{pod}</p>}
    </div>
  );
}

export async function PoleznoBlok({ period }: { period: PeriodPolezno }) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_polezno", {
    p_ot: polunoshtSofia(otDen(period)).toISOString(),
    p_do: null,
  });
  const st = data as PoleznoStat | null;

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Полезно: посещения и видеа
        </h2>
        <div className="flex flex-wrap gap-1.5 text-sm">
          {(Object.keys(PERIODI_POLEZNO) as PeriodPolezno[]).map((p) => (
            <Link
              key={p}
              href={`/admin/statistika?polezno=${p}#polezno`}
              scroll={false}
              className={`rounded-full px-3 py-1 ${
                p === period
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {PERIODI_POLEZNO[p]}
            </Link>
          ))}
        </div>
      </div>

      {!st ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Данните за „Полезно“ не се заредиха{error ? `: ${error.message}` : "."}
        </p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Chislo ime="Хора в Полезно" n={st.obshto.hora} pod={`${st.obshto.pregledi} отворени страници`} />
            <Chislo ime="Пуснали видео" n={st.obshto.gledali} pod="уникални хора" />
            <Chislo ime="Пускания" n={st.obshto.pusknania} pod="видео × човек" />
            <Chislo ime="Догледани до края" n={st.obshto.do_kraya} pod="видео × човек" />
          </div>

          <div className="mt-5 overflow-x-auto">
            {st.temi.length === 0 ? (
              <p className="text-sm text-slate-400">Още няма данни.</p>
            ) : (
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Тема</th>
                    <th className="py-2 pr-3 text-right font-medium">Хора</th>
                    <th className="py-2 pr-3 text-right font-medium">Ср. време</th>
                    <th className="py-2 pr-3 text-right font-medium">Пуснали видео</th>
                    <th className="py-2 pr-3 text-right font-medium">До половината</th>
                    <th className="py-2 pr-3 text-right font-medium">До края</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {st.temi.map((t) => (
                    <tr key={t.slug}>
                      <td className="py-2 pr-3">
                        <Link
                          href={t.slug ? `/polezno/${t.slug}` : "/polezno"}
                          className="underline-offset-2 hover:underline"
                        >
                          {IMENA[t.slug] ?? t.slug}
                        </Link>
                      </td>
                      <td className="py-2 pr-3 text-right text-slate-600">{t.hora}</td>
                      <td className="py-2 pr-3 text-right text-slate-600">{vreme(t.sredno_sek)}</td>
                      <td className="py-2 pr-3 text-right text-slate-600">
                        {t.pusnali}
                        {t.ot_biblioteka > 0 && (
                          <span className="ml-1 text-xs text-slate-400" title="от тях пуснати от /polezno">
                            ({t.ot_biblioteka} от началото)
                          </span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right text-slate-600">{t.polovina}</td>
                      <td className="py-2 pr-3 text-right text-slate-600">{t.kraj}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="mt-5 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Откъде идват
              </h3>
              <ul className="space-y-1.5 text-sm">
                {st.iztochnici.length === 0 && <li className="text-slate-400">Още няма данни.</li>}
                {st.iztochnici.map((i) => (
                  <li key={i.iztochnik} className="flex justify-between">
                    <span>{i.iztochnik}</span>
                    <b>{i.hora}</b>
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                По дни
              </h3>
              <table className="w-full text-sm">
                <thead className="text-left text-xs text-slate-500">
                  <tr>
                    <th className="py-1 pr-3 font-medium">Ден</th>
                    <th className="py-1 pr-3 text-right font-medium">Хора</th>
                    <th className="py-1 text-right font-medium">Пуснали видео</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {st.dni.map((d) => (
                    <tr key={d.den}>
                      <td className="py-1 pr-3">{den(d.den)}</td>
                      <td className="py-1 pr-3 text-right text-slate-600">{d.hora}</td>
                      <td className="py-1 text-right text-slate-600">{d.gledali}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <p className="mt-4 text-xs text-slate-500">
            Числата са уникални хора, освен „Пускания“ и „Догледани“. „Ср.
            време“ е колко стои човек на страницата на темата. Видеата се
            броят от 14.12.2026; посещенията на страниците от пускането на
            раздела. Админът и тестовите профили не се броят.
          </p>
        </>
      )}
    </section>
  );
}
