import { createClient, type SupabaseClient } from '@supabase/supabase-js'

let client: SupabaseClient | null = null

export function getSupabase() {
  if (client) return client

  const url = 'https://fvzhvebitkevvybbfiom.supabase.co'
  const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZ2emh2ZWJpdGtldnZ5YmJmaW9tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTY5NTExMDYsImV4cCI6MjExMjUyNzEwNn0.cmJL4d84qH7_21km_aorLJMJ3hd21GgbP3xaCYIVGHA'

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
