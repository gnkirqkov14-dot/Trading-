/**
 * „Предложи цена“: купувач праща ценова оферта по съществуваща обява.
 *
 * Отделна таблица — съобщенията (messages) и техният тригер не се пипат.
 * Писането става само през RPC-та (predlozhi_cena, otgovori_na_predlozhenie);
 * четенето — купувачът вижда своите, собственикът тези по своите обяви,
 * админът всички (вкл. по внесените обяви, които се водят на него: там той
 * предава офертата на истинския собственик по телефона).
 *
 * Без външен ключ към auth.users: триенето на профил си остава свободно.
 * Обявата се трие каскадно с офертите си.
 */

create table if not exists public.predlozheniya_cena (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references public.listings(id) on delete cascade,
  ot_user_id uuid not null,
  sobstvenik_id uuid not null,
  cena numeric(12, 2) not null check (cena > 0 and cena < 100000000),
  zabelezhka text check (zabelezhka is null or char_length(zabelezhka) <= 500),
  status text not null default 'novo'
    check (status in ('novo', 'prieto', 'otkazano', 'ottegleno')),
  created_at timestamptz not null default now(),
  otgovoreno_na timestamptz
);

create index if not exists predlozheniya_cena_listing_idx
  on public.predlozheniya_cena (listing_id, created_at desc);
create index if not exists predlozheniya_cena_sobstvenik_idx
  on public.predlozheniya_cena (sobstvenik_id, created_at desc);
create index if not exists predlozheniya_cena_ot_idx
  on public.predlozheniya_cena (ot_user_id, created_at desc);
create index if not exists predlozheniya_cena_created_idx
  on public.predlozheniya_cena (created_at desc);

alter table public.predlozheniya_cena enable row level security;

create policy predlozheniya_cena_chetene on public.predlozheniya_cena
  for select to authenticated
  using (
    ot_user_id = (select auth.uid())
    or sobstvenik_id = (select auth.uid())
    or (select public.is_admin())
  );

revoke all on public.predlozheniya_cena from anon, authenticated;
grant select on public.predlozheniya_cena to authenticated;

/**
 * Купувачът праща (или сменя) оферта. Една отворена оферта на човек по
 * обява: нова цена заменя старата, вместо да трупа редове.
 * Връща { id, sobstvenik, na_admin, nova }.
 */
create or replace function public.predlozhi_cena(
  p_listing uuid,
  p_cena numeric,
  p_zabelezhka text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  l record;
  v_na_admin boolean;
  v_zab text := nullif(btrim(coalesce(p_zabelezhka, '')), '');
  v_id uuid;
  v_nova boolean := false;
  v_den int;
begin
  if uid is null then raise exception 'Влез в профила си.'; end if;
  if p_cena is null or p_cena <= 0 or p_cena >= 100000000 then
    raise exception 'Напиши цена в евро.';
  end if;
  if v_zab is not null and char_length(v_zab) > 500 then
    raise exception 'Бележката е твърде дълга. Най-много 500 знака.';
  end if;

  select li.id, li.user_id, li.status into l
    from public.listings li where li.id = p_listing;
  if not found then raise exception 'Обявата не е намерена.'; end if;
  if l.status <> 'active' then
    raise exception 'Обявата вече не е активна.';
  end if;
  if l.user_id = uid then
    raise exception 'Това е твоя обява.';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = uid and p.phone is not null
  ) then
    raise exception 'Добави телефон в профила си, за да предложиш цена.';
  end if;

  v_na_admin := exists (
    select 1 from public.profiles p where p.id = l.user_id and p.is_admin
  );

  select id into v_id
    from public.predlozheniya_cena
   where listing_id = p_listing and ot_user_id = uid and status = 'novo'
   order by created_at desc
   limit 1;

  if v_id is not null then
    update public.predlozheniya_cena
       set cena = round(p_cena, 2), zabelezhka = v_zab, created_at = now()
     where id = v_id;
  else
    if not public.is_admin() then
      select count(*) into v_den
        from public.predlozheniya_cena
       where ot_user_id = uid and created_at > now() - interval '1 day';
      if v_den >= 15 then
        raise exception 'Изпрати много предложения днес. Опитай пак утре.';
      end if;
    end if;
    insert into public.predlozheniya_cena
      (listing_id, ot_user_id, sobstvenik_id, cena, zabelezhka)
    values (p_listing, uid, l.user_id, round(p_cena, 2), v_zab)
    returning id into v_id;
    v_nova := true;
  end if;

  return jsonb_build_object(
    'id', v_id, 'sobstvenik', l.user_id, 'na_admin', v_na_admin, 'nova', v_nova
  );
end;
$$;

revoke all on function public.predlozhi_cena(uuid, numeric, text) from public, anon;
grant execute on function public.predlozhi_cena(uuid, numeric, text) to authenticated;

/**
 * Собственикът (или админът) приема/отказва; купувачът може да оттегли.
 * p_deystvie: 'prieto' | 'otkazano' | 'ottegleno'. Връща { ot, listing }.
 */
create or replace function public.otgovori_na_predlozhenie(
  p_id uuid,
  p_deystvie text
) returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
  r public.predlozheniya_cena%rowtype;
begin
  if uid is null then raise exception 'Влез в профила си.'; end if;
  if p_deystvie not in ('prieto', 'otkazano', 'ottegleno') then
    raise exception 'Непознато действие.';
  end if;

  select * into r from public.predlozheniya_cena where id = p_id;
  if not found then raise exception 'Предложението не е намерено.'; end if;
  if r.status <> 'novo' then
    raise exception 'На това предложение вече е отговорено.';
  end if;

  if p_deystvie = 'ottegleno' then
    if r.ot_user_id <> uid then raise exception 'Нямаш права.'; end if;
  elsif r.sobstvenik_id <> uid and not public.is_admin() then
    raise exception 'Нямаш права.';
  end if;

  update public.predlozheniya_cena
     set status = p_deystvie, otgovoreno_na = now()
   where id = p_id;

  return jsonb_build_object('ot', r.ot_user_id, 'listing', r.listing_id);
end;
$$;

revoke all on function public.otgovori_na_predlozhenie(uuid, text) from public, anon;
grant execute on function public.otgovori_na_predlozhenie(uuid, text) to authenticated;

/**
 * Собственикът вижда кой му предлага: име и телефон на купувача — само по
 * собствените си обяви (и админът по всички). Купувачът сам е сложил
 * телефона си, за да го потърсят.
 */
create or replace function public.predlozheniya_za_men()
returns table (
  id uuid,
  listing_id uuid,
  zaglavie text,
  iskana_cena numeric,
  cena numeric,
  zabelezhka text,
  status text,
  created_at timestamptz,
  ot_user_id uuid,
  ot_ime text,
  ot_telefon text,
  na_admin boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select pc.id, pc.listing_id, l.title, l.price, pc.cena, pc.zabelezhka,
         pc.status, pc.created_at, pc.ot_user_id, p.name, p.phone,
         exists (select 1 from public.profiles a
                  where a.id = pc.sobstvenik_id and a.is_admin)
    from public.predlozheniya_cena pc
    join public.listings l on l.id = pc.listing_id
    left join public.profiles p on p.id = pc.ot_user_id
   where pc.status <> 'ottegleno'
     and (pc.sobstvenik_id = auth.uid() or public.is_admin())
   order by pc.created_at desc
   limit 500;
$$;

revoke all on function public.predlozheniya_za_men() from public, anon;
grant execute on function public.predlozheniya_za_men() to authenticated;
