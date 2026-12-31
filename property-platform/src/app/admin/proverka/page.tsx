import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { ProverkaImot } from "@/components/admin-karta/proverka";

export const metadata: Metadata = {
  title: "Провери имот лесно (тест)",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

const ID_RE = /^\d{5}(\.\d{1,4}){2,4}$/;

type ZaPreglead = {
  id: string;
  cadnum: string;
  created_at: string;
  klient: string;
};

/** Заявки, при които програмата не е сигурна в резюмето и чакат админ. */
async function chakatRachno(): Promise<ZaPreglead[]> {
  const admin = createAdminClient();
  if (!admin) return [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const db = admin as unknown as { from: (t: string) => any };
  const { data } = await db
    .from("tejesti_zayavki")
    .select("id,cadnum,created_at,created_by")
    .eq("status", "greshka")
    .ilike("greshka", "%Неясна справка%")
    .order("created_at", { ascending: true })
    .limit(50);
  const redove = (data ?? []) as {
    id: string;
    cadnum: string;
    created_at: string;
    created_by: string | null;
  }[];
  const imena = new Map<string, string>();
  for (const uid of new Set(
    redove.map((r) => r.created_by).filter((x): x is string => !!x),
  )) {
    const { data: u } = await admin.auth.admin.getUserById(uid);
    const meta = (u?.user?.user_metadata ?? {}) as {
      full_name?: string;
      name?: string;
    };
    imena.set(
      uid,
      [meta.full_name ?? meta.name, u?.user?.email]
        .filter(Boolean)
        .join(", ") || "непознат",
    );
  }
  return redove.map((r) => ({
    id: r.id,
    cadnum: r.cadnum,
    created_at: r.created_at,
    klient: r.created_by
      ? (imena.get(r.created_by) ?? "непознат")
      : "без профил",
  }));
}

// ТЕСТ, само за админ.
export default async function ProverkaPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string }>;
}) {
  await requireAdmin();
  const { id } = await searchParams;
  const nachalnoId = id && ID_RE.test(id) ? id : null;
  const rachno = await chakatRachno();

  return (
    <>
      {rachno.length > 0 && (
        <section className="mx-auto mt-6 max-w-5xl px-4">
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4">
            <p className="font-semibold text-amber-950">
              Чакат ръчен преглед ({rachno.length})
            </p>
            <p className="text-xs text-amber-900">
              Клиентът вижда „Проверката се преглежда ръчно“, докато не одобриш
              резюмето.
            </p>
            <ul className="mt-2 divide-y divide-amber-200 text-sm">
              {rachno.map((r) => (
                <li
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2"
                >
                  <span>
                    <b className="tabular-nums">{r.cadnum}</b>
                    <span className="text-slate-600"> · {r.klient} · </span>
                    <span className="text-slate-600">
                      {new Date(r.created_at).toLocaleString("bg-BG", {
                        timeZone: "Europe/Sofia",
                      })}
                    </span>
                  </span>
                  <Link
                    href={`/admin/proverka?id=${encodeURIComponent(r.cadnum)}#tejesti`}
                    className="rounded-lg bg-brand-900 px-3 py-1 text-xs font-semibold text-white"
                  >
                    Прегледай
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <ProverkaImot
        key={nachalnoId ?? "prazno"}
        kluch={process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? null}
        nachalnoId={nachalnoId}
      />
    </>
  );
}
