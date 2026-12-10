import Link from "next/link";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "@/lib/actions/auth";
import { Logo } from "@/components/logo";
import { MobileNav, type NavLink } from "@/components/mobile-nav";

export async function SiteHeader() {
  const { user, isAdmin, abonat } = await statusNaPosetitelya();

  // Има ли обява, за която собственикът трябва да каже „още е актуална“
  // или „продадена/отдадена“ — тогава червена лента на всяка страница.
  let chakashtiObyavi = 0;
  if (user && !isAdmin) {
    const supabase = await createClient();
    const { count } = await supabase
      .from("listings")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id)
      .gte("reminder_count", 1)
      .in("status", ["active", "expired", "archived"]);
    chakashtiObyavi = count ?? 0;
  }

  const sectionLinks: NavLink[] = [
    { href: "/listings?type=sale", label: "Продажби" },
    { href: "/listings?type=rent", label: "Наеми" },
    // Обявите на строителите са собствен сегмент: друг купувач, друг
    // въпрос („кога е готово“ вместо „кога мога да го видя“).
    { href: "/listings?builder=1", label: "От инвеститор" },
    { href: "/listings", label: "Всички обяви" },
    { href: "/polezno", label: "Полезно" },
    { href: "/about", label: "За нас" },
    abonat
      ? { href: "/moyat-abonament", label: "Моят абонамент" }
      : { href: "/abonament", label: "Абонамент" },
  ];

  const accountLinks: NavLink[] = user
    ? [
        ...(isAdmin ? [{ href: "/admin", label: "Админ" }] : []),
        { href: "/dashboard", label: "Моят профил" },
        { href: "/dashboard/messages", label: "Съобщения" },
      ]
    : [{ href: "/login", label: "Вход" }];

  const navLinkClassName =
    "whitespace-nowrap rounded-full px-2.5 py-2 font-semibold text-slate-600 2xl:px-4 transition hover:bg-slate-100 hover:text-slate-900";

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-xl">
      <div className="relative mx-auto flex h-[4.75rem] max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className="flex shrink-0 items-center">
          <Logo />
        </Link>

        {/* Широк екран: всичко е на един ред. */}
        <nav className="hidden items-center gap-1 text-[0.92rem] xl:flex">
          {sectionLinks.map((link) => (
            <Link key={link.href} href={link.href} className={navLinkClassName}>
              {link.label}
            </Link>
          ))}
          <span className="w-2" />
          {accountLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-full border border-slate-200 bg-white px-4 py-2 font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50"
            >
              {link.label}
            </Link>
          ))}
          {user ? (
            <form action={signOut}>
              <button type="submit" className={navLinkClassName}>
                Изход
              </button>
            </form>
          ) : (
            <Link
              href="/register"
              className="whitespace-nowrap rounded-full bg-slate-900 px-5 py-2.5 font-bold text-white shadow-[0_10px_24px_-12px_rgba(15,36,56,0.8)] transition hover:bg-slate-700"
            >
              Публикувай обява
            </Link>
          )}
        </nav>

        {/* Телефон: само призивът + меню, за да не се чупи на два реда. */}
        <div className="flex items-center gap-2 xl:hidden">
          {!user && (
            <Link
              href="/register"
              className="whitespace-nowrap rounded-full bg-slate-900 px-3.5 py-2.5 text-[0.82rem] font-bold text-white"
            >
              Публикувай
            </Link>
          )}
          <MobileNav
            links={[...sectionLinks, ...accountLinks]}
            isLoggedIn={Boolean(user)}
          />
        </div>
      </div>
      {chakashtiObyavi > 0 && (
        <Link
          href="/dashboard"
          className="block bg-red-600 px-4 py-2.5 text-center text-sm font-extrabold uppercase tracking-wide text-white hover:bg-red-700 sm:text-base"
        >
          {chakashtiObyavi === 1
            ? "Обявата ти чака отговор"
            : `${chakashtiObyavi} твои обяви чакат отговор`}
          : още ли е актуална, или е продадена/отдадена? Натисни тук
        </Link>
      )}
    </header>
  );
}
