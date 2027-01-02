// HOANTUYET SMART CONNECTION V1.0.2 — xác minh cùng người dùng khi đổi phiên, không gửi lại lệnh nghiệp vụ.
const VERSION = "1.0.2";
const LABELS = {
  waiting: "Đang kiểm tra kết nối…",
  offline: "Mất mạng. Giữ nguyên trang và dữ liệu đang nhập.",
  retry: "Chưa kết nối được máy chủ. Đang thử lại.",
  expired: "Phiên đã kết thúc. Giữ dữ liệu đang nhập; cần đăng nhập lại.",
  changed: "Phiên đăng nhập thay đổi. Đang cần xác minh lại đúng người dùng. Giữ nguyên dữ liệu.",
  denied: "Không xác minh được quyền kết nối. Kiểm tra mạng hoặc báo quản lý.",
  ok: "Đã kết nối lại"
};
const SESSION_ERRORS = new Set(["session_not_found","refresh_token_not_found","refresh_token_already_used","session_expired","user_not_found","user_banned"]);
export function phanLoaiLoi(error) {
  if (!error) return null;
  const status = Number(error.status || 0);
  const code = String(error.code || "");
  if (SESSION_ERRORS.has(code) || error.name === "AuthSessionMissingError") return "expired";
  if (code === "PGRST301" || status === 401) return "retry";
  if (status === 403) return "denied";
  if (status === 408 || status === 429 || status >= 500 || error.name === "AuthRetryableFetchError" ||
      error.name === "TypeError" || /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|network connection/i.test(String(error.message || ""))) return "retry";
  return null;
}
function sessionKey(session) {
  if (!session) return null;
  try {
    const b = session.access_token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");
    const payload = JSON.parse(atob(b.padEnd(Math.ceil(b.length/4)*4,"=")));
    return JSON.stringify([session.user?.id, payload.session_id || ""]);
  } catch { return JSON.stringify([session.user?.id || "", ""]); }
}
// Chỉ một điều phối viên mỗi tab. SDK giữ autoRefreshToken + khóa đa tab.
export function taoKetNoi({win = window, doc = document, nav = navigator, fetchGoc = globalThis.fetch.bind(globalThis), origin} = {}) {
  let client, active = false, requested = false, starting = null, state = "idle", key = null, generation = 0;
  let pending = null, timer = null, attempt = 0, lastFocus = 0, hideTimer = null;
  let nextForce = 0, forceNeeded = false, box, label;
  let profile = null, observedKey = null, reconciliation = null, changeTimer = null;
  function readProfile() {
    try {
      const ls = win.localStorage;
      const manv = (ls.getItem("manv") || "").trim().toUpperCase();
      const cs = (ls.getItem("diadiem") || "").trim().toLowerCase();
      const admin = ls.getItem("is_admin");
      const kind = (ls.getItem("auth_kind") || (admin === "true" ? "admin" : admin === "false" ? "employee" : "")).toLowerCase();
      if (!manv || !["cs1","cs2"].includes(cs) || !["admin","employee"].includes(kind) ||
          admin !== String(kind === "admin")) return null;
      return {manv,cs,kind,edit:ls.getItem("quyen_sua_hoadon") || ""};
    } catch { return null; }
  }
  const sameProfile = () => !!profile && JSON.stringify(profile) === JSON.stringify(readProfile());
  const parts = k => { try { return JSON.parse(k || "null") || []; } catch { return []; } };
  const uuid = s => typeof s === "string" && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
  function cancelChangeTimer() { if (changeTimer !== null) clearTimeout(changeTimer); changeTimer = null; }
  function markChanged(session) {
    const candidate = sessionKey(session);
    if (state !== "changed" || observedKey !== candidate) {
      generation++; observedKey = candidate; cancelTimer(); cancelChangeTimer();
      update("changed","identity-changed");
      // Callback auth chỉ đánh dấu. Thực hiện RPC sau khi SDK đã nhả khóa.
      changeTimer = setTimeout(() => { changeTimer = null; void reconcile(); }, 700);
    }
  }
  async function reconcile() {
    if (!active || state !== "changed" || nav.onLine === false) return false;
    if (reconciliation) return reconciliation;
    const gen = generation, oldKey = key;
    const work = (async () => {
      try {
        if (!sameProfile()) { record("profile-mismatch","changed"); return false; }
        const [oldUid,oldSid] = parts(oldKey);
        if (!uuid(oldUid) || !uuid(oldSid)) return false;
        const first = await client.auth.getSession();
        if (first.error || !first.data?.session) return false;
        const candidate = first.data.session;
        const candidateKey = sessionKey(candidate);
        const [newUid,newSid] = parts(candidateKey);
        if (newUid !== oldUid || !uuid(newSid)) { record("different-account","changed"); return false; }
        if (generation !== gen || state !== "changed" || !sameProfile()) return false;
        const u = await client.auth.getUser();
        if (u.error || u.data?.user?.id !== oldUid) return false;
        // Cả phiên cũ lẫn mới phải thuộc cùng nhân viên tại DB (warehouse dùng chung UID).
        // RPC chỉ đọc, không nhận mặc định rằng cùng UID là cùng nhân viên.
        const v = await client.rpc("ht_ket_noi_xac_minh_phien_v102",{
          p_phien_cu:oldSid,p_manv:profile.manv,p_coso:profile.cs,p_kind:profile.kind
        });
        if (v.error || v.data?.ok !== true || v.data?.phien !== newSid) {
          record("server-identity-not-verified","changed"); return false;
        }
        const last = await client.auth.getSession();
        if (last.error || sessionKey(last.data?.session) !== candidateKey ||
            generation !== gen || state !== "changed" || key !== oldKey || !sameProfile()) return false;
        key = candidateKey; observedKey = candidateKey; generation++;
        cancelTimer(); cancelChangeTimer(); attempt = 0; forceNeeded = false; nextForce = 0;
        update("ok","same-actor-verified");
        win.dispatchEvent(new CustomEvent("ht:ket-noi-phuc-hoi"));
        return true;
      } catch {
        record("identity-check-unavailable","changed"); return false;
      }
    })();
    reconciliation = work;
    try { return await work; } finally { if (reconciliation === work) reconciliation = null; }
  }
  const log = [];
  const visible = () => !doc.hidden;
  const record = (event, status) => {
    log.push({time:new Date().toISOString(),event,status});
    if (log.length > 60) log.shift();
  };
  // Chỉ thông báo trạng thái, không làm lớp phủ chặn menu/nút của trang.
  // Tự ẩn ở MỌI trạng thái; ẩn thông báo không đồng nghĩa đã khôi phục phiên.
  function draw() {
    if (!doc.body || state === "idle") return;
    if (!box) {
      box = doc.createElement("aside");
      box.id = "ht-ket-noi-v1";
      box.setAttribute("role","status");
      box.setAttribute("aria-live","polite");
      box.setAttribute("aria-atomic","true");
      box.style.cssText = "position:fixed;top:4px;left:50%;transform:translateX(-50%);z-index:2147483000;max-width:min(94vw,560px);width:max-content;box-sizing:border-box;padding:8px 10px;border-radius:7px;box-shadow:0 2px 8px #0003;font:600 13px/1.4 system-ui,sans-serif;display:flex;align-items:center;pointer-events:none;overflow-wrap:anywhere;";
      // Toàn bộ toast không nhận click/chạm, kể cả phần chữ.
      // Không đặt nút bấm hoặc phần tử focusable trong toast.
      label = doc.createElement("span");
      label.style.pointerEvents = "none";
      box.append(label); doc.body.append(box);
    }
    clearTimeout(hideTimer);
    label.textContent = LABELS[state] || "";
    box.style.display = "flex";
    box.style.background = state === "ok" ? "#d9f8df" : ["expired","changed","denied"].includes(state) ? "#ffe0dc" : "#fff0be";
    box.style.color = "#172536";
    const shownState = state;
    hideTimer = setTimeout(() => {
      if (state === shownState) box.style.display = "none";
      hideTimer = null;
    }, state === "ok" ? 2500 : 5000);
  }
  function update(next, reason) {
    if (state === next) return;
    state = next; record(reason,next); draw();
    win.dispatchEvent(new CustomEvent("ht:ket-noi",{detail:{state,reason}}));
  }
  function cancelTimer() { if (timer !== null) clearTimeout(timer); timer = null; }
  function schedule(immediate = false) {
    if (!active || !visible() || nav.onLine === false || ["expired","changed","denied"].includes(state) || timer !== null) return;
    const delays = [2500,5000,10000,20000,40000,60000];
    timer = setTimeout(() => { timer = null; void recover(); }, immediate ? 0 : delays[Math.min(attempt,delays.length-1)]);
  }
  function report(error) {
    if (!active || ["expired","changed"].includes(state)) return;
    const kind = phanLoaiLoi(error);
    if (!kind) return;
    record("request-"+(Number(error.status)||0),kind);
    if (kind === "expired") { cancelTimer(); update("expired","session-ended"); return; }
    if (kind === "denied") return; // 403 nghiệp vụ không đồng nghĩa mất mạng.
    if (String(error.code || "") === "PGRST301") forceNeeded = true;
    update(nav.onLine === false ? "offline" : "retry","request-error");
    schedule();
  }
  async function trackedFetch(input, init) {
    let watched = false;
    try {
      const u = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
      watched = u.origin === origin && (u.pathname.startsWith("/rest/v1/") || u.pathname.startsWith("/storage/v1/"));
    } catch {}
    // Không đổi request, headers, body, response, timeout hay tự gửi lại.
    try {
      const response = await fetchGoc(input,init);
      if (watched && active && !response.ok) {
        const status = response.status;
        if (status === 401) {
          report({status});
          // Chỉ đọc mã lỗi JWT; không lưu body và không chờ clone ở luồng nghiệp vụ.
          try { void response.clone().json().then(e => {
            if (e?.code === "PGRST301") report({code:e.code,status});
          }).catch(()=>{}); } catch {}
        } else if (status === 408 || status === 429 || status >= 500) report({status});
      }
      return response;
    } catch (error) {
      if (watched && error?.name !== "AbortError") report(error);
      throw error;
    }
  }
  function assertIdentity(session) {
    if (!session) {
      if (active) { cancelTimer(); update("expired","no-session"); }
      throw new Error("Phiên đã kết thúc. Cần đăng nhập lại; không tự tải lại trang.");
    }
    const newKey = sessionKey(session);
    if (active && state === "expired") throw new Error("Phiên đã kết thúc. Cần xác thực lại.");
    if (active && (state === "changed" || (key && newKey !== key))) {
      if (state !== "changed" || observedKey !== newKey) markChanged(session);
      throw Object.assign(new Error("Phiên đăng nhập đã thay đổi. Chưa xác minh cùng người dùng."),{code:"HT_SESSION_CHANGED"});
    }
    if (active && !key) key = newKey;
    return session;
  }
  async function readSession() {
    const {data,error} = await client.auth.getSession();
    if (error) { report(error); throw error; }
    return assertIdentity(data?.session);
  }
  async function getSessionForUse() {
    try {
      let session;
      try { session = await readSession(); }
      catch (e) {
        if (state !== "changed" || !await reconcile()) throw e;
        session = await readSession();
      }
      if (session.expires_at && session.expires_at * 1000 <= Date.now()) {
        report({code:"PGRST301"});
        throw new Error("Phiên đang cần làm mới. Thử lại sau khi kết nối phục hồi.");
      }
      return session;
    } catch(e) {
      if (phanLoaiLoi(e) === "retry" || nav.onLine === false)
        throw new Error("Chưa xác minh được phiên do kết nối. Giữ nguyên hóa đơn, kiểm tra lại trước khi lưu.");
      throw e;
    }
  }
  function recover(manual = false, probe = true) {
    if (!active || state === "expired") return Promise.resolve(false);
    if (state === "changed") return reconcile();
    if (pending) return pending;
    if (nav.onLine === false) { update("offline","browser-offline"); return Promise.resolve(false); }
    if (!manual && !visible()) return Promise.resolve(false);
    cancelTimer();
    const currentGeneration = generation;
    const wasDegraded = ["offline","retry","waiting","denied"].includes(state);
    pending = (async () => {
      try {
        let session = await readSession();
        if (!active || currentGeneration !== generation) return false;
        // SDK getSession đã tự làm mới khi gần hết hạn; chỉ refresh cưỡng bức với PGRST301.
        if (forceNeeded && Date.now() >= nextForce) {
          nextForce = Date.now()+60000; forceNeeded = false;
          const {data,error} = await client.auth.refreshSession();
          if (error) { report(error); throw error; }
          session = assertIdentity(data?.session);
        }
        if (probe || wasDegraded) {
          const userResult = await client.auth.getUser();
          if (userResult.error) {
            if (Number(userResult.error.status) === 401 && !SESSION_ERRORS.has(userResult.error.code)) forceNeeded = true;
            throw userResult.error;
          }
          if (!userResult.data?.user || userResult.data.user.id !== session.user?.id)
            throw Object.assign(new Error("Không xác minh được phiên"), {code:"session_not_found"});
          // RPC chỉ đọc đã có sẵn trong luồng lưu hóa đơn.
          const result = await client.rpc("server_now_iso");
          if (result.error || !result.data) throw result.error ? {...result.error,status:result.status || result.error.status} : new Error("Không xác minh được máy chủ");
        }
        if (!active || currentGeneration !== generation || ["changed","expired"].includes(state)) return false;
        attempt = 0;
        if (wasDegraded || manual) {
          update("ok","verified");
          win.dispatchEvent(new CustomEvent("ht:ket-noi-phuc-hoi"));
        }
        return true;
      } catch(e) {
        if (!active || currentGeneration !== generation || ["changed","expired"].includes(state)) return false;
        const kind = phanLoaiLoi(e);
        if (kind === "expired") update("expired","session-ended");
        else if (kind === "denied" || !kind) update("denied","verification-failed");
        else { update(nav.onLine === false ? "offline":"retry","verification-retry"); attempt++; schedule(); }
        return false;
      }
    })().finally(() => { pending = null; });
    return pending;
  }
  function wake() {
    if (!active || !visible() || Date.now()-lastFocus < 15000) return;
    lastFocus = Date.now();
    if (["retry","offline","waiting"].includes(state)) { cancelTimer(); void recover(); }
    else if (state !== "denied") void recover(false,false);
  }
  function attach(sb) {
    if (client) return;
    client = sb;
    client.auth.onAuthStateChange((event,session) => {
      // Không gọi API Supabase trực tiếp bên trong callback auth (tránh deadlock).
      if (!active) {
        if (requested && session && ["INITIAL_SESSION","SIGNED_IN","TOKEN_REFRESHED"].includes(event)) setTimeout(()=>start(session),0);
        return;
      }
      if (event === "SIGNED_OUT") { generation++; cancelTimer(); cancelChangeTimer(); update("expired","signed-out"); return; }
      if (state === "expired") return; // đăng xuất thật: không tự đăng nhập.
      if (session && key && (sessionKey(session) !== key || state === "changed")) markChanged(session);
    });
    win.addEventListener("online",()=>{ if (active && state === "changed") void reconcile(); else if (active && state !== "expired") { update("retry","browser-online"); cancelTimer(); void recover(); } });
    win.addEventListener("offline",()=>{ if (active && !["expired","changed"].includes(state)) { cancelTimer(); update("offline","browser-offline"); } });
    win.addEventListener("focus",wake);
    doc.addEventListener("visibilitychange",wake);
    setInterval(wake, 5*60*1000);
  }
  function start(session, explicitLogin = false) {
    requested = true;
    if (active && !(explicitLogin && session)) return;
    if (!session) {
      // Một số trang đăng ký keeper ngay khi mở, trước lúc đăng nhập.
      if (!starting && !active) starting = client.auth.getSession().then(({data,error}) => {
        if (!error && data?.session && !active) start(data.session);
      }).catch(()=>{}).finally(()=>{starting=null;});
      return;
    }
    const reset = active;
    active = true; key = sessionKey(session); observedKey = key; profile = readProfile();
    generation++; attempt = 0; cancelChangeTimer(); cancelTimer();
    forceNeeded = false; nextForce = 0;
    if (reset) { cancelTimer(); update("ok","explicit-login"); }
    if (nav.onLine === false) update("offline","start-offline");
    else void recover(false,false);
  }
  return {version:VERSION,attach,start,fetch:trackedFetch,report,reconnect:()=>recover(true),getSessionForUse,
    getState:()=>state,getDiagnostics:()=>({version:VERSION,state,events:log.map(x=>({...x}))})};
}
