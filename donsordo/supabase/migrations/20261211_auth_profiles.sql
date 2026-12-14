-- Don Sordo Calefón: perfiles de aplicación gestionados por Supabase Auth.
-- Ejecutar una sola vez en Supabase SQL Editor antes del despliegue.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default 'Cliente',
  role text not null default 'cliente' check (role in ('cliente', 'tecnico')),
  role_selected boolean not null default false,
  rut text,
  address text,
  bathrooms smallint,
  hot_water_taps smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists profiles_email_lower_idx on public.profiles (lower(email));
create index if not exists profiles_role_idx on public.profiles (role);

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select on table public.profiles to authenticated;
-- role, email e id no se pueden cambiar directamente desde el cliente.
grant update (name, rut, address, bathrooms, hot_water_taps, updated_at)
  on table public.profiles to authenticated;

drop policy if exists profiles_select_self on public.profiles;
create policy profiles_select_self on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  requested_role text := new.raw_user_meta_data ->> 'role';
  selected_role text;
  selected boolean := false;
  display_name text;
begin
  if requested_role in ('cliente', 'tecnico') then
    selected_role := requested_role;
    selected := true;
  else
    selected_role := 'cliente';
  end if;
  display_name := coalesce(
    nullif(new.raw_user_meta_data ->> 'full_name', ''),
    nullif(new.raw_user_meta_data ->> 'name', ''),
    nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
    'Cliente'
  );
  insert into public.profiles (id, email, name, role, role_selected)
  values (new.id, coalesce(new.email, ''), display_name, selected_role, selected)
  on conflict (id) do update set email = excluded.email, updated_at = now();
  return new;
end;
$$;

create or replace function public.sync_auth_user_profile()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles
     set email = coalesce(new.email, ''),
         updated_at = now()
   where id = new.id;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile
after insert on auth.users
for each row execute procedure public.handle_new_auth_user();

drop trigger if exists on_auth_user_email_updated_profile on auth.users;
create trigger on_auth_user_email_updated_profile
after update of email on auth.users
for each row execute procedure public.sync_auth_user_profile();

create or replace function public.choose_my_profile_role(selected_role text)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare changed boolean;
begin
  if auth.uid() is null or selected_role not in ('cliente', 'tecnico') then
    raise exception 'Rol no válido';
  end if;
  update public.profiles
     set role = selected_role,
         role_selected = true,
         updated_at = now()
   where id = auth.uid() and role_selected = false;
  changed := found;
  return changed;
end;
$$;

revoke all on function public.choose_my_profile_role(text) from public, anon;
grant execute on function public.choose_my_profile_role(text) to authenticated;
