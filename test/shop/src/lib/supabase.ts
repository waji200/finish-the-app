import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL ?? 'http://localhost:54321'
export const supabase = createClient(url, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY)
