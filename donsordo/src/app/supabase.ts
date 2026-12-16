import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

export function getSupabase() {
  if (client) return client

  const url = 'https://fvzhvebitkevvybbfiom.supabase.co'
  const anonKey = 'sb_publishable_4beHG5ggVUuj0CLAYTCKGg_1TaJXbum'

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
  const { data: { session } } = await supabase.auth.getSession()

  const headers = new Headers(init.headers)

  if (session?.access_token) {
    headers.set('authorization', `Bearer ${session.access_token}`)
  }

  return fetch(input, { ...init, credentials: 'omit', headers })
}
 
