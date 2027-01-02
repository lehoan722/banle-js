


// supabaseClient.js
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.48.0/+esm";

const SUPABASE_URL = "https://rddjrmbyftlcvrgzlyby.supabase.co";
const SUPABASE_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InJkZGpybWJ5ZnRsY3ZyZ3pseWJ5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NDY3NjU4MDQsImV4cCI6MjA2MjM0MTgwNH0.-0xtqxn6b9OBz4unTTvJ4klxizWhHa1iSuYGm7cOYTM";

// Một client chính; không thay đổi storageKey hoặc phiên Passkey riêng.
import { taoKetNoi } from "./ket_noi_thong_minh.js";
const ketNoi = taoKetNoi({origin: SUPABASE_URL});
if (!window.supabase || !window.supabase.auth ||
    typeof window.supabase.auth.setSession !== "function") {
  window.supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
    auth: {persistSession:true, storage:localStorage, autoRefreshToken:true, detectSessionInUrl:true},
    global: {fetch:ketNoi.fetch}
  });
}
export const supabase = window.supabase;
ketNoi.attach(supabase);
window.HT_KET_NOI = ketNoi;
export function startSessionKeeper() { ketNoi.start(); }
export function batKetNoiSauDangNhap(session) { ketNoi.start(session, true); }
export function layPhienAnToan() { return ketNoi.getSessionForUse(); }
