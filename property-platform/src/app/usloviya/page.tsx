/*
 * ⚠️ ЧЕРНОВА — ТЕКСТЪТ ТРЯБВА ДА БЪДЕ ПРЕГЛЕДАН ОТ ЮРИСТ ПРЕДИ ПУСКАНЕ НА
 * ИСТИНСКИ ПЛАЩАНИЯ. Написан е по ЗЗП и ЗЕТ, но не е правна консултация.
 * При промяна смени POSLEDNA_PROMYANA, а при промяна на условията за
 * абонамента — и SAGLASIE_VERSIYA в lib/abonament-tekst.ts.
 */
import type { Metadata } from "next";
import Link from "next/link";
import { SUPPORT_EMAIL } from "@/lib/listing-labels";
import { TARGOVETS } from "@/lib/abonament-tekst";

export const metadata: Metadata = {
  title: "Условия за ползване",
  description:
    "Условията за ползване на imotpoint.com.",
  alternates: { canonical: "/usloviya" },
};

// 21.12.2026: абонаментът е спрян и махнат от условията (решение на
// собственика). Старият текст за абонамента е в историята на git.
const POSLEDNA_PROMYANA = "21 декември 2026 г.";

function Razdel({
  zaglavie,
  children,
}: {
  zaglavie: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-10">
      <h2 className="text-xl font-semibold text-slate-900">{zaglavie}</h2>
      <div className="mt-3 flex flex-col gap-3 text-slate-700">{children}</div>
    </section>
  );
}

const spisak = "flex list-disc flex-col gap-1.5 pl-5";

export default function UsloviyaPage() {
  const poshta = (
    <a
      href={`mailto:${SUPPORT_EMAIL}`}
      className="font-medium text-slate-900 underline underline-offset-2"
    >
      {SUPPORT_EMAIL}
    </a>
  );

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-3xl font-semibold text-slate-900">
        Условия за ползване
      </h1>
      <p className="mt-2 text-sm text-slate-500">
        Последна промяна: {POSLEDNA_PROMYANA}
      </p>

      <Razdel zaglavie="1. Какво предлагаме">
        <ul className={spisak}>
          <li>
            Разглеждането на обявите и публикуването на обява са безплатни.
          </li>
          <li>
            За пълните детайли на обява (всички снимки, описание, адрес, място
            на картата, телефона и името на собственика) е нужна безплатна
            регистрация с телефон.
          </li>
        </ul>
        <p>
          Ние не сме страна по сделките между собственици и купувачи или
          наематели, не сме посредник и не проверяваме имотите. Провери
          документите, преди да платиш —{" "}
          <Link href="/proverka-na-imot" className="underline">
            виж как
          </Link>
          .
        </p>
      </Razdel>

      <Razdel zaglavie="2. Профил">
        <p>
          За профил ти трябват имейл и телефон. Отговаряш данните да са верни
          и да пазиш паролата си. Един човек — един профил.
        </p>
      </Razdel>

      <Razdel zaglavie="3. Как може да се ползват контактите">
        <ul className={spisak}>
          <li>
            Само за да се свържеш със собственика по повод конкретната обява.
          </li>
          <li>
            Забранено е събирането, копирането, препродаването на контактите
            или ползването им за реклама, масови обаждания или съобщения.
          </li>
          <li>
            Броят на отворените обяви е ограничен (до 40 на час и до 120 на
            денонощие), за да пазим собствениците от злоупотреби.
          </li>
          <li>
            При нарушение можем да спрем профила.
          </li>
        </ul>
        <p>
          Собствениците публикуват телефона си, за да бъдат потърсени за
          обявата. Собственик, който не иска контактът му да се показва, може
          да ни пише от{" "}
          <Link href="/mahnete-kontakta-mi" className="underline">
            „Махнете контакта ми“
          </Link>
          .
        </p>
      </Razdel>

      <Razdel zaglavie="4. Обявите">
        <p>
          Всеки собственик отговаря за верността на обявата си. Обяви от
          агенции не се допускат. Можем да спрем обява или профил, които
          нарушават тези условия или закона.
        </p>
      </Razdel>

      <Razdel zaglavie="5. Отговорност">
        <p>
          Правим всичко сайтът да работи без прекъсване, но не можем да го
          гарантираме. Не отговаряме за съдържанието на обявите и за сделките
          между потребителите. Това не ограничава правата ти като потребител
          по закон.
        </p>
      </Razdel>

      <Razdel zaglavie="6. Лични данни">
        <p>
          Как обработваме данните ти е описано в{" "}
          <Link href="/poveritelnost" className="underline">
            Политиката за поверителност
          </Link>
          .
        </p>
      </Razdel>

      <Razdel zaglavie="7. Промени и спорове">
        <p>
          Можем да променяме тези условия. За съществени промени ще пишем на
          имейла ти предварително. Приложимо е българското право.
        </p>
        <p>
          Ако имаш оплакване, пиши ни на {poshta} — отговаряме до 14 дни. Можеш
          да се обърнеш и към Комисията за защита на потребителите (
          <a
            href="https://kzp.bg"
            target="_blank"
            rel="noreferrer"
            className="underline"
          >
            kzp.bg
          </a>
          ), включително към секторните помирителни комисии за извънсъдебно
          решаване на спора.
        </p>
      </Razdel>

      <section className="mt-10 border-t border-slate-200 pt-6 text-sm text-slate-500">
        <h2 className="font-semibold text-slate-700">Данни за търговеца</h2>
        <p className="mt-2">
          {TARGOVETS.ime}, ЕИК {TARGOVETS.eik}, седалище и адрес на управление:{" "}
          {TARGOVETS.adres}. Имейл: {poshta}.
        </p>
      </section>
    </div>
  );
}
