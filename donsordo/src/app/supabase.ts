import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { finishGlobalLoading, startGlobalLoading } from './global-loading'

let client: SupabaseClient | null = null

export function getSupabase() {
  if (client) return client
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()
  if (!url || !anonKey) throw new Error('Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY')
  client = createClient(url, anonKey, {
    auth: {
      autoRefreshToken: true,
      detectSessionInUrl: true,
      persistSession: true,
      flowType: 'implicit',
    },
  })
  return client
}

export async function authenticatedFetch(
  input: RequestInfo | URL,
  init: RequestInit = {},
  options: { silent?: boolean; message?: string } = {},
) {
  const loadingId = options.silent ? null : startGlobalLoading(options.message || 'Cargando...')
  try {
    const supabase = getSupabase()
    const { data, error } = await supabase.auth.getSession()
    if (error || !data.session?.access_token) throw new Error('Inicia sesión para continuar')
    const headers = new Headers(init.headers)
    headers.set('authorization', `Bearer ${data.session.access_token}`)
    return await fetch(input, { ...init, credentials: 'omit', headers })
  } finally {
    if (loadingId !== null) finishGlobalLoading(loadingId)
  }
}
