import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

const isConfigured = supabaseUrl && supabaseAnonKey && 
                   !supabaseUrl.includes('YOUR_SUPABASE') && 
                   supabaseAnonKey.startsWith('eyJ');

if (!isConfigured) {
  console.warn("Supabase credentials are not correctly configured. Please check your .env file.");
}

export const supabase = isConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null
