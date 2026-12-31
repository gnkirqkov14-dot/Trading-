import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import { PROPERTY_TYPE_LABELS } from "@/lib/listing-labels";

export const metadata: Metadata = { title: "Моите търсения", robots: { index: false } };

export default async function MoiTarseniyaPage() {
  const { user } = await statusNaPosetitelya();
  if (!user) redirect("/login?redirectTo=/tarsya-imot/moi");

  const supabase = await createClient();
  const { data } = await supabase
    .from("tarseniya")
    .select("id, vid_sdelka, vid_imot, status, izticha_na, created_at, cities(name)")
    .eq("user_id", user.id)
    .neq("status", "iztrito")
    .order("created_at", { ascending: false });

  const redove = (data ?? []) as unknown as {
    id: string;
    vid_sdelka: "sale" | "rent";
    vid_imot: keyof typeof PROPERTY_TYPE_LABELS;
    status: string;
    izticha_na: string;
    created_at: string;
    cities: { name: string } | null;
  }[];

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/tarsya-imot" className="text-sm text-slate-500 hover:underline">
        ← Търся имот
      </Link>
      <div className="mt-2 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-slate-900">Моите търсения</h1>
        <Link href="/tarsya-imot/novo" className="rounded-full bg-slate-900 px-4 py-2 text-sm font-bold text-white hover:bg-slate-700">
          Ново търсене
        </Link>
      </div>
      {redove.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-slate-500">
          Още нямаш търсения.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-slate-200 rounded-2xl border border-slate-200">
          {redove.map((r) => {
            const aktivno = r.status === "aktivno" && new Date(r.izticha_na) > new Date();
            return (
              <li key={r.id}>
                <Link href={`/tarsya-imot/${r.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-slate-50">
                  <span>
                    <span className="font-medium text-slate-900">
                      {PROPERTY_TYPE_LABELS[r.vid_imot]} {r.vid_sdelka === "rent" ? "под наем" : "за покупка"}
                    </span>
                    <span className="text-slate-500"> · {r.cities?.name}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                      aktivno ? "bg-accent-50 text-accent-800" : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {aktivno
                      ? `активно до ${new Date(r.izticha_na).toLocaleDateString("bg-BG")}`
                      : r.status === "skrito"
                        ? "скрито"
                        : "затворено"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
