import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

// Only create client if environment variables are available
export const supabase = supabaseUrl && supabaseAnonKey 
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null

// Database types
export interface User {
  id: string
  email: string
  created_at: string
}

export interface HistoryItem {
  id: string
  user_id: string
  prompt: string
  results: Record<string, { output?: string; error?: string }>
  selected_models: string[]
  timestamp: string
  created_at: string
}
