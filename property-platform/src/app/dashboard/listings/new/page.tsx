import type { Metadata } from "next";
import { getAuthedUser, getProfile } from "@/lib/supabase/dal";
import { createClient } from "@/lib/supabase/server";
import { DEFAULT_LISTING_LIMIT, SUPPORT_EMAIL } from "@/lib/listing-labels";
import { NewListingMode } from "@/components/new-listing-mode";
import { Tur } from "@/components/tur";

export const metadata: Metadata = { title: "Нова обява" };

export default async function NewListingPage() {
  const user = await getAuthedUser();
  const supabase = await createClient();

  // Населените места вече са 5267 — не се теглят наготово, а се търсят
  // динамично в SettlementSearch. Кварталите са само за 4-те големи града
  // (31 реда), затова остават както са.
  const [{ data: neighborhoods }, profile, { count }] =
    await Promise.all([
      supabase.from("neighborhoods").select("id, city_id, name").order("name"),
      getProfile(),
      supabase
        .from("listings")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]);

  const listingLimit = profile?.listing_limit ?? DEFAULT_LISTING_LIMIT;
  const listingCount = count ?? 0;
  // Внесените обяви се водят на админа, затова за него лимит няма.
  const atLimit = !profile?.is_admin && listingCount >= listingLimit;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Нова обява</h1>
      {!atLimit && <Tur id="nova-obyava" />}
      {atLimit ? (
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-amber-800">
          Достигна лимита от {listingLimit} обяви за един акаунт (в момента
          имаш {listingCount}). Ако имаш нужда от повече (напр. строителна
          фирма с няколко имота), пиши ни на {SUPPORT_EMAIL} и ще вдигнем
          лимита ти.
        </p>
      ) : (
        <div data-tur="nova-forma">
        <NewListingMode
          userId={user.id}
          neighborhoods={neighborhoods ?? []}
          profilePhone={profile?.phone ?? ""}
          // Ключът никога не стига до браузъра — оттук тръгва само дали
          // въпросникът изобщо да се показва.
          aiEnabled={Boolean(process.env.ANTHROPIC_API_KEY)}
        />
        </div>
      )}
    </div>
  );
}
