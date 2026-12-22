-- Email yang diundang otomatis menjadi admin saat akunnya terkonfirmasi, sekali pakai.
create table private.admin_invites (email text primary key check (email = lower(email)));
alter table private.admin_invites enable row level security;

create function private.accept_admin_invite() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- Tanpa konfirmasi, siapa pun bisa mendaftar memakai email orang lain.
  if new.email_confirmed_at is not null then
    delete from private.admin_invites where email = lower(new.email);
    if found then update public.profiles set role = 'admin' where id = new.id; end if;
  end if;
  return new;
end $$;
revoke execute on function private.accept_admin_invite() from public;
-- Trigger berjalan menurut abjad: nama ini harus sesudah on_auth_user_created yang membuat profil.
create trigger on_auth_user_invited after insert or update of email_confirmed_at on auth.users for each row execute function private.accept_admin_invite();
