import type { Metadata } from "next";
import Link from "next/link";
import { requireAdmin } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import { PismaZaDostapButon } from "@/components/pisma-za-dostap-buton";

export const metadata: Metadata = { title: "Админ панел — потребители" };

type ProfileRow = {
  id: string;
  name: string | null;
  email: string | null;
  phone: string | null;
  created_at: string;
  subscription_plan: string | null;
  is_admin: boolean;
};

function formatDateTime(value: string) {
  return new Date(value).toLocaleString("bg-BG", {
    timeZone: "Europe/Sofia",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  await requireAdmin();
  const tarsi = ((await searchParams).q ?? "").trim().toLowerCase();
  const supabase = await createClient();

  const [
    { data: profiles },
    { data: listingOwners },
    { data: statsRows },
    { data: stateRows },
    { data: gradRows },
    { data: chakashtiPisma },
  ] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          // Без `email`: колоната е заключена за четене (виж миграциите) и
          // ако се поиска тук, пада цялата заявка — списъкът излизаше
          // празен. Имейлите идват отделно през admin_get_profile_emails.
          "id, name, phone, created_at, subscription_plan, is_admin",
        )
        .order("created_at", { ascending: false }),
      // Само пуснатите от хората: внесените от imot.bg са над 1000 и
      // заявката спираше на хилядния ред, та бройките излизаха грешни.
      supabase.from("listings").select("user_id").is("source_url", null),
      // Сметката по часовник е в базата: денят е софийски, а сървърът е
      // другаде — пък и четенето на времето в компонент е нечисто.
      supabase.rpc("admin_signup_stats"),
      // Потвърден ли е имейлът и влизал ли е изобщо — живее в auth.users,
      // до което приложението няма пряк достъп.
      supabase.rpc("admin_user_states"),
      // Приблизителен град по IP при регистрация (само за новите).
      supabase.rpc("admin_gradove_potrebiteli"),
      // Потвърдените на ръка, които още не са получили писмо за това.
      supabase.rpc("admin_pisma_za_dostap_chakashti", {}),
    ]);

  const bezImeyl = (profiles ?? []) as Omit<ProfileRow, "email">[];
  const { data: emailRows } = bezImeyl.length
    ? await supabase.rpc("admin_get_profile_emails", {
        profile_ids: bezImeyl.map((row) => row.id),
      })
    : { data: [] as { id: string; email: string | null }[] };
  const emailById = new Map(
    (emailRows ?? []).map((row) => [row.id, row.email]),
  );
  const vsichki: ProfileRow[] = bezImeyl.map((row) => ({
    ...row,
    email: emailById.get(row.id) ?? null,
  }));
  // Търсене по име, имейл или телефон. Телефонът се сравнява само по
  // цифрите, за да хваща и „0888 123 456“, и „+359888123456“.
  const cifri = tarsi.replace(/\D/g, "").replace(/^(359|0)/, "");
  const rows = tarsi
    ? vsichki.filter(
        (row) =>
          row.name?.toLowerCase().includes(tarsi) ||
          row.email?.toLowerCase().includes(tarsi) ||
          (cifri.length >= 3 &&
            (row.phone ?? "").replace(/\D/g, "").includes(cifri)),
      )
    : vsichki;

  // Броят пуснати обяви на човек се смята тук, вместо с отделна заявка
  // за всеки ред — така базата се пита веднъж.
  const listingCounts = new Map<string, number>();
  for (const row of listingOwners ?? []) {
    const id = (row as { user_id: string }).user_id;
    listingCounts.set(id, (listingCounts.get(id) ?? 0) + 1);
  }

  const states = new Map(
    (stateRows ?? []).map((row) => [row.user_id, row]),
  );

  const gradNa = new Map(
    (gradRows ?? []).map((row) => [row.id, row.grad_ip]),
  );
  const poGradove = new Map<string, number>();
  for (const g of gradNa.values()) {
    poGradove.set(g, (poGradove.get(g) ?? 0) + 1);
  }
  const gradove = [...poGradove.entries()].sort((a, b) => b[1] - a[1]);

  const counts = statsRows?.[0];
  const stats = [
    { label: "Общо", value: counts?.total ?? vsichki.length },
    { label: "Днес", value: counts?.today ?? 0 },
    { label: "Тази седмица", value: counts?.this_week ?? 0 },
    {
      label: "С обява",
      value: vsichki.filter((row) => listingCounts.get(row.id)).length,
    },
    {
      label: "Не са влизали",
      value: vsichki.filter((row) => !states.get(row.id)?.last_sign_in_at).length,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Админ панел — потребители</h1>
        <div className="flex gap-4 text-sm">
          <Link
            href="/admin"
            className="text-slate-500 underline underline-offset-2 hover:text-slate-900"
          >
            Обяви
          </Link>
          <Link
            href="/admin/statistika"
            className="font-semibold text-emerald-700 underline underline-offset-2 hover:text-emerald-900"
          >
            Статистика
          </Link>
          <Link
            href="/admin/contacts"
            className="text-slate-500 underline underline-offset-2 hover:text-slate-900"
          >
            Контакти
          </Link>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-5">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white px-4 py-3"
          >
            <p className="text-xs uppercase tracking-wide text-slate-500">
              {stat.label}
            </p>
            <p className="text-2xl font-semibold">{stat.value}</p>
          </div>
        ))}
      </div>

      {!!chakashtiPisma?.length && (
        <PismaZaDostapButon chakashti={chakashtiPisma.length} />
      )}

      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-4">
        <p className="mb-2 text-sm font-semibold text-slate-900">
          По градове{" "}
          <span className="font-normal text-slate-500">
            (приблизително, по IP при регистрация; само новите)
          </span>
        </p>
        {gradove.length === 0 ? (
          <p className="text-sm text-slate-500">
            Още няма. Ще се попълва с новите регистрации.
          </p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {gradove.map(([g, n]) => (
              <span
                key={g}
                className="rounded-full bg-slate-100 px-3 py-1 text-sm text-slate-700"
              >
                {g} · <b>{n}</b>
              </span>
            ))}
          </div>
        )}
      </div>

      <form className="mb-4 flex flex-wrap gap-2" action="/admin/users">
        <input
          type="search"
          name="q"
          defaultValue={tarsi}
          placeholder="Търси по име, имейл или телефон"
          className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Търси
        </button>
        {tarsi && (
          <Link
            href="/admin/users"
            className="self-center text-sm text-slate-500 underline underline-offset-2"
          >
            Изчисти
          </Link>
        )}
      </form>

      <p className="mb-4 text-sm text-slate-500">
        {tarsi
          ? `Намерени: ${rows.length}. `
          : "Най-новите са най-отгоре. За всяка нова регистрация получаваш и писмо. "}
        Натисни името, за да отвориш профила с всичките обяви на човека.
      </p>

      {rows.length === 0 ? (
        <p className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-slate-600">
          {tarsi ? "Няма такъв потребител." : "Още няма регистрирани потребители."}
        </p>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="w-full min-w-[980px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Име</th>
                <th className="px-4 py-3 font-medium">Имейл</th>
                <th className="px-4 py-3 font-medium">Телефон</th>
                <th className="px-4 py-3 font-medium">Град (IP)</th>
                <th className="px-4 py-3 font-medium">Регистриран</th>
                <th className="px-4 py-3 font-medium">Докъде стигна</th>
                <th className="px-4 py-3 text-right font-medium">Обяви</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((row) => (
                <tr key={row.id} className="align-top">
                  <td className="whitespace-nowrap px-4 py-3">
                    <Link
                      href={`/admin/users/${row.id}`}
                      className="font-medium text-slate-900 underline underline-offset-2"
                    >
                      {row.name?.trim() || "(без име)"}
                    </Link>
                    {row.is_admin && (
                      <span className="ml-2 rounded bg-slate-900 px-1.5 py-0.5 text-xs text-white">
                        админ
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {row.email ? (
                      <a
                        href={`mailto:${row.email}`}
                        className="text-slate-700 underline underline-offset-2"
                      >
                        {row.email}
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3">
                    {row.phone || <span className="text-slate-400">—</span>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {gradNa.get(row.id) ?? (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                    {formatDateTime(row.created_at)}
                  </td>
                  <td className="px-4 py-3">
                    {(() => {
                      const state = states.get(row.id);
                      if (!state?.email_confirmed_at) {
                        return (
                          <span className="text-amber-700">
                            не е потвърдил имейла
                          </span>
                        );
                      }
                      if (!state.last_sign_in_at) {
                        return (
                          <span className="text-amber-700">
                            потвърди, но не е влизал
                          </span>
                        );
                      }
                      return (
                        <span className="text-slate-600">
                          влизал на {formatDateTime(state.last_sign_in_at)}
                        </span>
                      );
                    })()}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Link
                      href={`/admin/users/${row.id}`}
                      className="underline underline-offset-2"
                    >
                      {listingCounts.get(row.id) ?? 0}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
