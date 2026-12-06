import Link from "next/link";
import { BiskvitkiVrazka } from "@/components/biskvitki-lenta";
import { Logo } from "@/components/logo";
import { SUPPORT_EMAIL } from "@/lib/listing-labels";
import { SEO_CITIES } from "@/lib/seo-cities";
import { TARGOVETS } from "@/lib/abonament-tekst";

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-8 text-sm text-slate-500 sm:flex-row sm:justify-between">
        <Logo />

        <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2">
          <Link href="/listings" className="hover:text-slate-900">
            Обяви
          </Link>
          <Link href="/proverka-na-imot" className="hover:text-slate-900">
            Проверка на имот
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
          <Link href="/abonament" className="hover:text-slate-900">
            Абонамент
          </Link>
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

      <p className="mx-auto max-w-6xl px-4 pb-4 text-center text-xs text-slate-400 sm:text-left">
        {TARGOVETS.ime}, ЕИК {TARGOVETS.eik}, {TARGOVETS.adres}, тел.{" "}
        <a href={`tel:${TARGOVETS.telefonHref}`} className="hover:text-slate-900">
          {TARGOVETS.telefon}
        </a>
        ,{" "}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-slate-900">
          {SUPPORT_EMAIL}
        </a>
      </p>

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
