import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

export function getSupabase() {
  if (client) return client

  // REEMPLAZA ESTO CON TU ENLACE Y TU LLAVE REALES
  const url = 'https://fvzhvebitkevvybbfiom.supabase.co'
  const anonKey = 'PEGA_AQUI_TU_LLAVE_ANON_QUE_EMPIEZA_CON_SB'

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
