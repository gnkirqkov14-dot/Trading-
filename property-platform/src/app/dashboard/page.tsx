import type { Metadata } from "next";
import { after } from "next/server";
import Link from "next/link";
import { getAuthedUser, getProfile } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import { MyListings, type MyListing } from "@/components/my-listings";
import { PixelEvent } from "@/components/pixel-event";
import { SaobshteniyaOtAdmina } from "@/components/saobshteniya-ot-admina";
import { notifyAdminOfSignup } from "@/lib/notify-signup";
import { Tur } from "@/components/tur";
import { OstaviOtzivButon } from "@/components/otzivi/otziv-forma";

export const metadata: Metadata = { title: "Моят профил" };

export default async function DashboardPage({
  searchParams,
}: {
  // `?registered=1` слага `signUp` веднага след успешна регистрация —
  // само тогава се праща `CompleteRegistration` към Meta Pixel.
  searchParams: Promise<{ registered?: string }>;
}) {
  const { registered } = await searchParams;
  const user = await getAuthedUser();

  // Собственикът иска да знае за всяка нова регистрация. Върви след
  // отговора, за да не чака никой Resend, и се обажда само първия път —
  // бележката е на самия профил.
  const supabase = await createClient();
  after(() => notifyAdminOfSignup(supabase));

  const profile = await getProfile();

  const { data: listings } = await supabase
    .from("listings")
    .select(
      "id, title, type, property_type, price, status, reminder_count, last_confirmed_at",
    )
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  const activeCount = (listings ?? []).filter(
    (l) => l.status === "active",
  ).length;

  return (
    <div className="mx-auto max-w-3xl px-4 py-12">
      {registered === "1" && <PixelEvent name="CompleteRegistration" />}
      <SaobshteniyaOtAdmina userId={user.id} />
      <Tur id="profil" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">
            Здравей, {profile?.name || user.email}
          </h1>
          <p className="mt-2 text-slate-500">
            {activeCount} активни обяви (публикуването е безплатно и
            неограничено)
          </p>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm text-slate-500">
            <Link
              href="/dashboard/profile"
              data-tur="profil-nastroyki"
              className="underline hover:text-slate-900"
            >
              Настройки на профила
            </Link>
            <Link
              href="/dashboard/predlozheniya"
              className="underline hover:text-slate-900"
            >
              Предложения за цена
            </Link>
          </div>
        </div>
        <Link
          href="/dashboard/listings/new"
          data-tur="profil-obyava"
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Публикувай обява
        </Link>
      </div>

      <h2 className="mb-4 mt-10 text-lg font-semibold">Моите обяви</h2>
      <div data-tur="profil-obyavi">
        <MyListings listings={(listings ?? []) as MyListing[]} />
      </div>

      {/* Отзив — тук е мястото му и в приложението (там долната част на
          сайта е скрита на повечето екрани). */}
      <div className="mt-10 flex flex-col items-start gap-3 rounded-[22px] bg-[#FFF3C4] p-5 ring-1 ring-[#FFD84D] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-semibold text-[#0F2B47]">Как ти се струва imotpoint?</p>
          <p className="text-sm text-[#6B7A8C]">
            Звезди и едно изречение какво да подобрим.{" "}
            <Link href="/otzivi" className="underline hover:text-[#0F2B47]">
              Виж отзивите
            </Link>
          </p>
        </div>
        <OstaviOtzivButon className="rounded-full bg-[#FFC83D] font-extrabold text-[#0F2B47] shadow-[0_6px_18px_-6px_rgba(230,160,0,0.7)] transition hover:bg-[#FFB800] active:scale-[0.97] px-6 py-3 text-base">
          ★ Остави отзив
        </OstaviOtzivButon>
      </div>
    </div>
  );
}
