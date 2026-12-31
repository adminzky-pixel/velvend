import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    // Memastikan sesi tersimpan di sessionStorage agar otomatis logout saat browser/tab ditutup total
    storage: window.sessionStorage,
    autoRefreshToken: true,
    persistSession: true,
  },
});
