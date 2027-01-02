import { test } from "node:test";
import assert from "node:assert/strict";
import { podgotvi, tarsiSOcenki } from "@/lib/tarsachka-tarsene";
import { NACHALNI, TEMI_POMOSHT, nameriTema, temaZaStranica, temiKatoZapisi } from "@/lib/pomoshtnik";
import { razhodUsd } from "@/lib/pomoshtnik-razhod";

const p = podgotvi(temiKatoZapisi());
const gotova = (q: string) => tarsiSOcenki(p, q, 1).find((o) => o.vsichki)?.zapis.href.slice(1);

test("въпросите намират правилната готова тема", () => {
  assert.equal(gotova("как да публикувам обява"), "publikuvai");
  assert.equal(gotova("искам да продам апартамент"), "publikuvai");
  assert.equal(gotova("предложи цена"), "predlozhi-cena");
  assert.equal(gotova("колко струва имотът ми"), "kolko-struva");
  assert.equal(gotova("как да пиша на собственика"), "pisha");
  assert.equal(gotova("продадох имота"), "prodadoh");
  assert.equal(gotova("безплатно ли е"), "bezplatno");
  assert.equal(gotova("karta"), "karta");
});

test("чужд въпрос няма готов отговор", () => {
  assert.equal(gotova("времето утре"), undefined);
});

test("всяка тема и всеки бутон сочат към нещо", () => {
  const idta = new Set(TEMI_POMOSHT.map((t) => t.id));
  assert.equal(idta.size, TEMI_POMOSHT.length, "повторено id");
  for (const id of NACHALNI) assert.ok(nameriTema(id), id);
  for (const t of TEMI_POMOSHT) {
    for (const o of t.oshte ?? []) assert.ok(idta.has(o), `${t.id} -> ${o}`);
    for (const d of t.deystviya) {
      assert.ok(d.href.startsWith("/") || d.href.startsWith("mailto:"), d.href);
      if (d.tur) assert.ok(d.href.includes("tur=1"), d.href);
    }
  }
});

test("темата за страницата: най-дългото съвпадение", () => {
  assert.equal(temaZaStranica("/dashboard/listings/new")?.id, "publikuvai");
  assert.equal(temaZaStranica("/dashboard")?.id, "prodadoh");
  assert.equal(temaZaStranica("/ceni/plovdiv/karshiyaka")?.id, "ceni");
  assert.equal(temaZaStranica("/"), undefined);
});

test("разходът: gpt-6-luna и непознат модел", () => {
  assert.equal(razhodUsd("gpt-6-luna", 1_000_000, 1_000_000), 0.6);
  assert.ok(razhodUsd("nyakakav-model", 1000, 100) > razhodUsd("gpt-6-luna", 1000, 100));
});

test("бутоните от AI: само позволени адреси, най-много 3", async () => {
  const { izvadiButoni, pozvoleniAdresi } = await import("@/lib/pomoshtnik");
  const r = izvadiButoni(
    "Натисни бутона.\n[[Публикувай|/dashboard/listings/new]]\n[[Зло|https://evil.example]]\n[[Непозната|/nyama-takava]]\n[[Продажби|/listings?type=sale]]",
    pozvoleniAdresi(),
  );
  assert.equal(r.tekst, "Натисни бутона.");
  assert.deepEqual(r.butoni.map((b) => b.href), ["/dashboard/listings/new", "/listings?type=sale"]);
  assert.equal(r.butoni[0].glaven, true);
});

test("всяка тема от NACHALNI и новите теми се намират", () => {
  assert.equal(gotova("забравих паролата"), "vhod");
  assert.equal(gotova("обявата ми изтече"), "aktualna");
  assert.equal(gotova("как да сваля приложението"), "prilozhenie");
  assert.equal(gotova("колко струва нотариуса"), "kalkulator");
});
