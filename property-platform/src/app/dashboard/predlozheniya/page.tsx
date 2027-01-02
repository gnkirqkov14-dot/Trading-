import type { Metadata } from "next";
import Link from "next/link";
import { getAuthedUser, getProfile } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import { PredlozhenieButoni } from "@/components/predlozhenie-butoni";
import type { PredlozhenieStatus } from "@/lib/types/database";

export const metadata: Metadata = { title: "Предложения за цена" };

const evro = (n: number) => `${Number(n).toLocaleString("bg-BG")} €`;
const data = (s: string) =>
  new Date(s).toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
    day: "numeric",
    month: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const ETIKET: Record<PredlozhenieStatus, [string, string]> = {
  novo: ["Чака отговор", "bg-amber-100 text-amber-800"],
  prieto: ["Прието", "bg-emerald-100 text-emerald-800"],
  otkazano: ["Отказано", "bg-slate-100 text-slate-600"],
  ottegleno: ["Оттеглено", "bg-slate-100 text-slate-500"],
};

function Etiket({ s }: { s: PredlozhenieStatus }) {
  const [t, k] = ETIKET[s];
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${k}`}>
      {t}
    </span>
  );
}

type MoeRed = {
  id: string;
  cena: number;
  status: PredlozhenieStatus;
  created_at: string;
  listing_id: string;
  listings: { title: string; price: number | null } | null;
};

export default async function PredlozheniyaPage() {
  const user = await getAuthedUser();
  const profile = await getProfile();
  const supabase = await createClient();

  const [{ data: zaMen }, { data: moiRaw }] = await Promise.all([
    supabase.rpc("predlozheniya_za_men"),
    supabase
      .from("predlozheniya_cena")
      .select("id, cena, status, created_at, listing_id, listings(title, price)")
      .eq("ot_user_id", user.id)
      .neq("status", "ottegleno")
      .order("created_at", { ascending: false })
      .limit(50),
  ]);
  const poluchenI = zaMen ?? [];
  const moi = (moiRaw ?? []) as unknown as MoeRed[];
  const admin = Boolean(profile?.is_admin);

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <Link href="/dashboard" className="text-sm text-slate-500 underline">
        ← Моят профил
      </Link>
      <h1 className="mt-4 text-2xl font-semibold">Предложения за цена</h1>

      <h2 className="mb-3 mt-8 text-lg font-semibold">
        {admin ? "Получени (всички обяви)" : "Получени по моите обяви"}
      </h2>
      {poluchenI.length === 0 ? (
        <p className="text-slate-500">Още няма предложения.</p>
      ) : (
        <ul className="space-y-3">
          {poluchenI.map((p) => {
            const razlika =
              p.iskana_cena && p.iskana_cena > 0
                ? Math.round((1 - p.cena / p.iskana_cena) * 100)
                : null;
            return (
              <li
                key={p.id}
                className="rounded-2xl border border-slate-200 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <Link
                    href={`/listings/${p.listing_id}`}
                    className="font-medium text-slate-900 underline"
                  >
                    {p.zaglavie}
                  </Link>
                  <Etiket s={p.status} />
                </div>
                <p className="mt-2 text-xl font-semibold text-slate-900">
                  {evro(p.cena)}
                  {p.iskana_cena ? (
                    <span className="ml-2 text-sm font-normal text-slate-500">
                      при искани {evro(p.iskana_cena)}
                      {razlika !== null && razlika !== 0
                        ? razlika > 0
                          ? ` (−${razlika}%)`
                          : ` (+${-razlika}%)`
                        : ""}
                    </span>
                  ) : null}
                </p>
                {p.zabelezhka && (
                  <p className="mt-1 text-sm text-slate-600">
                    „{p.zabelezhka}“
                  </p>
                )}
                <p className="mt-2 text-sm text-slate-600">
                  {p.ot_ime || "Купувач"}
                  {p.ot_telefon && (
                    <>
                      {" · "}
                      <a href={`tel:${p.ot_telefon}`} className="underline">
                        {p.ot_telefon}
                      </a>
                    </>
                  )}
                  {" · "}
                  {data(p.created_at)}
                  {admin && p.na_admin && (
                    <span className="ml-2 rounded bg-sky-100 px-1.5 py-0.5 text-xs text-sky-800">
                      внесена обява: предай на собственика
                    </span>
                  )}
                  {admin && p.na_admin && (
                    <Link
                      href={`/admin/pokana?listing=${p.listing_id}`}
                      className="ml-2 text-xs font-medium text-teal-700 underline"
                    >
                      Покани собственика
                    </Link>
                  )}
                </p>
                {p.status === "novo" && (
                  <div className="mt-3">
                    <PredlozhenieButoni id={p.id} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mb-3 mt-10 text-lg font-semibold">Моите предложения</h2>
      {moi.length === 0 ? (
        <p className="text-slate-500">
          Не си предлагал цена. Отвори обява и натисни „Предложи цена“.
        </p>
      ) : (
        <ul className="space-y-2">
          {moi.map((m) => (
            <li
              key={m.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3"
            >
              <Link
                href={`/listings/${m.listing_id}`}
                className="text-slate-900 underline"
              >
                {m.listings?.title ?? "Обява"}
              </Link>
              <span className="flex items-center gap-2 text-sm">
                <strong>{evro(m.cena)}</strong>
                <Etiket s={m.status} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
