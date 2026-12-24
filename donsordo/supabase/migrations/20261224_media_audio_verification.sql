-- Ejecutar en Supabase SQL Editor para actualizar bases existentes.
-- Conserva en false los registros históricos porque no hay evidencia persistida
-- de si ffprobe inspeccionó cada archivo.
alter table public.media
  add column if not exists audio_verified boolean not null default false;
