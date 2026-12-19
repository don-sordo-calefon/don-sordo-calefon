import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

Deno.serve(async (request: Request) => {
  if (request.method !== 'POST') return Response.json({ error: 'Método no permitido' }, { status: 405 })
  const expected = Deno.env.get('CLEANUP_CRON_SECRET')
  if (!expected || request.headers.get('authorization') !== `Bearer ${expected}`) {
    return Response.json({ error: 'No autorizado' }, { status: 401 })
  }

  const url = Deno.env.get('SUPABASE_URL')
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !serviceKey) return Response.json({ error: 'Falta configuración del servidor' }, { status: 503 })

  const supabase = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } })
  const videosBucket = Deno.env.get('SUPABASE_STORAGE_BUCKET_VIDEOS') || 'dsc-videos'
  const cutoff = Date.now()
  const { data: expired, error } = await supabase.from('media')
    .select('id,object_key,purpose')
    .in('purpose', ['client-video', 'tech-video'])
    .not('expires_at', 'is', null)
    .lte('expires_at', cutoff)
    .limit(500)
  if (error) return Response.json({ error: 'No se pudo consultar la cola de expiración' }, { status: 500 })
  const { data: abandoned, error: abandonedError } = await supabase.from('media')
    .select('id,object_key,purpose')
    .in('purpose', ['client-video', 'tech-video'])
    .is('uploaded_at', null)
    .lte('created_at', cutoff - 5 * 24 * 60 * 60 * 1000)
    .limit(500)
  if (abandonedError) return Response.json({ error: 'No se pudo consultar la cola de cargas incompletas' }, { status: 500 })
  const targets = [...new Map([...(expired || []), ...(abandoned || [])].map((row) => [row.id, row])).values()]

  let removed = 0
  const failures: string[] = []
  for (const row of targets) {
    const [bucket, ...parts] = String(row.object_key).split('/')
    const path = parts.join('/')
    if (bucket !== videosBucket || !path) {
      failures.push(String(row.id))
      continue
    }
    const { error: storageError } = await supabase.storage.from(videosBucket).remove([path])
    if (storageError) {
      failures.push(String(row.id))
      continue
    }
    const { error: rowError } = await supabase.from('media').delete().eq('id', row.id)
    if (rowError) failures.push(String(row.id))
    else removed++
  }

  return Response.json({ ok: failures.length === 0, removed, failed: failures.length, failedIds: failures })
})
