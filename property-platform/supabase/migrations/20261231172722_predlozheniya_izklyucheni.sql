/**
 * „Предложи цена“ може да се изключи от настройките на профила.
 * По подразбиране е включено: ред с izklyucheni = true значи, че
 * собственикът НЕ иска предложения. Отделна таблица, `profiles` не се пипа.
 */
create table if not exists public.predlozheniya_izklyucheni (
  user_id uuid primary key,
  izklyucheni boolean not null default true,
  promeneno_na timestamptz not null default now()
);

alter table public.predlozheniya_izklyucheni enable row level security;
revoke all on public.predlozheniya_izklyucheni from anon, authenticated;

/** Приема ли собственикът предложения? Публично: страницата на обявата пита. */
create or replace function public.priema_predlozheniya(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1 from public.predlozheniya_izklyucheni
     where user_id = p_user and izklyucheni
  );
$$;

revoke all on function public.priema_predlozheniya(uuid) from public;
grant execute on function public.priema_predlozheniya(uuid) to anon, authenticated;

/** Влезлият сам си включва/изключва предложенията. */
create or replace function public.zadai_predlozheniya(p_vklyucheni boolean)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Влез в профила си.'; end if;
  insert into public.predlozheniya_izklyucheni (user_id, izklyucheni)
  values (uid, not p_vklyucheni)
  on conflict (user_id) do update
    set izklyucheni = excluded.izklyucheni, promeneno_na = now();
  return p_vklyucheni;
end;
$$;

revoke all on function public.zadai_predlozheniya(boolean) from public, anon;
grant execute on function public.zadai_predlozheniya(boolean) to authenticated;

/** Същата като в 20261231164555, плюс проверката за изключени. */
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
  if exists (
    select 1 from public.predlozheniya_izklyucheni z
     where z.user_id = l.user_id and z.izklyucheni
  ) then
    raise exception 'Собственикът не приема предложения за цена.';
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
