
"use strict";

// ==========================================
// EDUCONNECT SUPABASE CONFIGURATION
// ==========================================

const SUPABASE_URL = "https://kpaqjsyeyqdjdlddfbpb.supabase.co";

const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_1_Mqw0Igj4POPZdWTDxXaQ_E8XVtWek";

const supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

console.log("EDUCONNECT Supabase connected successfully");
