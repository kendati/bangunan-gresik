-- Dipanggil Edge Function masuk-kendati setelah email terbukti dari login Google KENDATI.
-- Null berarti email itu bukan pengelola dan tidak diundang.
create function public.staff_login(p_email text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select case when p.role in ('editor','admin') or i.email is not null
              then jsonb_build_object('id', u.id, 'confirmed', u.email_confirmed_at is not null) end
       from auth.users u join public.profiles p on p.id = u.id left join private.admin_invites i on i.email = lower(u.email)
      where lower(u.email) = lower(p_email) limit 1),
    (select jsonb_build_object('id', null, 'confirmed', false) from private.admin_invites
      where email = lower(p_email) and not exists (select 1 from auth.users where lower(email) = lower(p_email))));
$$;
revoke execute on function public.staff_login(text) from public, anon, authenticated;
grant execute on function public.staff_login(text) to service_role;
