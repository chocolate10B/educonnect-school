"use strict";

const SUPABASE_URL =
  "https://kpaqjsyeyqdjdlddfbpb.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  "sb_publishable_1_Mqw0Igj4POPZdWTDxXaQ_E8XVtWek";

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);

console.log("EduConnect Supabase connected successfully");
