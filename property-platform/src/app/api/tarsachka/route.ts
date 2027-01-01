import { napraviIndeks } from "@/lib/tarsachka";

// Индексът на търсачката в менюто. Само статични данни от кода, затова
// се прави веднъж при build и браузърът го тегли чак при отваряне.
export const dynamic = "force-static";

export function GET() {
  return Response.json(napraviIndeks(), {
    headers: { "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400" },
  });
}
