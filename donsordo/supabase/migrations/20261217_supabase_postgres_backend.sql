-- Don Sordo Calefón — backend Supabase/Postgres
-- Ejecutar en Supabase SQL Editor. No elimina datos existentes.
-- La API Express usa SUPABASE_DB_URL (connection string PostgreSQL de Supabase).

create extension if not exists pgcrypto;

-- Espejo mínimo para consultas administrativas antiguas del backend. Supabase Auth
-- sigue siendo la fuente de identidad; la tabla public.profiles es el perfil oficial.
create table if not exists public.users (
  open_id text primary key,
  email text not null default '',
  name text not null default 'Cliente',
  role text not null default 'cliente' check (role in ('cliente','tecnico','admin')),
  created_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  updated_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  rut text,
  address text,
  bathrooms smallint,
  hot_water_taps smallint
);
create index if not exists users_email_lower_idx on public.users (lower(email));
create index if not exists users_role_idx on public.users (role);

create table if not exists public.team_access (
  email text primary key,
  role text not null check (role in ('tecnico','admin')),
  created_by text not null,
  created_at bigint not null,
  updated_at bigint not null
);
create index if not exists team_access_role_idx on public.team_access (role);

create table if not exists public.settings (
  setting_key text primary key,
  setting_value bigint not null default 0,
  updated_at bigint not null
);

create table if not exists public.app_error_logs (
  id text primary key,
  area varchar(80) not null,
  responsibility varchar(120) not null,
  message text not null,
  created_at bigint not null
);
create index if not exists error_logs_created_idx on public.app_error_logs (created_at desc);

create table if not exists public.media (
  id text primary key,
  owner_id text not null,
  purpose text not null check (purpose in ('client-video','tech-video','product-image')),
  object_key text not null unique,
  mime varchar(120) not null,
  bytes bigint not null check (bytes > 0),
  duration_seconds integer not null default 0 check (duration_seconds >= 0),
  created_at bigint not null,
  expires_at bigint,
  downloaded_at bigint,
  uploaded_at bigint,
  audio_verified boolean not null default false
);
create index if not exists media_owner_idx on public.media (owner_id);
create index if not exists media_purpose_idx on public.media (purpose);
create index if not exists media_expiry_idx on public.media (expires_at) where purpose in ('client-video','tech-video');

create table if not exists public.products (
  id text primary key,
  name varchar(191) not null,
  price bigint not null check (price >= 0),
  photo_url text not null default '',
  created_at bigint not null,
  active boolean not null default true,
  brand varchar(191) not null default '',
  stock integer not null default 0 check (stock >= 0)
);
create index if not exists products_active_idx on public.products (active, created_at);

create table if not exists public.service_requests (
  id text primary key,
  client_id text not null,
  client_name varchar(191) not null,
  status varchar(24) not null default 'enviada',
  client_video_id text not null,
  technician_video_id text,
  visit_fee bigint not null default 0,
  repair_price bigint not null default 0,
  total_price bigint not null default 0,
  created_at bigint not null,
  responded_at bigint,
  client_rut varchar(12),
  client_address varchar(500),
  bathrooms smallint,
  hot_water_taps smallint
);
create index if not exists requests_client_idx on public.service_requests (client_id);
create index if not exists requests_status_idx on public.service_requests (status);
create index if not exists requests_created_idx on public.service_requests (created_at desc);

create table if not exists public.payment_orders (
  id text primary key,
  user_id text not null,
  request_id text,
  kind varchar(20) not null check (kind in ('reparacion','tienda')),
  buy_order varchar(32) not null unique,
  session_id varchar(64) not null,
  tbk_token varchar(128),
  return_origin varchar(500) not null,
  items_json text,
  amount bigint not null check (amount >= 0),
  currency varchar(8) not null default 'CLP',
  status varchar(24) not null default 'pending',
  stock_reserved boolean not null default false,
  response_code integer,
  authorization_code varchar(64),
  mp_preference_id varchar(191),
  mp_payment_id varchar(64),
  mp_status varchar(32),
  mp_receipt_url text,
  commission_rate_bps integer,
  developer_commission bigint,
  reserve_rate_bps integer,
  reserve_amount bigint,
  technician_net bigint,
  owner_net bigint,
  created_at bigint not null,
  paid_at bigint
);
create index if not exists payments_user_idx on public.payment_orders (user_id);
create index if not exists payments_request_idx on public.payment_orders (request_id);
create index if not exists payments_status_idx on public.payment_orders (status);
create index if not exists payments_created_idx on public.payment_orders (created_at desc);
create index if not exists payments_paid_idx on public.payment_orders (paid_at) where status = 'authorized';

create table if not exists public.payment_receipts (
  id text primary key,
  payment_order_id text not null unique,
  user_id text not null,
  receipt_code varchar(64) not null unique,
  amount bigint not null,
  kind varchar(20) not null,
  request_id text,
  issued_at bigint not null
);
create index if not exists receipts_user_idx on public.payment_receipts (user_id);

create table if not exists public.mercadopago_payments (
  mp_payment_id varchar(64) primary key,
  order_id text not null,
  status varchar(32) not null,
  amount bigint not null,
  currency_id varchar(8) not null,
  receipt_url text,
  updated_at bigint not null
);
create index if not exists mp_payments_order_idx on public.mercadopago_payments (order_id);

