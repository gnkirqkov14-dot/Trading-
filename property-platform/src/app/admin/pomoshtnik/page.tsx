import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import { NA_AKAUNT, NA_IP, POMOSHTNIK_MODEL, TAVAN_DEN_USD, TAVAN_MESEC_USD } from "@/lib/pomoshtnik-limiti";
import type { PomoshtnikStat } from "@/lib/types/pomoshtnik";
import { Opresni } from "../statistika/opresni";

export const metadata: Metadata = { title: "Админ панел — Питай тук" };

/**
 * /admin/pomoshtnik: колко се ползва „Питай тук“ и колко струва.
 * Данни: admin_pomoshtnik (миграция 20270102201047_pomoshtnik_admin.sql).
 * Лимитите са от lib/pomoshtnik-limiti.ts (env във Vercel).
 */

const PERIODI = {
  dnes: "Днес",
  "7": "7 дни",
  "30": "30 дни",
  vsichko: "От пускането (02.01.2027)",
} as const;
type Period = keyof typeof PERIODI;
const PUSKANE = "2027-01-02";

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

const usd = (n: number | null | undefined) => `${(Number(n) || 0).toFixed(Number(n) >= 1 ? 2 : 4)} $`;
const vreme = (sek: number | null | undefined) => {
  if (!sek) return "—";
  const m = Math.floor(sek / 60);
  const s = Math.round(sek % 60);
  return m ? `${m} мин ${s} сек` : `${s} сек`;
};
const sekundi = (ms: number | null | undefined) => (ms ? `${(ms / 1000).toFixed(1)} сек` : "—");

function chas(value: string) {
  return new Date(value).toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function denIme(den: string) {
  return new Date(`${den}T12:00:00Z`).toLocaleDateString("bg-BG", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
  });
}

const REZULTAT: Record<string, [string, string]> = {
  ai: ["Отговорено", "bg-emerald-100 text-emerald-800"],
  akaunt: ["Лимит на профила", "bg-amber-100 text-amber-800"],
  ip: ["Лимит на IP", "bg-amber-100 text-amber-800"],
  tavan: ["Таван на разхода", "bg-rose-100 text-rose-800"],
  greshka: ["Грешка", "bg-rose-100 text-rose-800"],
};

function Lenta({ ime, izpolzvano, limit, tekst }: { ime: string; izpolzvano: number; limit: number; tekst: string }) {
  const pr = limit > 0 ? Math.min(100, (izpolzvano / limit) * 100) : 0;
  const cvyat = pr >= 90 ? "bg-rose-500" : pr >= 60 ? "bg-amber-500" : "bg-emerald-500";
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-sm font-semibold text-slate-700">{ime}</p>
        <p className="text-sm font-bold text-slate-900">{Math.round(pr)}%</p>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`h-full rounded-full ${cvyat}`} style={{ width: `${Math.max(pr, 1.5)}%` }} />
      </div>
      <p className="mt-1.5 text-xs text-slate-500">{tekst}</p>
    </div>
  );
}

function Chislo({ ime, st, pod }: { ime: string; st: string | number; pod?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-xs text-slate-500">{ime}</p>
      <p className="mt-0.5 text-xl font-bold text-slate-900">{st}</p>
      {pod && <p className="text-xs text-slate-500">{pod}</p>}
    </div>
  );
}

