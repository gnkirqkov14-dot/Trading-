import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import { TarsenePishi } from "@/components/tarsene-pishi";
import { TarseneButoni } from "@/components/tarsene-butoni";
import {
  budzhetTekst,
  faktiNaTarsene,
  mestoNaTarsene,
  predi,
  zaglavieNaTarsene,
  type TarseneDetaili,
} from "@/lib/tarseniya";

export const metadata: Metadata = {
  title: "Търся имот",
  robots: { index: false },
};

export default async function TarsenePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { user, isAdmin } = await statusNaPosetitelya();
  if (!user) redirect(`/login?redirectTo=/tarsya-imot/${id}`);

  const supabase = await createClient();
  const { data } = await supabase.rpc("tarsene", { p_id: id });
  const t = data as TarseneDetaili | null;
  if (!t) notFound();

  const aktivno = t.status === "aktivno" && new Date(t.izticha_na) > new Date();
  const fakti = faktiNaTarsene(t);

  // Купувачът вижда кой му е писал по това търсене.
  let razgovori: { drug: string; ime: string; posledno: string; tekst: string }[] = [];
  let veche = false;
  if (t.moe) {
    const { data: msgs } = await supabase
      .from("tarsene_saobshteniya")
      .select("from_user_id, to_user_id, content, created_at")
      .eq("tarsene_id", t.id)
      .order("created_at", { ascending: false });
    const vidyani = new Set<string>();
    for (const m of msgs ?? []) {
      const drug = m.from_user_id === user.id ? m.to_user_id : m.from_user_id;
      if (vidyani.has(drug)) continue;
      vidyani.add(drug);
      razgovori.push({ drug, ime: "", posledno: m.created_at, tekst: m.content });
    }
    razgovori = await Promise.all(
      razgovori.map(async (r) => {
        const { data: ime } = await supabase.rpc("ime_na_profil", { p_id: r.drug });
        return { ...r, ime: ime ?? "Потребител" };
      }),
    );
  } else {
    const { count } = await supabase
      .from("tarsene_saobshteniya")
      .select("id", { count: "exact", head: true })
      .eq("tarsene_id", t.id)
      .eq("from_user_id", user.id);
    veche = (count ?? 0) > 0;
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <Link href="/tarsya-imot" className="text-sm text-slate-500 hover:underline">
        ← Всички търсения
      </Link>

      <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-start justify-between gap-3">
          <span className="rounded-full bg-accent-50 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-accent-700">
            {t.vid_sdelka === "rent" ? "Търси наем" : "Търси покупка"}
          </span>
          <span className="text-xs text-slate-400">Публикувано {predi(t.created_at)}</span>
        </div>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">{zaglavieNaTarsene(t)}</h1>
        <p className="mt-1 font-medium text-slate-700">{mestoNaTarsene(t)}</p>
        <p className="mt-3 text-lg">
          <span className="font-bold text-slate-900">{budzhetTekst(t)}</span>
          {fakti.length > 0 && <span className="text-slate-600"> · {fakti.join(" · ")}</span>}
        </p>
        {t.iziskvaniya && (
          <div className="mt-4">
            <p className="text-sm font-semibold text-slate-500">Изисквания</p>
            <p className="mt-1 whitespace-pre-line text-slate-800">{t.iziskvaniya}</p>
          </div>
        )}
        {!aktivno && (
          <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">
            {t.status === "skrito"
              ? "Търсенето е скрито от админа."
              : "Търсенето не е активно и не се вижда от другите."}
          </p>
        )}
        {(t.moe || isAdmin) && (
          <div className="mt-5 border-t border-slate-100 pt-4">
            <TarseneButoni id={t.id} aktivno={aktivno} moe={t.moe} admin={isAdmin} />
          </div>
        )}
      </div>

      {t.moe ? (
        <section className="mt-8">
          <h2 className="text-lg font-bold text-slate-900">
            Предложения ({razgovori.length})
          </h2>
          {razgovori.length === 0 ? (
            <p className="mt-3 rounded-2xl border border-dashed border-slate-300 p-6 text-center text-slate-500">
              Още никой не ти е писал. Ще ти пратим имейл, когато някой собственик ти предложи имот.
            </p>
          ) : (
            <ul className="mt-3 divide-y divide-slate-200 rounded-2xl border border-slate-200">
              {razgovori.map((r) => (
                <li key={r.drug}>
                  <Link
                    href={`/tarsya-imot/${t.id}/razgovor/${r.drug}`}
                    className="flex flex-col gap-1 p-4 hover:bg-slate-50"
                  >
                    <span className="flex justify-between">
                      <span className="font-medium text-slate-900">{r.ime}</span>
                      <span className="text-xs text-slate-400">
                        {new Date(r.posledno).toLocaleDateString("bg-BG")}
                      </span>
                    </span>
                    <span className="truncate text-sm text-slate-600">{r.tekst}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : aktivno ? (
        <section className="mt-8 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-lg font-bold text-slate-900">Имаш такъв имот?</h2>
          {t.otklyuchen ? (
            <>
              <p className="mt-1 text-slate-600">
                Свържи се директно с {t.ime ?? "купувача"}. Кажи какъв е имотът, къде е и на каква цена.
              </p>
              {t.telefon && (
                <div className="mt-4 flex items-center gap-3 rounded-xl bg-slate-50 p-4">
                  <span className="text-sm text-slate-500">Телефон:</span>
                  <a
                    href={`tel:${t.telefon.replace(/\s/g, "")}`}
                    className="text-lg font-bold text-slate-900 hover:underline"
                  >
                    {t.telefon}
                  </a>
                </div>
              )}
              <div className="mt-5">
                {veche ? (
                  <Link
                    href={`/tarsya-imot/${t.id}/razgovor/${t.kupuvach_id}`}
                    className="inline-block rounded-full bg-slate-900 px-5 py-2.5 font-bold text-white hover:bg-slate-700"
                  >
                    Към разговора
                  </Link>
                ) : (
                  <TarsenePishi
                    tarseneId={t.id}
                    doUserId={null}
                    placeholder="Здравейте, имам имот, който може да ви хареса: …"
                    sledTova={`/tarsya-imot/${t.id}/razgovor/${t.kupuvach_id}`}
                  />
                )}
              </div>
            </>
          ) : (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-5">
              <p className="font-semibold text-amber-900">
                🔒 Телефонът на купувача и писането до него се отключват с абонамент.
              </p>
              <p className="mt-1 text-sm text-amber-800">
                Така купувачите получават само сериозни предложения от собственици.
              </p>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
