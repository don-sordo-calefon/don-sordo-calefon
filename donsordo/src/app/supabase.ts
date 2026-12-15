import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

export function getSupabase() {
  if (client) return client


  const url = 'https://fvzhvebitkevvybbfiom.supabase.co'
  const anonKey = 'sb_publishable_4beHG5ggVUuj0CLAYTCKGg_1TaJXbum'

  if (!url || !anonKey) {
    throw new Error('Falta configurar VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY')
  }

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

export async function authenticatedFetch(input: RequestInfo | URL, init: RequestInit = {}) {
  const supabase = getSupabase()
  
  // FORZAR LA LECTURA DE LA SESIÓN GUARDADA
  const { data: { session }, error } = await supabase.auth.getSession()

  if (error || !session?.access_token) {
    // Si no hay sesión, intentar refrescar
    const { data: refreshed } = await supabase.auth.refreshSession()
    if (!refreshed.session?.access_token) {
      throw new Error('Inicia sesión para continuar')
    }
    // Usar la sesión refrescada
    const headers = new Headers(init.headers)
    headers.set('authorization', `Bearer ${refreshed.session.access_token}`)
    return fetch(input, { ...init, credentials: 'omit', headers })
  }

  const headers = new Headers(init.headers)
  headers.set('authorization', `Bearer ${session.access_token}`)

  return fetch(input, { ...init, credentials: 'omit', headers })
}
