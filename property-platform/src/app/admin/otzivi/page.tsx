import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import { CEL_IME, type OtzivCel } from "@/lib/otzivi";
import { SkriyOtzivButon } from "./skriy-buton";

export const metadata: Metadata = { title: "Админ панел — отзиви" };

type Red = {
  id: string;
  user_id: string | null;
  ime: string | null;
  zvezdi: number;
  tekst: string | null;
  iztochnik: "sait" | "prilozhenie" | "svalyane";
  cel: OtzivCel | null;
  polezna: "da" | "otchasti" | "ne" | null;
  listing_id: string | null;
  skrit: boolean;
  created_at: string;
};

const IZTOCHNIK = { sait: "Сайт", prilozhenie: "Приложение", svalyane: "Сваляне на обява" };
const POLEZNA = { da: "Да", otchasti: "Отчасти", ne: "Не" };

/**
 * /admin/otzivi: всички отзиви (и недоволните, и на гости) — звезди, „какво
 * да подобрим“, откъде е дошъл. Бутон „Скрий“ маха отзив от публичната
 * секция. Публично се виждат само нескрити 4–5 звезди с текст от влезли.
 */
export default async function AdminOtziviPage() {
  await requireAdmin();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("otzivi" as never)
    .select("id, user_id, ime, zvezdi, tekst, iztochnik, cel, polezna, listing_id, skrit, created_at")
    .order("created_at", { ascending: false })
    .limit(500);
  const redove = (data ?? []) as unknown as Red[];

  const broy = redove.length;
  const sredno = broy ? redove.reduce((s, r) => s + r.zvezdi, 0) / broy : 0;
  const pri = redove.filter((r) => r.iztochnik === "svalyane");
  const polezni = pri.filter((r) => r.polezna === "da").length;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link href="/admin" className="text-sm text-slate-500 underline">
        ← Админ панел
      </Link>
      <h1 className="mt-2 text-2xl font-semibold">Отзиви</h1>
      {error && (
        <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
          Таблицата с отзивите още я няма в базата (идва със сливането).
        </p>
      )}

      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kutiya zaglavie="Отзиви" stoynost={String(broy)} />
        <Kutiya zaglavie="Средно" stoynost={broy ? `${sredno.toFixed(1)} ★` : "—"} />
        <Kutiya zaglavie="При сваляне на обява" stoynost={String(pri.length)} />
        <Kutiya
          zaglavie="„Полезна ли беше?“ — Да"
          stoynost={pri.length ? `${polezni} от ${pri.length}` : "—"}
        />
      </div>

      <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white">
        {redove.length === 0 && (
          <li className="p-6 text-center text-slate-500">Още няма отзиви.</li>
        )}
        {redove.map((r) => (
          <li key={r.id} className={`flex flex-col gap-2 p-4 sm:flex-row sm:justify-between ${r.skrit ? "opacity-50" : ""}`}>
            <div className="min-w-0">
              <p className="text-amber-500">
                {"★".repeat(r.zvezdi)}
                <span className="text-slate-300">{"★".repeat(5 - r.zvezdi)}</span>
              </p>
              <p className="mt-1 text-slate-900">{r.tekst ?? <i className="text-slate-400">без текст</i>}</p>
              <p className="mt-1 text-xs text-slate-500">
                {r.ime ?? (r.user_id ? "Потребител без име" : "Гост")} ·{" "}
                {IZTOCHNIK[r.iztochnik]}
                {r.cel && <> · цел: {CEL_IME[r.cel]}</>}
                {r.polezna && <> · полезна: <b>{POLEZNA[r.polezna]}</b></>}
                {r.listing_id && (
                  <>
                    {" "}·{" "}
                    <Link href={`/listings/${r.listing_id}`} className="underline">
                      обявата
                    </Link>
                  </>
                )}{" "}
                ·{" "}
                {new Date(r.created_at).toLocaleString("bg-BG", { timeZone: "Europe/Sofia" })}
                {r.user_id && (
                  <>
                    {" "}·{" "}
                    <Link href={`/admin/users/${r.user_id}`} className="underline">
                      профил
                    </Link>
                  </>
                )}
              </p>
              {!r.skrit && r.user_id && r.zvezdi >= 4 && r.tekst && (
                <p className="mt-1 text-xs font-semibold text-emerald-700">Вижда се публично</p>
              )}
            </div>
            <SkriyOtzivButon id={r.id} skrit={r.skrit} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Kutiya({ zaglavie, stoynost }: { zaglavie: string; stoynost: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3">
      <p className="text-xs text-slate-500">{zaglavie}</p>
      <p className="mt-1 text-xl font-semibold text-slate-900">{stoynost}</p>
    </div>
  );
}
