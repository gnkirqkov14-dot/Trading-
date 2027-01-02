import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/dal";
import { createAdminClient } from "@/lib/supabase/admin";
import { pokanaHtml, pokanaTema } from "@/lib/email";
import { izpratiPokana } from "@/lib/actions/pokani";

export const metadata: Metadata = { title: "Покана към собственик" };

/**
 * /admin/pokana?listing=<id>: лична покана към собственика на внесена
 * обява да я поеме. Показва и другите внесени обяви със същия телефон
 * (инвеститорите често имат няколко), преглед на писмото и бутон за
 * изпращане. Линкът в писмото е еднократен, за 14 дни.
 */
export default async function PokanaPage({
  searchParams,
}: {
  searchParams: Promise<{ listing?: string; izpratena?: string }>;
}) {
  await requireAdmin();
  const { listing, izpratena } = await searchParams;
  const admin = createAdminClient();

  if (!listing || !admin) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <h1 className="text-2xl font-semibold">Покана към собственик</h1>
        <p className="mt-4 text-slate-600">
          Отвори тази страница от предложение по внесена обява (бутон
          „Покани собственика“ в Предложения за цена).
        </p>
      </div>
    );
  }

  const { data: admini } = await admin.from("profiles").select("id").eq("is_admin", true);
  const adminIds = (admini ?? []).map((r) => r.id);

  const { data: glavna } = await admin
    .from("listings")
    .select("id, title, price, phone, user_id, status")
    .eq("id", listing)
    .maybeSingle();

  const vnesena = glavna ? adminIds.includes(glavna.user_id) : false;

  const { data: sashtiyaTel } = glavna?.phone
    ? await admin
        .from("listings")
        .select("id, title, price, status")
        .eq("phone", glavna.phone)
        .in("user_id", adminIds)
        .in("status", ["active", "inactive"])
        .order("created_at", { ascending: false })
        .limit(30)
    : { data: [] };
  const obyavi = [
    ...(glavna && vnesena ? [glavna] : []),
    ...(sashtiyaTel ?? []).filter((o) => o.id !== glavna?.id),
  ];

  const { data: predl } = await admin
    .from("predlozheniya_cena")
    .select("cena")
    .in("listing_id", obyavi.map((o) => o.id).concat(listing))
    .eq("status", "novo")
    .order("cena", { ascending: false })
    .limit(1);
  const cena = predl?.[0]?.cena ? Number(predl[0].cena) : null;

  const { data: predishni } = await admin
    .from("pokani_poemane")
    .select("email, created_at, izpolzvana_na, izticha_na")
    .overlaps("listing_ids", [listing])
    .order("created_at", { ascending: false })
    .limit(5);

  const danni = {
    obyavi: obyavi.map((o) => ({ id: o.id, title: o.title })),
    link: "https://imotpoint.com/poemi/…",
    predlozhenie: cena,
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Покана към собственик</h1>
        <Link href="/dashboard/predlozheniya" className="text-sm text-slate-500 underline">
          Предложения за цена
        </Link>
      </div>

      {izpratena && (
        <p className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-emerald-800">
          Поканата е изпратена. Щом собственикът натисне линка и се
          регистрира, обявите минават на негово име.
        </p>
      )}

      {!glavna ? (
        <p className="text-slate-600">Обявата не е намерена.</p>
      ) : !vnesena ? (
        <p className="text-slate-600">
          Тази обява вече има собственик в сайта. Покана не е нужна.
        </p>
      ) : (
        <form action={izpratiPokana} className="space-y-6">
          <input type="hidden" name="nazad" value={`listing=${encodeURIComponent(listing)}`} />
          <section>
            <h2 className="mb-2 font-semibold">
              Обяви с телефон {glavna.phone} ({obyavi.length})
            </h2>
            <ul className="space-y-2">
              {obyavi.map((o) => (
                <li key={o.id} className="flex items-start gap-2">
                  <input
                    type="checkbox"
                    name="obyava"
                    value={o.id}
                    defaultChecked
                    className="mt-1"
                  />
                  <Link href={`/listings/${o.id}`} className="underline" target="_blank">
                    {o.title}
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <label className="block">
            <span className="text-sm font-medium">Имейл на собственика</span>
            <input
              type="email"
              name="email"
              required
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
              placeholder="ime@primer.bg"
            />
          </label>

          <label className="block">
            <span className="text-sm font-medium">Предложение в писмото (€, по желание)</span>
            <input
              name="predlozhenie"
              defaultValue={cena ?? ""}
              inputMode="numeric"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <section>
            <h2 className="mb-2 font-semibold">Как изглежда писмото</h2>
            <p className="text-sm text-slate-500">Тема: {pokanaTema(danni)}</p>
            <div
              className="mt-2 rounded-lg border border-slate-200 bg-white p-4 text-sm [&_a]:underline [&_li]:ml-5 [&_li]:list-disc [&_p]:my-2"
              dangerouslySetInnerHTML={{ __html: pokanaHtml(danni) }}
            />
          </section>

          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-5 py-2.5 font-semibold text-white hover:bg-teal-800"
          >
            Изпрати поканата
          </button>
        </form>
      )}

      {predishni && predishni.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-2 font-semibold">Изпратени покани за тази обява</h2>
          <ul className="space-y-1 text-sm text-slate-600">
            {predishni.map((p) => (
              <li key={p.created_at}>
                {p.email} · {new Date(p.created_at).toLocaleString("bg-BG", { timeZone: "Europe/Sofia" })} ·{" "}
                {p.izpolzvana_na
                  ? "поета"
                  : new Date(p.izticha_na) < new Date()
                    ? "изтекла"
                    : "чака"}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
