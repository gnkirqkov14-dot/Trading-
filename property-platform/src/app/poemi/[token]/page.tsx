import type { Metadata } from "next";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { poemiObyavite } from "@/lib/actions/pokani";

export const metadata: Metadata = {
  title: "Поемете обявата си",
  robots: { index: false, follow: false },
};

/**
 * Лична страница от поканата (/admin/pokana). Няма публичен бутон: само
 * който има линка, може да поеме точно тези обяви, веднъж, до 14 дни.
 */
export default async function PoemiPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const admin = createAdminClient();
  const { data: pokana } = admin
    ? await admin
        .from("pokani_poemane")
        .select("listing_ids, izticha_na, izpolzvana_na")
        .eq("token", token)
        .maybeSingle()
    : { data: null };

  const kutiya = (zaglavie: string, tekst: React.ReactNode) => (
    <div className="mx-auto max-w-xl px-4 py-16">
      <h1 className="text-2xl font-semibold">{zaglavie}</h1>
      <div className="mt-4 space-y-4 text-slate-700">{tekst}</div>
    </div>
  );

  if (!pokana) {
    return kutiya("Линкът не е валиден", <p>Проверете дали сте отворили целия линк от писмото.</p>);
  }
  if (pokana.izpolzvana_na) {
    return kutiya(
      "Обявата вече е поета",
      <p>
        Линкът е използван. Влезте в <Link href="/dashboard" className="underline">профила си</Link>,
        за да видите обявите и предложенията.
      </p>,
    );
  }
  if (new Date(pokana.izticha_na) < new Date()) {
    return kutiya(
      "Линкът е изтекъл",
      <p>Отговорете на писмото и ще ви изпратим нов линк.</p>,
    );
  }

  const { data: obyavi } = await admin!
    .from("listings")
    .select("id, title")
    .in("id", pokana.listing_ids);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const tuk = `/poemi/${token}`;
  const { data: profil } = user
    ? await admin!.from("profiles").select("is_admin").eq("id", user.id).maybeSingle()
    : { data: null };
  if (profil?.is_admin) {
    return kutiya(
      "Това е линкът на собственика",
      <p>
        Влязъл си с админ профил, затова тук не можеш да поемеш обявите.
        Собственикът ще ги поеме от своя профил. Линкът работи и чака него.
      </p>,
    );
  }

  return kutiya(
    (obyavi?.length ?? 0) > 1 ? "Поемете обявите си" : "Поемете обявата си",
    <>
      <p>След като поемете, ще виждате предложенията за цена, запитванията и гледанията, и ще управлявате обявата сами. Безплатно е.</p>
      <ul className="list-disc space-y-1 pl-5">
        {(obyavi ?? []).map((o) => (
          <li key={o.id}>
            <Link href={`/listings/${o.id}`} className="underline">
              {o.title}
            </Link>
          </li>
        ))}
      </ul>
      {user ? (
        <form action={poemiObyavite.bind(null, token)}>
          <button
            type="submit"
            className="rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800"
          >
            Да, това е моят имот. Поеми
          </button>
        </form>
      ) : (
        <div className="flex flex-wrap gap-3">
          <Link
            href={`/register?redirectTo=${encodeURIComponent(tuk)}`}
            className="rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white hover:bg-teal-800"
          >
            Регистрирайте се безплатно
          </Link>
          <Link
            href={`/login?redirectTo=${encodeURIComponent(tuk)}`}
            className="rounded-lg border border-slate-300 px-5 py-3 font-semibold hover:bg-slate-50"
          >
            Вече имам профил
          </Link>
        </div>
      )}
    </>,
  );
}
