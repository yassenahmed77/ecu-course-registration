// Creates the one Supabase client used by the whole app (login + database).
// The URL and key come from the .env file (see .env.example).
// Only the anon / publishable key is used here, never the service_role key:
// what each user may read or change is enforced by Row Level Security in 1_schema.sql.
import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// true when both environment variables are filled in
export const isConfigured = Boolean(url && anonKey)

export const supabase = isConfigured ? createClient(url, anonKey) : null