-- Perfil existente: asegurar columnas/campos esperados por el backend.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  name text not null default 'Cliente',
  role text not null default 'cliente' check (role in ('cliente','tecnico')),
  role_selected boolean not null default false,
  rut text,
  address text,
  bathrooms smallint,
  hot_water_taps smallint,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles add column if not exists email text not null default '';
alter table public.profiles add column if not exists name text not null default 'Cliente';
alter table public.profiles add column if not exists role text not null default 'cliente';
alter table public.profiles add column if not exists role_selected boolean not null default false;
alter table public.profiles add column if not exists rut text;
alter table public.profiles add column if not exists address text;
alter table public.profiles add column if not exists bathrooms smallint;
alter table public.profiles add column if not exists hot_water_taps smallint;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();
create index if not exists profiles_email_lower_idx on public.profiles (lower(email));
create index if not exists profiles_role_idx on public.profiles (role);

create or replace function public.dsc_sync_user_mirror()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.users (open_id,email,name,role,created_at,updated_at,rut,address,bathrooms,hot_water_taps)
  values (new.id::text, coalesce(new.email,''), coalesce(new.name,'Cliente'), new.role,
          (extract(epoch from coalesce(new.created_at,now()))*1000)::bigint,
          (extract(epoch from coalesce(new.updated_at,now()))*1000)::bigint,
          new.rut,new.address,new.bathrooms,new.hot_water_taps)
  on conflict (open_id) do update set email=excluded.email,name=excluded.name,role=excluded.role,
    updated_at=excluded.updated_at,rut=excluded.rut,address=excluded.address,
    bathrooms=excluded.bathrooms,hot_water_taps=excluded.hot_water_taps;
  return new;
end $$;
drop trigger if exists dsc_profiles_to_users on public.profiles;
create trigger dsc_profiles_to_users after insert or update on public.profiles
for each row execute function public.dsc_sync_user_mirror();

-- Mantiene el perfil Supabase Auth al crear/actualizar cuentas. La selección del rol
-- se conserva según el trigger/function existentes; esta función no concede acceso técnico.
create or replace function public.dsc_handle_new_auth_user()
returns trigger language plpgsql security definer set search_path = '' as $$
declare display_name text;
begin
  display_name := coalesce(nullif(new.raw_user_meta_data ->> 'full_name',''),
                           nullif(new.raw_user_meta_data ->> 'name',''),
                           nullif(split_part(coalesce(new.email,''),'@',1),''),'Cliente');
  insert into public.profiles (id,email,name,role,role_selected)
  values (new.id,coalesce(new.email,''),display_name,'cliente',false)
  on conflict (id) do update set email=excluded.email,updated_at=now();
  return new;
end $$;
create or replace function public.dsc_sync_auth_email()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 update public.profiles set email=coalesce(new.email,''),updated_at=now() where id=new.id;
 return new;
end $$;
drop trigger if exists on_auth_user_created_profile on auth.users;
create trigger on_auth_user_created_profile after insert on auth.users
for each row execute function public.dsc_handle_new_auth_user();
drop trigger if exists on_auth_user_email_updated_profile on auth.users;
create trigger on_auth_user_email_updated_profile after update of email on auth.users
for each row execute function public.dsc_sync_auth_email();

create or replace function public.choose_my_profile_role(selected_role text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or selected_role not in ('cliente','tecnico') then
    raise exception 'Rol no válido';
  end if;
  update public.profiles set role=selected_role,role_selected=true,updated_at=now()
   where id=auth.uid() and role_selected=false;
  return found;
end $$;
revoke all on function public.choose_my_profile_role(text) from public, anon;
grant execute on function public.choose_my_profile_role(text) to authenticated;

-- Los perfiles se leen/actualizan por su dueño desde Supabase Auth. Las demás tablas
-- son servidor-solo: no se concede acceso directo a anon/authenticated.
alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name,rut,address,bathrooms,hot_water_taps,updated_at) on public.profiles to authenticated;
drop policy if exists profiles_select_self on public.profiles;
create policy profiles_select_self on public.profiles for select to authenticated using ((select auth.uid())=id);
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated using ((select auth.uid())=id) with check ((select auth.uid())=id);

do $$ declare t text; begin
  foreach t in array array['users','team_access','settings','app_error_logs','media','products','service_requests','payment_orders','payment_receipts','mercadopago_payments'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
  end loop;
end $$;

-- Buckets esperados por el backend. Videos privados; fotos públicas para el catálogo.
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dsc-videos','dsc-videos',false,29360128,array['video/mp4','video/webm','video/quicktime'])
on conflict (id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('dsc-products','dsc-products',true,8388608,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=true,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;
-- Acceso a videos solo por URLs firmadas emitidas por el backend con service_role.
-- Para productos públicos, el bucket permite lectura pública; toda escritura requiere service_role.
drop policy if exists dsc_products_public_read on storage.objects;
create policy dsc_products_public_read on storage.objects for select to anon, authenticated
using (bucket_id='dsc-products');

insert into public.team_access(email,role,created_by,created_at,updated_at)
values ('donsordocalefon@gmail.com','tecnico','system', (extract(epoch from now())*1000)::bigint,(extract(epoch from now())*1000)::bigint)
on conflict (email) do update set role='tecnico',updated_at=excluded.updated_at;
insert into public.settings(setting_key,setting_value,updated_at)
values ('domicilio',0,(extract(epoch from now())*1000)::bigint),
       ('reparacion_base',0,(extract(epoch from now())*1000)::bigint)
on conflict (setting_key) do nothing;
