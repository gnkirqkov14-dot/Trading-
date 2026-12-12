import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { IMENA_STAPKI, type Stapka } from "@/lib/funiya";
import type { Funiya } from "@/lib/types/statistika";

/**
 * „Път към абонамента“ в /admin/statistika: колко уникални хора са минали
 * през всяка стъпка (lib/funiya.ts) за избрания период.
 */

export const PERIODI_FUNIYA = {
  dnes: "Днес",
  vchera: "Вчера",
  "7": "7 дни",
  "30": "30 дни",
  vsichko: "От пускането (6.12.2026)",
} as const;
export type PeriodFuniya = keyof typeof PERIODI_FUNIYA;

// Пускането на абонамента: 6.12.2026 (софийско време).
const PUSKANE_DEN = "2026-12-06";
const DEN_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Днешната дата в София като "YYYY-MM-DD". */
function dnesSofia(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Europe/Sofia" });
}

/** Денят n дни преди/след dataDen ("YYYY-MM-DD"). */
function pribavi(dataDen: string, n: number): string {
  const d = new Date(`${dataDen}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Полунощ софийско време на дадения ден, като момент във времето. */
function polunoshtSofia(dataDen: string): Date {
  // 00:00 UTC е 02:00/03:00 в София - преди смяната на часа (тя е в 03:00/04:00).
  const otmestvane =
    new Intl.DateTimeFormat("en-US", {
      timeZone: "Europe/Sofia",
      timeZoneName: "shortOffset",
    })
      .formatToParts(new Date(`${dataDen}T00:00:00Z`))
      .find((c) => c.type === "timeZoneName")
      ?.value.match(/GMT([+-])(\d+)/) ?? null;
  const znak = otmestvane?.[1] ?? "+";
  const chasa = (otmestvane?.[2] ?? "2").padStart(2, "0");
  return new Date(`${dataDen}T00:00:00${znak}${chasa}:00`);
}

export type FiltarFuniya = {
  /** Избран бърз бутон или "izbor" за свои дати. */
  period: PeriodFuniya | "izbor";
  /** Първи и последен ден (включително), "YYYY-MM-DD". */
  otDen: string;
  doDen: string;
};

/** Чете ?funiya=, ?ot= и ?do= от адреса. */
export function filtarOtAdresa(q: {
  funiya?: string;
  ot?: string;
  do?: string;
}): FiltarFuniya {
  const dnes = dnesSofia();
  if (q.ot && q.do && DEN_RE.test(q.ot) && DEN_RE.test(q.do)) {
    const [ot, d] = q.ot <= q.do ? [q.ot, q.do] : [q.do, q.ot];
    return { period: "izbor", otDen: ot, doDen: d };
  }
  const period: PeriodFuniya =
    q.funiya && q.funiya in PERIODI_FUNIYA ? (q.funiya as PeriodFuniya) : "vsichko";
  switch (period) {
    case "dnes":
      return { period, otDen: dnes, doDen: dnes };
    case "vchera":
      return { period, otDen: pribavi(dnes, -1), doDen: pribavi(dnes, -1) };
    case "7":
      return { period, otDen: pribavi(dnes, -6), doDen: dnes };
    case "30":
      return { period, otDen: pribavi(dnes, -29), doDen: dnes };
    default:
      return { period, otDen: PUSKANE_DEN, doDen: dnes };
  }
}

// Главният път и отпаданията под всяка стъпка.
const PAT: { stapka: Stapka; otpadane?: Stapka[]; dopalnitelno?: Stapka[] }[] = [
  { stapka: "vidya_kutiya" },
  { stapka: "klik_kutiya", dopalnitelno: ["klik_menu"] },
  { stapka: "otvori_abonament", otpadane: ["nujna_registraciya", "registriran_ot_abonament"] },
  {
    stapka: "natisna_plati",
    otpadane: ["varna_se_bez_plashtane", "iztekla_bez_plashtane", "otkazana_karta"],
  },
  { stapka: "platil" },
];

const KOLONI: { stapka: Stapka; kratko: string }[] = [
  { stapka: "vidya_kutiya", kratko: "Видели кутията" },
  { stapka: "klik_kutiya", kratko: "Натиснали кутията" },
  { stapka: "klik_menu", kratko: "От менюто" },
  { stapka: "otvori_abonament", kratko: "Отворили /abonament" },
  { stapka: "nujna_registraciya", kratko: "Към вход" },
  { stapka: "natisna_plati", kratko: "Натиснали „Плати“" },
  { stapka: "varna_se_bez_plashtane", kratko: "Върнали се" },
  { stapka: "iztekla_bez_plashtane", kratko: "Изтекли" },
  { stapka: "platil", kratko: "Платили" },
];

function procent(chast: number, ot: number | null) {
  if (ot === null) return null;
  if (!ot) return "—";
  return `${Math.round((chast / ot) * 100)}%`;
}

function den(d: string) {
  const [g, m, dd] = d.split("-");
  return `${dd}.${m}.${g}`;
}

export async function FuniyaBlok({ filtar }: { filtar: FiltarFuniya }) {
  const { period, otDen, doDen } = filtar;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_funiya_period", {
    p_ot: polunoshtSofia(otDen).toISOString(),
    p_do: polunoshtSofia(pribavi(doDen, 1)).toISOString(),
  });
  const dnes = dnesSofia();
  const f = data as Funiya | null;

  const broi = (s: Stapka) => f?.stapki[s] ?? 0;
  const nai = Math.max(1, ...PAT.map((p) => broi(p.stapka)));

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Път към абонамента
        </h2>
        <div className="flex flex-wrap gap-1.5 text-sm">
          {(Object.keys(PERIODI_FUNIYA) as PeriodFuniya[]).map((p) => (
            <Link
              key={p}
              href={`/admin/statistika?funiya=${p}`}
              scroll={false}
              className={`rounded-full px-3 py-1 ${
                p === period
                  ? "bg-slate-900 text-white"
                  : "bg-slate-100 text-slate-700 hover:bg-slate-200"
              }`}
            >
              {PERIODI_FUNIYA[p]}
            </Link>
          ))}
        </div>
      </div>

      <form
        action="/admin/statistika"
        method="get"
        className="mb-4 flex flex-wrap items-end gap-3 rounded-lg bg-slate-50 px-3 py-3 text-sm"
      >
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          От дата
          <input
            type="date"
            name="ot"
            defaultValue={otDen}
            max={dnes}
            required
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
          />
        </label>
        <label className="flex flex-col gap-1 text-xs text-slate-500">
          До дата
          <input
            type="date"
            name="do"
            defaultValue={doDen}
            max={dnes}
            required
            className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm text-slate-900"
          />
        </label>
        <button
          type="submit"
          className={`rounded-full px-4 py-1.5 font-medium ${
            period === "izbor"
              ? "bg-slate-900 text-white"
              : "bg-emerald-600 text-white hover:bg-emerald-700"
          }`}
        >
          Покажи
        </button>
        <p className="w-full text-xs text-slate-500 sm:w-auto">
          Показва се: <b className="text-slate-700">{den(otDen)}</b>
          {otDen !== doDen && (
            <>
              {" "}– <b className="text-slate-700">{den(doDen)}</b>
            </>
          )}{" "}
          (двата дни включително)
        </p>
      </form>

      {!f ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Данните за пътя не се заредиха{error ? `: ${error.message}` : "."}
        </p>
      ) : (
        <>
          <ol className="space-y-3">
            {PAT.map((red, i) => {
              const n = broi(red.stapka);
              const predishen = i > 0 ? broi(PAT[i - 1].stapka) : null;
              const pr = procent(n, predishen);
              return (
                <li key={red.stapka}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800">
                      {i + 1}. {IMENA_STAPKI[red.stapka]}
                    </span>
                    <span className="whitespace-nowrap">
                      <b className="text-lg">{n}</b>
                      {pr && (
                        <span className="ml-2 text-xs text-slate-500">
                          {pr} от предишната
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 h-2.5 rounded-full bg-slate-100">
                    <div
                      className="h-2.5 rounded-full bg-emerald-500"
                      style={{ width: `${Math.max(n ? 2 : 0, (n / nai) * 100)}%` }}
                    />
                  </div>
                  {[...(red.dopalnitelno ?? []), ...(red.otpadane ?? [])].map(
                    (s) => (
                      <p
                        key={s}
                        className="mt-1 flex justify-between pl-4 text-xs text-slate-500"
                      >
                        <span>↳ {IMENA_STAPKI[s]}</span>
                        <b className="text-slate-700">{broi(s)}</b>
                      </p>
                    ),
                  )}
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-xs text-slate-500">
            Числата са уникални хора. „Отворили /abonament“ включва и дошлите
            от менюто. Админът и тестовите профили не се броят. Подробното
            броене тръгна на{" "}
            {new Date(f.nachalo).toLocaleDateString("bg-BG", {
              timeZone: "Europe/Sofia",
            })}
            ; за дните преди това „отворили /abonament“, „натиснали Плати“ и
            „платили“ са взети от старите записи, а другите стъпки са празни
            (отбелязани със *).
          </p>

          <div className="mt-5 overflow-x-auto">
            {f.dni.length === 0 ? (
              <p className="text-sm text-slate-400">Още няма данни.</p>
            ) : (
              <table className="w-full min-w-[720px] text-sm">
                <thead className="text-left text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2 pr-3 font-medium">Ден</th>
                    {KOLONI.map((k) => (
                      <th key={k.stapka} className="py-2 pr-3 text-right font-medium">
                        {k.kratko}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {f.dni.map((d) => (
                    <tr key={d.den}>
                      <td className="whitespace-nowrap py-2 pr-3">
                        {den(d.den)}
                        {d.star && " *"}
                      </td>
                      {KOLONI.map((k) => (
                        <td
                          key={k.stapka}
                          className="py-2 pr-3 text-right text-slate-600"
                        >
                          {d.stapki[k.stapka] ?? 0}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </section>
  );
}
