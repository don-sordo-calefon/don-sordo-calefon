import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

export function getSupabase() {
  if (client) return client

  // REEMPLAZA ESTO CON TU ENLACE Y TU LLAVE REALES
  const url = 'https://fvzhvebitkevvybbfiom.supabase.co' 
  const anonKey = 'sb_publishable_4beHG5ggVUuj0CLAyTCKGg_1TaJXbum'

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
  const { data, error } = await supabase.auth.getSession()

  if (error || !data.session?.access_token) {
    throw new Error('Inicia sesión para continuar')
  }

  const headers = new Headers(init.headers)
  headers.set('authorization', `Bearer ${data.session.access_token}`)

  return fetch(input, { ...init, credentials: 'omit', headers })
}
