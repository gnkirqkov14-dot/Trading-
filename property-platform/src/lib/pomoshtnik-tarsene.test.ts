import { test } from "node:test";
import assert from "node:assert/strict";
import { adresNaFiltara, izvadiTarseneIKartinka, naiBlizko, razcheti } from "@/lib/pomoshtnik-tarsene";

test("разчита търсенето от AI отговора и го маха от текста", () => {
  const r = izvadiTarseneIKartinka(
    "Ето какво намерих в сайта:\n[[ТЪРСИ|град=Пловдив;квартал=Кършияка;стаи=2;сделка=продажба;до=120 000]]\n[[КАРТИНКА|predlozhi-cena]]",
  );
  assert.equal(r.tekst, "Ето какво намерих в сайта:");
  assert.deepEqual(r.tarsene, {
    grad: "Пловдив",
    kvartal: "Кършияка",
    stai: 2,
    sdelka: "sale",
    cenaDo: 120000,
    vid: "apartment",
  });
  assert.equal(r.kartinka, "predlozhi-cena");
});

test("непозната картинка и празно търсене се пропускат", () => {
  const r = izvadiTarseneIKartinka("Текст [[КАРТИНКА|hack]] [[ТЪРСИ|foo=bar]]");
  assert.equal(r.kartinka, null);
  assert.equal(r.tarsene, null);
});

test("вид, наем и 4+ стаи", () => {
  assert.deepEqual(razcheti("вид=къща;сделка=наем;от=300"), { vid: "house", sdelka: "rent", cenaOt: 300 });
  assert.equal(razcheti("стаи=5")?.stai, 4);
});

test("кварталът търпи неточно име", () => {
  const kv = [
    { id: "1", name: "Кършияка" },
    { id: "2", name: "Тракия" },
    { id: "3", name: "Кючук Париж" },
    { id: "4", name: "Смирненски" },
  ];
  assert.equal(naiBlizko("Кършияка", kv)?.id, "1");
  assert.equal(naiBlizko("каршияка", kv)?.id, "1");
  assert.equal(naiBlizko("кв. Тракия", kv)?.id, "2");
  assert.equal(naiBlizko("кючук", kv)?.id, "3");
  assert.equal(naiBlizko("Лозенец", kv), null);
});

test("адресът на филтъра е като на /listings", () => {
  assert.equal(
    adresNaFiltara({ cityId: "c", neighborhoodId: "n", stai: 4, sdelka: "rent", vid: "apartment" }),
    "/listings?type=rent&propertyType=apartment&city=c&neighborhood=n&rooms=4%2B",
  );
});
