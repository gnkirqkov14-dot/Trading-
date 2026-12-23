import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/supabase/dal";
import { formatPrice, STATUS_LABELS } from "@/lib/listing-labels";
import type { ListingStatus } from "@/lib/types/database";
import { createClient } from "@/lib/supabase/server";
import { AdminPishiForma } from "@/components/admin-pishi-forma";
import { AdminIztriyProfil } from "@/components/admin-iztriy-profil";

export const metadata: Metadata = { title: "Админ панел — профил" };

function formatDateTime(value: string | null | undefined) {
  if (!value) return null;
  return new Date(value).toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Профилът на един регистриран: данните му, докъде е стигнал и обявите,
 * които е пуснал сам. Внесените от imot.bg стоят на админа и са хиляди —
 * затова тук се броят, но не се изреждат.
 */
export default async function AdminUserPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin();
  const { id } = await params;
  const supabase = await createClient();

  const [
    { data: profile },
    { data: stateRows },
    { data: listings },
    { count: vneseni },
    { data: pisani },
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select(
        "id, name, phone, created_at, subscription_plan, subscription_expires_at, is_admin, listing_limit",
      )
      .eq("id", id)
      .maybeSingle(),
    supabase.rpc("admin_user_states"),
    supabase
      .from("listings")
      .select(
        "id, title, status, price, type, view_count, created_at, updated_at",
      )
      .eq("user_id", id)
      .is("source_url", null)
      .order("created_at", { ascending: false }),
    supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("user_id", id)
      .not("source_url", "is", null),
    supabase
      .from("admin_saobshteniya")
      .select("id, content, created_at, procheteno_na")
      .eq("user_id", id)
      .order("created_at", { ascending: false }),
  ]);

  if (!profile) notFound();
  // Имейлът е заключен за четене от таблицата — само през админ функцията.
  const { data: emailRows } = await supabase.rpc("admin_get_profile_emails", {
    profile_ids: [id],
  });
  const email = emailRows?.[0]?.email ?? null;
  const state = (stateRows ?? []).find((row) => row.user_id === id);
  const obqvi = listings ?? [];
  // Телефонът в обявата може да е различен от този в профила.
  const { data: telefoni } = obqvi.length
    ? await supabase.rpc("admin_telefoni_obyavi", {
        p_ids: obqvi.map((o) => o.id),
      })
    : { data: [] };
  const telefonNa = new Map(
    ((telefoni ?? []) as { id: string; phone: string }[]).map((r) => [
      r.id,
      r.phone,
    ]),
  );

  const poleta: [string, React.ReactNode][] = [
    [
      "Имейл",
      email ? (
        <a
          href={`mailto:${email}`}
          className="underline underline-offset-2"
        >
          {email}
        </a>
      ) : (
        "—"
      ),
    ],
    [
      "Телефон",
      profile.phone ? (
        <a
          href={`tel:${profile.phone}`}
          className="underline underline-offset-2"
        >
          {profile.phone}
        </a>
      ) : (
        "—"
      ),
    ],
    ["Регистриран", formatDateTime(profile.created_at)],
    ["Потвърдил имейла", formatDateTime(state?.email_confirmed_at) ?? "не"],
    [
      "Последно влизане",
      formatDateTime(state?.last_sign_in_at) ?? "не е влизал",
    ],
    ["План", profile.subscription_plan ?? "—"],
    ["Лимит обяви", String(profile.listing_limit ?? "—")],
  ];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <Link
        href="/admin/users"
        className="text-sm text-slate-500 underline underline-offset-2 hover:text-slate-900"
      >
        ← Всички потребители
      </Link>

      <h1 className="mt-4 text-2xl font-semibold">
        {profile.name?.trim() || "(без име)"}
        {profile.is_admin && (
          <span className="ml-2 rounded bg-slate-900 px-1.5 py-0.5 align-middle text-xs text-white">
            админ
          </span>
        )}
      </h1>

      <dl className="mt-6 grid grid-cols-1 gap-x-8 gap-y-3 rounded-xl border border-slate-200 bg-white p-5 text-sm sm:grid-cols-2">
        {poleta.map(([k, v]) => (
          <div
            key={k}
            className="flex justify-between gap-4 border-b border-slate-100 pb-2 sm:block sm:border-0 sm:pb-0"
          >
            <dt className="text-slate-500">{k}</dt>
            <dd className="font-medium text-slate-900">{v}</dd>
          </div>
        ))}
      </dl>

      {!profile.is_admin && (
        <section className="mt-10 rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-lg font-semibold">Пиши като администратор</h2>
          <p className="mt-1 text-sm text-slate-500">
            Човекът го вижда в профила си като съобщение от IMOT POINT и го
            получава на имейла си. Твоят личен имейл не се показва.
          </p>
          <AdminPishiForma userId={profile.id} />
          {(pisani ?? []).length > 0 && (
            <ul className="mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4">
              {(pisani ?? []).map((m) => (
                <li key={m.id} className="text-sm">
                  <p className="whitespace-pre-wrap text-slate-800">
                    {m.content}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {formatDateTime(m.created_at)} ·{" "}
                    {m.procheteno_na
                      ? `видяно в сайта на ${formatDateTime(m.procheteno_na)}`
                      : "още не е видяно в сайта"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <h2 className="mt-10 text-lg font-semibold">
        Пуснати обяви ({obqvi.length})
      </h2>
      {(vneseni ?? 0) > 0 && (
        <p className="mt-1 text-sm text-slate-500">
          Плюс {vneseni} внесени от imot.bg — те не се изреждат тук.
        </p>
      )}

      {obqvi.length === 0 ? (
        <p className="mt-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-slate-600">
          Още не е пуснал обява.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[760px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Обява</th>
                <th className="px-4 py-3 font-medium">Статус</th>
                <th className="px-4 py-3 font-medium">Телефон в обявата</th>
                <th className="px-4 py-3 text-right font-medium">Цена</th>
                <th className="px-4 py-3 text-right font-medium">Прегледи</th>
                <th className="px-4 py-3 font-medium">Пусната</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {obqvi.map((o) => (
                <tr key={o.id}>
                  <td className="px-4 py-3">
                    <Link
                      href={`/listings/${o.id}`}
                      className="underline underline-offset-2"
                    >
                      {o.title}
                    </Link>
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {STATUS_LABELS[o.status as ListingStatus] ?? o.status}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {telefonNa.get(o.id) || "—"}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right">
                    {formatPrice(o.price)}
                  </td>
                  <td className="px-4 py-3 text-right">{o.view_count ?? 0}</td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {formatDateTime(o.created_at)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {!profile.is_admin && (
        <AdminIztriyProfil userId={id} ime={profile.name?.trim() || ""} />
      )}
    </div>
  );
}
