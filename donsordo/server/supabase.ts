import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = () => process.env.SUPABASE_URL?.trim() || process.env.VITE_SUPABASE_URL?.trim() || ''
const publicKey = () => process.env.SUPABASE_ANON_KEY?.trim() || process.env.VITE_SUPABASE_ANON_KEY?.trim() || ''

function createClientWithKey(key: string, bearerToken?: string): SupabaseClient {
  const url = supabaseUrl()
  if (!url || !key) throw new Error('Supabase URL y clave pública no están configuradas en el servidor')
  return createClient(url, key, {
    auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false },
    ...(bearerToken ? { global: { headers: { Authorization: `Bearer ${bearerToken}` } } } : {}),
  })
}

export function supabaseForUser(accessToken: string) {
  return createClientWithKey(publicKey(), accessToken)
}

export function supabaseForAdmin() {
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!serviceRoleKey) throw new Error('SUPABASE_SERVICE_ROLE_KEY debe configurarse en el servidor para administrar los perfiles')
  return createClientWithKey(serviceRoleKey)
}
