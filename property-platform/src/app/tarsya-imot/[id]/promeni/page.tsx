import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import { TarseneForma } from "@/components/tarsene-forma";
import type { TarseneDetaili } from "@/lib/tarseniya";

export const metadata: Metadata = { title: "Промени търсенето", robots: { index: false } };

export default async function PromeniPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { user } = await statusNaPosetitelya();
  if (!user) redirect(`/login?redirectTo=/tarsya-imot/${id}/promeni`);

  const supabase = await createClient();
  const { data } = await supabase.rpc("tarsene", { p_id: id });
  const t = data as TarseneDetaili | null;
  if (!t || !t.moe) notFound();

  const { data: grad } = await supabase
    .from("cities")
    .select("id, name, region, municipality, is_village")
    .eq("id", t.city_id)
    .single();
  if (!grad) notFound();

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href={`/tarsya-imot/${id}`} className="text-sm text-slate-500 hover:underline">
        ← Обратно към търсенето
      </Link>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Промени търсенето</h1>
      <div className="mt-8">
        <TarseneForma
          nachalno={{
            id: t.id,
            vidSdelka: t.vid_sdelka,
            vidImot: t.vid_imot,
            grad,
            kvartali: t.kvartali_ids ?? [],
            budzhet: t.budzhet_do,
            plosht: t.plosht_ot,
            stai: t.stai_ot,
            iziskvaniya: t.iziskvaniya,
          }}
        />
      </div>
    </div>
  );
}
