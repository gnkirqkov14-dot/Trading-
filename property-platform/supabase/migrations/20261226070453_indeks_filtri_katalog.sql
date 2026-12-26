-- Каталогът с филтри (тип сделка + вид имот + град), подреден по статус
-- и дата. Досега Postgres минаваше през всички обяви в града и
-- изхвърляше ~2 300 реда, за да намери 27. Малка таблица — индексът е евтин.
create index if not exists listings_type_ptype_city_status_created_idx
  on public.listings (type, property_type, city_id, status, created_at desc);
