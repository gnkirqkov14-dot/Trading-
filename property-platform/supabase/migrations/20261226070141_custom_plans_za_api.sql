-- Каталогът показваше „0 обяви“ (HTTP 500 от /rest/v1/listings).
--
-- PostgREST праща заявките като prepared statements. След няколко
-- изпълнения Postgres минава на „общ“ (generic) план, който не знае
-- LIMIT-а: събира снимките (listing_photos) на ВСИЧКИ ~4 450 активни
-- обяви, сортира и чак тогава взима 6-те/24-те за страницата. Така
-- заявката отнема 150+ ms вместо ~7 ms, а при вечерния трафик от
-- рекламите се натрупват и минават лимита за гости (statement_timeout
-- 3s) → „canceling statement due to statement timeout“ → 500.
--
-- С force_custom_plan всяка заявка се планира с реалните стойности
-- (индексът listings_status_created_idx + LIMIT се ползват правилно).
-- Пуснато на живо на 26.12.2026. Помага за филтрираните заявки; основната
-- поправка е индексът по дата в 20261226070743_indeksi_po_data.sql.
alter role anon set plan_cache_mode = 'force_custom_plan';
alter role authenticated set plan_cache_mode = 'force_custom_plan';
alter role authenticator set plan_cache_mode = 'force_custom_plan';
notify pgrst, 'reload config';
