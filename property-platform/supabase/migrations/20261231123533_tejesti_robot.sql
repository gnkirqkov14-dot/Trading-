alter table public.tejesti_zayavki drop constraint if exists tejesti_zayavki_status_check;
alter table public.tejesti_zayavki add constraint tejesti_zayavki_status_check check (status in ('chaka','v_proces','gotovo','otkaz','greshka'));
alter table public.tejesti_zayavki add column if not exists platena boolean not null default false;
alter table public.tejesti_zayavki add column if not exists nomer_zayavlenie text;
alter table public.tejesti_zayavki add column if not exists greshka text;

create table if not exists public.tejesti_klyuch (id int primary key default 1, hash text not null);
alter table public.tejesti_klyuch enable row level security;
revoke all on public.tejesti_klyuch from anon, authenticated;
insert into public.tejesti_klyuch(id,hash) values (1,'9dcc7e744e406de8fc3a249928f7b57f54d82426cbb7968ac883b3fcee22c866') on conflict (id) do update set hash=excluded.hash;

create or replace function public.tejesti_robot_ok(p_token text) returns boolean
language sql security definer set search_path=public, extensions as $$
  select exists(select 1 from tejesti_klyuch where hash = encode(extensions.digest(p_token,'sha256'),'hex'))
$$;

create or replace function public.tejesti_vzemi(p_token text, p_dnevno int default 10)
returns table(id uuid, cadnum text, platени_dnes int)
language plpgsql security definer set search_path=public as $$
declare n int; r record;
begin
  if not tejesti_robot_ok(p_token) then raise exception 'forbidden'; end if;
  select count(*) into n from tejesti_zayavki z where z.platena and (z.gotovo_at at time zone 'Europe/Sofia')::date = (now() at time zone 'Europe/Sofia')::date;
  if n >= p_dnevno then return; end if;
  select z.id, z.cadnum into r from tejesti_zayavki z where z.status='chaka' order by z.created_at limit 1 for update skip locked;
  if r.id is null then return; end if;
  update tejesti_zayavki set status='v_proces' where tejesti_zayavki.id=r.id;
  id:=r.id; cadnum:=r.cadnum; platени_dnes:=n; return next;
end $$;

create or replace function public.tejesti_zapishi(p_token text, p_id uuid, p_status text, p_rezultat text, p_platena boolean, p_nomer text, p_greshka text)
returns void language plpgsql security definer set search_path=public as $$
begin
  if not tejesti_robot_ok(p_token) then raise exception 'forbidden'; end if;
  if p_status not in ('chaka','v_proces','gotovo','otkaz','greshka') then raise exception 'bad status'; end if;
  update tejesti_zayavki set status=p_status, rezultat=coalesce(p_rezultat,rezultat), platena=platena or coalesce(p_platena,false),
    nomer_zayavlenie=coalesce(p_nomer,nomer_zayavlenie), greshka=p_greshka,
    gotovo_at=case when p_status in ('gotovo','otkaz','greshka') then now() else gotovo_at end
  where id=p_id;
end $$;

revoke all on function public.tejesti_robot_ok(text) from public, anon, authenticated;
revoke all on function public.tejesti_vzemi(text,int) from public;
revoke all on function public.tejesti_zapishi(text,uuid,text,text,boolean,text,text) from public;
grant execute on function public.tejesti_vzemi(text,int) to anon;
grant execute on function public.tejesti_zapishi(text,uuid,text,text,boolean,text,text) to anon;
