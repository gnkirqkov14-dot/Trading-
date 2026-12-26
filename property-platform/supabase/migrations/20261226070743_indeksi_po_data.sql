-- ИСТИНСКАТА причина за „0 обяви“ и Disk IO предупреждението.
--
-- RLS политиката за listings е security barrier, а `=` за enum (status)
-- не е leakproof. Затова Postgres не може да ползва `status = 'active'`
-- от заявката като условие в индекса listings_status_created_idx
-- (status, created_at) — и няма индекс, подреден само по дата.
-- Резултат: чете всички ~4 450 обяви, лепи към всяка снимките
-- (listing_photos) и чак после сортира и взима 6/24.
--
-- Измерено като anon (EXPLAIN ANALYZE):
--   начална страница:  172 ms, 19 039 буфера  →  0,6 ms, 46 буфера
--   град (София, 24):   3 500 буфера          →  131 буфера
-- RLS не е пипан.
create index if not exists listings_created_idx on public.listings (created_at desc);
create index if not exists listings_city_created_idx on public.listings (city_id, created_at desc);
analyze public.listings;
