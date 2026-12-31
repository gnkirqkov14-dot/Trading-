import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import { TarsenePishi } from "@/components/tarsene-pishi";
import { mestoNaTarsene, zaglavieNaTarsene, type TarseneDetaili } from "@/lib/tarseniya";

export const metadata: Metadata = { title: "Разговор по търсене", robots: { index: false } };

export default async function RazgovorPage({
  params,
}: {
  params: Promise<{ id: string; otherUserId: string }>;
}) {
  const { id, otherUserId } = await params;
  const { user } = await statusNaPosetitelya();
  if (!user) redirect(`/login?redirectTo=/tarsya-imot/${id}/razgovor/${otherUserId}`);

  const supabase = await createClient();
  const [{ data: td }, { data: ime }, { data: msgs }] = await Promise.all([
    supabase.rpc("tarsene", { p_id: id }),
    supabase.rpc("ime_na_profil", { p_id: otherUserId }),
    supabase
      .from("tarsene_saobshteniya")
      .select("id, from_user_id, content, created_at")
      .eq("tarsene_id", id)
      .or(
        `and(from_user_id.eq.${user.id},to_user_id.eq.${otherUserId}),and(from_user_id.eq.${otherUserId},to_user_id.eq.${user.id})`,
      )
      .order("created_at", { ascending: true }),
  ]);

  const t = td as TarseneDetaili | null;
  const thread = msgs ?? [];
  // Затворено търсене не се връща на чужди, но разговорът си остава.
  if (!t && thread.length === 0) notFound();

  const azSamKupuvach = t?.moe ?? false;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <Link href="/dashboard/messages" className="text-sm text-slate-500 hover:underline">
        ← Всички съобщения
      </Link>
      <h1 className="mt-2 text-xl font-semibold">{ime ?? "Потребител"}</h1>
      {t && (
        <Link href={`/tarsya-imot/${t.id}`} className="text-sm text-slate-500 hover:underline">
          Търсене: {zaglavieNaTarsene(t)}, {mestoNaTarsene(t)}
        </Link>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {thread.length === 0 && (
          <p className="text-center text-sm text-slate-400">
            Все още няма съобщения. Напиши първото.
          </p>
        )}
        {thread.map((m) => {
          const mine = m.from_user_id === user.id;
          return (
            <div
              key={m.id}
              className={`max-w-[80%] rounded-2xl px-4 py-2 text-sm ${
                mine ? "self-end bg-slate-900 text-white" : "self-start bg-slate-100 text-slate-900"
              }`}
            >
              <p className="whitespace-pre-line">{m.content}</p>
              <p className={`mt-1 text-[11px] ${mine ? "text-slate-300" : "text-slate-400"}`}>
                {new Date(m.created_at).toLocaleString("bg-BG", { timeZone: "Europe/Sofia" })}
              </p>
            </div>
          );
        })}
      </div>

      {t && (
        <div className="mt-6">
          <TarsenePishi
            tarseneId={id}
            doUserId={azSamKupuvach ? otherUserId : null}
          />
        </div>
      )}
    </div>
  );
}
