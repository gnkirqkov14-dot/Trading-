create or replace function public.tejesti_sastoyanie(p_token text, p_ids uuid[])
returns table(id uuid, status text, rezultat text, greshka text)
language plpgsql security definer set search_path = public as $$
begin
  if not tejesti_robot_ok(p_token) then raise exception 'forbidden'; end if;
  return query select z.id, z.status, z.rezultat, z.greshka from tejesti_zayavki z where z.id = any(p_ids);
end $$;
revoke all on function public.tejesti_sastoyanie(text, uuid[]) from public;
grant execute on function public.tejesti_sastoyanie(text, uuid[]) to anon, authenticated;