export default async function AdminPomoshtnikPage({
  searchParams,
}: {
  searchParams: Promise<{ period?: string }>;
}) {
  await requireAdmin();
  const q = await searchParams;
  const period: Period = q.period && q.period in PERIODI ? (q.period as Period) : "7";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("admin_pomoshtnik", {
    p_ot: polunoshtSofia(otDen(period)).toISOString(),
    p_do: null,
  });
  const st = data as PomoshtnikStat | null;
  const o = st?.obshto;

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Opresni />
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">„Питай тук“ — ползване и разход</h1>
        <Link href="/admin" className="text-sm text-slate-500 underline underline-offset-2 hover:text-slate-900">
          ← Админ панел
        </Link>
      </div>

      {error && (
        <p className="mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-800">Данните не се заредиха: {error.message}</p>
      )}

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Лимитите сега</h2>
      <div className="mb-8 grid gap-3 sm:grid-cols-3">
        <Lenta
          ime="Разход днес"
          izpolzvano={Number(st?.razhod_dnes) || 0}
          limit={TAVAN_DEN_USD}
          tekst={`${usd(st?.razhod_dnes)} от ${TAVAN_DEN_USD} $ на ден · ${st?.ai_dnes ?? 0} AI отговора`}
        />
        <Lenta
          ime="Разход този месец"
          izpolzvano={Number(st?.razhod_mesec) || 0}
          limit={TAVAN_MESEC_USD}
          tekst={`${usd(st?.razhod_mesec)} от ${TAVAN_MESEC_USD} $ на месец`}
        />
        <Lenta
          ime="Най-активният човек днес"
          izpolzvano={st?.max_chovek_dnes ?? 0}
          limit={NA_AKAUNT}
          tekst={`${st?.max_chovek_dnes ?? 0} от ${NA_AKAUNT} въпроса на профил · питали днес: ${st?.hora_dnes ?? 0} души`}
        />
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {(Object.keys(PERIODI) as Period[]).map((p) => (
          <Link
            key={p}
            href={`/admin/pomoshtnik?period=${p}`}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${
              p === period ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-200"
            }`}
          >
            {PERIODI[p]}
          </Link>
        ))}
      </div>

      <div className="mb-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Chislo ime="Отворили балончето" st={o?.hora_otvorili ?? 0} pod={`души · ${o?.otvaryaniya ?? 0} пъти`} />
        <Chislo ime="Време отворено" st={vreme(o?.mediana_sek)} pod={`обикновено · средно ${vreme(o?.sredno_sek)}`} />
        <Chislo ime="Готови теми" st={o?.gotovi ?? 0} pod="натиснати (безплатни)" />
        <Chislo ime="Свободни въпроси" st={o?.vaprosi ?? 0} pod={`от ${o?.hora ?? 0} души`} />
        <Chislo ime="AI отговори" st={o?.ai ?? 0} pod={`средно за ${sekundi(o?.sredno_ms)}`} />
        <Chislo ime="Разход" st={usd(o?.razhod_usd)} pod={o?.ai ? `≈ ${usd((Number(o.razhod_usd) || 0) / o.ai)} на въпрос` : undefined} />
        <Chislo ime="Спрени от лимит" st={(o?.limit_chovek ?? 0) + (o?.tavan ?? 0)} pod={`на човек ${o?.limit_chovek ?? 0} · таван ${o?.tavan ?? 0}`} />
        <Chislo ime="Грешки" st={o?.greshki ?? 0} />
      </div>

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">По дни</h2>
      <div className="mb-8 overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500">
            <tr>
              <th className="px-3 py-2">Ден</th>
              <th className="px-3 py-2">Отворили</th>
              <th className="px-3 py-2">Време</th>
              <th className="px-3 py-2">Готови</th>
              <th className="px-3 py-2">Въпроси</th>
              <th className="px-3 py-2">Души</th>
              <th className="px-3 py-2">AI</th>
              <th className="px-3 py-2">Спрени</th>
              <th className="px-3 py-2">Разход</th>
            </tr>
          </thead>
          <tbody>
            {(st?.dni ?? []).map((d) => (
              <tr key={d.den} className="border-t border-slate-100">
                <td className="whitespace-nowrap px-3 py-2 font-medium">{denIme(d.den)}</td>
                <td className="px-3 py-2">{d.hora_otvorili}</td>
                <td className="whitespace-nowrap px-3 py-2">{vreme(d.sredno_sek)}</td>
                <td className="px-3 py-2">{d.gotovi}</td>
                <td className="px-3 py-2">{d.vaprosi}</td>
                <td className="px-3 py-2">{d.hora}</td>
                <td className="px-3 py-2">{d.ai}</td>
                <td className="px-3 py-2">{d.limit_chovek + d.tavan}</td>
                <td className="whitespace-nowrap px-3 py-2">
                  {usd(d.razhod_usd)}
                  <span className="text-xs text-slate-400"> / {TAVAN_DEN_USD} $</span>
                </td>
              </tr>
            ))}
            {(st?.dni ?? []).length === 0 && (
              <tr>
                <td colSpan={9} className="px-3 py-6 text-center text-slate-500">
                  Още няма данни за този период.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">
        Последните въпроси (какво питат хората)
      </h2>
      <ul className="mb-8 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
        {(st?.posledni ?? []).map((v, i) => {
          const [ime, klas] = REZULTAT[v.rezultat] ?? [v.rezultat, "bg-slate-100 text-slate-600"];
          return (
            <li key={i} className="px-4 py-3 text-sm">
              <div className="mb-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                <span>{chas(v.sazdaden)}</span>
                <span className={`rounded-full px-2 py-0.5 font-semibold ${klas}`}>{ime}</span>
                {v.ms ? <span>{sekundi(v.ms)}</span> : null}
                {Number(v.razhod_usd) > 0 && <span>{usd(v.razhod_usd)}</span>}
              </div>
              <p className="font-semibold text-slate-900">„{v.vapros}“</p>
              {v.otgovor && (
                <details className="mt-1">
                  <summary className="cursor-pointer text-xs text-slate-500">Отговорът</summary>
                  <p className="mt-1 whitespace-pre-line text-slate-600">{v.otgovor}</p>
                </details>
              )}
            </li>
          );
        })}
        {(st?.posledni ?? []).length === 0 && (
          <li className="px-4 py-6 text-center text-sm text-slate-500">Още няма въпроси за този период.</li>
        )}
      </ul>

      <p className="text-xs text-slate-500">
        Модел {POMOSHTNIK_MODEL}. Лимити: {NA_AKAUNT} въпроса на профил и {NA_IP} на IP на ден, таван {TAVAN_DEN_USD} $ на ден и{" "}
        {TAVAN_MESEC_USD} $ на месец. Стигне ли се таван, помощникът отговаря само с готовите теми. Готовите теми са
        безплатни. Въпросите се пазят 90 дни, без име и без IP. „Време“ е колко е стоял отворен прозорецът; броенето
        започва от 02.01.2027 вечерта. Админите не се броят в отварянията.
      </p>
    </div>
  );
}
