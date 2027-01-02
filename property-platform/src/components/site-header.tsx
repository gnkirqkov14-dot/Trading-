import Link from "next/link";
import { statusNaPosetitelya } from "@/lib/status-abonat";
import { PLASHTANIYA_SPRENI } from "@/lib/abonament-cena";
import { createClient } from "@/lib/supabase/server";
import { AccountMenu } from "@/components/account-menu";
import { Logo } from "@/components/logo";
import { MobileNav, type NavLink } from "@/components/mobile-nav";
import { Tarsachka } from "@/components/tarsachka";
import { AppZaglavie } from "@/components/app-zaglavie";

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

  // Хедърът на компютър е разделен на две групи: обявите (основното)
  // и „Полезно“ + „Абонамент“. „За нас“ и „Всички обяви“ живеят във
  // футъра, а профилните линкове — в едно падащо меню „Профил ▾“.
  const listingLinks: NavLink[] = [
    { href: "/listings?type=sale", label: "Продажби" },
    { href: "/listings?type=rent", label: "Наеми" },
    // Обявите на строителите са собствен сегмент: друг купувач, друг
    // въпрос („кога е готово“ вместо „кога мога да го видя“).
    { href: "/listings?builder=1", label: "От инвеститор" },
    { href: "/karta", label: "Карта", novo: true },
    // Обратната посока: купувачът казва какво търси, собственикът предлага.
    { href: "/tarsya-imot", label: "Търся имот" },
  ];

  const accountLinks: NavLink[] = user
    ? [
        ...(isAdmin ? [{ href: "/admin", label: "Админ" }] : []),
        { href: "/dashboard", label: "Моят профил" },
        { href: "/dashboard/messages", label: "Съобщения" },
        ...(abonat && !PLASHTANIYA_SPRENI
          ? [{ href: "/moyat-abonament", label: "Моят абонамент" }]
          : []),
      ]
    : [];

  const publishHref = user ? "/dashboard/listings/new" : "/register";

  const navLinkClassName =
    "whitespace-nowrap rounded-full px-2 py-2 font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 xl:px-3.5";

  // Телефонното меню показва всичко в списък — там място има.
  const mobileLinks: NavLink[] = [
    ...listingLinks,
    { href: "/listings", label: "Всички обяви" },
    { href: "/polezno", label: "Полезно" },
    ...(abonat || PLASHTANIYA_SPRENI
      ? []
      : [{ href: "/abonament", label: "Абонамент" }]),
    ...(user ? accountLinks : [{ href: "/login", label: "Вход" }]),
    { href: "/kak-raboti", label: "Как работи сайтът" },
    { href: "/about", label: "За нас" },
  ];

  const initial =
    (user?.user_metadata?.full_name as string | undefined)?.trim()[0] ??
    user?.email?.[0] ??
    "П";

  return (
    <header data-app-header className="sticky top-0 z-40 border-b border-slate-200 bg-white/80 backdrop-blur-xl">
      <div className="relative mx-auto flex h-[4.75rem] max-w-6xl items-center justify-between gap-2 px-4 lg:gap-4">
        <Link href="/" data-app-skrij className="flex shrink-0 items-center">
          <Logo />
        </Link>
        <AppZaglavie />

        {/* Компютър / лаптоп: обяви | полезно + абонамент, по средата. */}
        <nav data-tur="menyu" className="hidden flex-1 items-center justify-center gap-0.5 text-[0.9rem] lg:flex xl:text-[0.95rem]">
          {listingLinks.map((link) => (
            <Link key={link.href} href={link.href} className={navLinkClassName}>
              {link.label}
            </Link>
          ))}
          <span aria-hidden className="mx-1 h-5 w-px bg-slate-200 xl:mx-2" />
          <Link href="/polezno" className={navLinkClassName}>
            Полезно
          </Link>
          {!abonat && !PLASHTANIYA_SPRENI && (
            <Link
              href="/abonament"
              className="whitespace-nowrap rounded-full px-2.5 py-2 font-semibold text-accent-700 transition hover:bg-accent-50 xl:px-3.5"
            >
              Абонамент
            </Link>
          )}
        </nav>

        <div className="hidden shrink-0 items-center gap-1 text-[0.95rem] lg:flex xl:gap-2">
          {/* Сайтът стана голям: търсачка за страници, инструменти и теми. */}
          <Tarsachka variant="desktop" klavishi />
          {user ? (
            <AccountMenu links={accountLinks} initial={initial} />
          ) : (
            <Link
              href="/login"
              className="whitespace-nowrap rounded-full px-3.5 py-2 font-semibold text-slate-700 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Вход
            </Link>
          )}
          <Link
            href={publishHref}
            data-tur="publikuvai"
            className="whitespace-nowrap rounded-full bg-slate-900 px-5 py-2.5 font-bold text-white shadow-[0_10px_24px_-12px_rgba(15,36,56,0.8)] transition hover:bg-slate-700"
          >
            <span className="xl:hidden">Публикувай</span>
            <span className="hidden xl:inline">Публикувай обява</span>
          </Link>
        </div>

        {/* Телефон и таблет: само призивът + меню. */}
        <div className="flex items-center gap-1.5 lg:hidden">
          {!user && (
            <Link
              href="/register"
              data-tur="publikuvai"
              data-app-skrij
              className="whitespace-nowrap rounded-full bg-slate-900 px-3 py-2.5 text-[0.82rem] font-bold text-white min-[400px]:px-3.5"
            >
              Публикувай
            </Link>
          )}
          <Tarsachka variant="mobile" />
          <MobileNav links={mobileLinks} isLoggedIn={Boolean(user)} />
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
