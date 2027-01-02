import Link from "next/link";
import { PLASHTANIYA_SPRENI } from "@/lib/abonament-cena";
import { BiskvitkiVrazka } from "@/components/biskvitki-lenta";
import { Logo } from "@/components/logo";
import { OstaviOtzivButon } from "@/components/otzivi/otziv-forma";
import { SUPPORT_EMAIL } from "@/lib/listing-labels";
import { SEO_CITIES } from "@/lib/seo-cities";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      {/* „Остави отзив“ — на всяка страница, и в приложението. Жълта и
          видима по желание на собственика. */}
      <div className="bg-[#FFD84D]">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-7 text-center sm:flex-row sm:justify-between sm:text-left">
          <div>
            <p className="text-2xl tracking-[0.15em] text-[#0F2B47]" aria-hidden>
              ★★★★★
            </p>
            <p className="mt-1 font-display text-xl font-semibold text-[#0F2B47]">
              Как ти се струва imotpoint?
            </p>
            <p className="text-sm text-[#0F2B47]/80">
              Дай звезди и ни кажи с едно изречение какво да подобрим.
            </p>
          </div>
          <div className="flex flex-col items-center gap-2 sm:items-end">
            <OstaviOtzivButon className="rounded-full bg-[#0F2B47] px-7 py-3.5 text-base font-extrabold text-[#FFD84D] shadow-lg transition hover:bg-[#1a3d5f] active:scale-[0.97]">
              ★ Остави отзив
            </OstaviOtzivButon>
            <Link href="/otzivi" className="text-sm font-semibold text-[#0F2B47] underline underline-offset-4">
              Отзиви от потребители
            </Link>
          </div>
        </div>
      </div>
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:justify-between">
        <Logo />

        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/listings" className="hover:text-slate-900">
            Обяви
          </Link>
          <Link href="/polezno" className="hover:text-slate-900">
            Полезно
          </Link>
          <Link href="/proverka-na-imot" className="hover:text-slate-900">
            Проверка на имот
          </Link>
          <Link href="/ocenka-na-imot" className="hover:text-slate-900">
            Колко струва моят имот?
          </Link>
          <Link href="/kak-raboti" className="hover:text-slate-900">
            Как работи сайтът
          </Link>
          <Link href="/about" className="hover:text-slate-900">
            За нас
          </Link>
          <Link href="/register" className="hover:text-slate-900">
            Публикувай безплатно
          </Link>
          <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-slate-900">
            {SUPPORT_EMAIL}
          </a>
          {!PLASHTANIYA_SPRENI && (
            <Link href="/abonament" className="hover:text-slate-900">
              Абонамент
            </Link>
          )}
          <Link href="/usloviya" className="hover:text-slate-900">
            Условия за ползване
          </Link>
          <Link href="/poveritelnost" className="hover:text-slate-900">
            Поверителност
          </Link>
          <Link href="/mahnete-kontakta-mi" className="hover:text-slate-900">
            Махнете контакта ми
          </Link>
          <BiskvitkiVrazka />
        </nav>

        <p className="text-xs text-slate-400">
          © {new Date().getFullYear()} Имоти без посредници
        </p>
      </div>

      {/* Линкове към градските страници от всяка страница — така Google
          ги открива и разбира, че са важни. */}
      <nav className="mx-auto max-w-6xl px-4 pb-6 text-center text-xs text-slate-400 sm:text-left">
        Имоти по градове:{" "}
        {SEO_CITIES.map((city, index) => (
          <span key={city.slug}>
            {index > 0 && " · "}
            <Link href={`/imoti/${city.slug}`} className="hover:text-slate-900">
              {city.name}
            </Link>
          </span>
        ))}
      </nav>
    </footer>
  );
}
