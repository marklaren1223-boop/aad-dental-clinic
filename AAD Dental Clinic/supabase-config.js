const SUPABASE_URL = "https://gryabkkrlunhukjslrsa.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_HUvieFLfQDeZfpblPqaKzA_kmpRU0rU";

const supabaseClient =
  window.supabase && SUPABASE_URL.startsWith("https://")
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
    : null;