/**
 * Повтаря заявка към Supabase, ако върне грешка.
 *
 * При натоварване базата понякога прекъсва заявка за каталога (лимитът
 * за гостите е 3 секунди) и PostgREST връща HTTP 500. Тогава сайтът
 * показваше „0 обяви“, въпреки че обявите си стоят в базата. Второ или
 * трето пускане след кратка пауза обикновено минава. Ако и то не мине,
 * страницата показва съобщение с бутон „Опитай пак“, а не празен каталог.
 *
 * `napravi` трябва да построи заявката наново при всеки опит —
 * builder-ът на supabase-js се изпълнява веднъж, когато го await-нем.
 */
export async function sPovtorenie<T extends { error: unknown }>(
  napravi: () => PromiseLike<T>,
  pauzi: number[] = [250, 750],
): Promise<T> {
  let rezultat = await napravi();
  for (const pauza of pauzi) {
    if (!rezultat.error) break;
    await new Promise((r) => setTimeout(r, pauza));
    rezultat = await napravi();
  }
  if (rezultat.error) {
    console.error("Supabase заявката не мина и след повторение", rezultat.error);
  }
  return rezultat;
}
