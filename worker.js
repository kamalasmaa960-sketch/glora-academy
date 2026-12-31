const COOKIE_NAME = 'glora_session';
const SESSION_DAYS = 7;
const PBKDF2_ITER = 10000;
const LOGIN_WINDOW_MIN = 15;
const LOGIN_MAX_FAILS = 8;
const USER_MAX_FAILS = 5;
const TZ = 'Africa/Cairo';
var AR_COUNT={
 'سؤال':['سؤال','سؤالان','أسئلة','سؤالًا','سؤال واحد'],
 'نقطة':['نقطة','نقطتان','نقاط','نقطة','نقطة واحدة'],
 'محاولة':['محاولة','محاولتان','محاولات','محاولة','محاولة واحدة'],
 'طالب':['طالب','طالبان','طلاب','طالبًا','طالب واحد'],
 'ناجح':['ناجح','ناجحان','ناجحين','ناجحًا','ناجح واحد'],
 'درس':['درس','درسان','دروس','درسًا','درس واحد'],
 'دقيقة':['دقيقة','دقيقتان','دقائق','دقيقة','دقيقة واحدة'],
 'بند':['بند','بندان','بنود','بندًا','بند واحد'],
 'كورس':['كورس','كورسان','كورسات','كورسًا','كورس واحد'],
 'اشتراك':['اشتراك','اشتراكان','اشتراكات','اشتراكًا','اشتراك واحد'],
 'يوم':['يوم','يومان','أيام','يومًا','يوم واحد'],
 'ساعة':['ساعة','ساعتان','ساعات','ساعة','ساعة واحدة'],
 'مدرس':['مدرس','مدرسان','مدرسين','مدرسًا','مدرس واحد'],
 'اختبار':['اختبار','اختباران','اختبارات','اختبارًا','اختبار واحد'],
 'مهارة':['مهارة','مهارتان','مهارات','مهارة','مهارة واحدة'],
 'إشعار':['إشعار','إشعاران','إشعارات','إشعارًا','إشعار واحد'],
 'تقييم':['تقييم','تقييمان','تقييمات','تقييمًا','تقييم واحد'],
 'ملف':['ملف','ملفان','ملفات','ملفًا','ملف واحد'],
 'حصة':['حصة','حصتان','حصص','حصة','حصة واحدة'],
 'سجل':['سجل','سجلان','سجلات','سجلًا','سجل واحد'],
 'مشاهدة':['مشاهدة','مشاهدتان','مشاهدات','مشاهدة','مشاهدة واحدة'],
 'مراجعة':['مراجعة','مراجعتان','مراجعات','مراجعة','مراجعة واحدة']
};
function arCount(n, key) {
  var f = AR_COUNT[key] || [key, key, key, key, key];
  n = Number(n) || 0;
  if (n === 0) return '0 ' + f[0];
  if (n === 1) return f[4];
  if (n === 2) return f[1];
  if (n >= 3 && n <= 10) return n + ' ' + f[2];
  return n + ' ' + f[3];
}


const STATUS_LABEL = {
  active: 'نشط', pending: 'بانتظار الموافقة', suspended: 'موقوف', rejected: 'مرفوض', disabled: 'معطّل',
  draft: 'مسودة', published: 'منشور', completed: 'مكتمل',
  new: 'جديد', read: 'مقروء', archived: 'مؤرشف',
  handled: 'تم', in_progress: 'جارٍ', submitted: 'تم التسليم', graded: 'مصحح', expired: 'منتهي'
};

function newId(prefix) {
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let s = '';
  for (const b of bytes) s += b.toString(16).padStart(2, '0');
  return prefix + '_' + s;
}

function nowIso() { return new Date().toISOString(); }

function toIso(d) { return (d instanceof Date ? d : new Date(d)).toISOString(); }

function cairoDateKey(d) {
  const dt = d instanceof Date ? d : new Date(d);
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(dt);
  const g = (t) => parts.find((p) => p.type === t).value;
  return g('year') + '-' + g('month') + '-' + g('day');
}

function cairoDisplay(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false
  }).formatToParts(d);
  const g = (t) => parts.find((p) => p.type === t).value;
  return g('day') + '/' + g('month') + '/' + g('year') + ' - ' + g('hour') + ':' + g('minute');
}

function monthStartIso(monthsBack) {
  const now = new Date();
  const key = cairoDateKey(now);
  const [y, m] = key.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 - (monthsBack || 0), 1));
  return d.toISOString().slice(0, 10) + 'T00:00:00.000Z';
}

function jsonResponse(data, status, extraHeaders) {
  const headers = new Headers(extraHeaders || {});
  headers.set('content-type', 'application/json; charset=utf-8');
  headers.set('cache-control', 'no-store');
  headers.set('x-content-type-options', 'nosniff');
  return new Response(JSON.stringify(data), { status: status || 200, headers });
}

function htmlResponse(body, status, extraHeaders) {
  const headers = new Headers(extraHeaders || {});
  headers.set('content-type', 'text/html; charset=utf-8');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'strict-origin-when-cross-origin');
  headers.set('x-frame-options', 'SAMEORIGIN');
  return new Response(body, { status: status || 200, headers });
}

function textResponse(body, status, type) {
  const headers = new Headers();
  headers.set('content-type', type || 'text/plain; charset=utf-8');
  return new Response(body, { status: status || 200, headers });
}

function bad(message, status) { return jsonResponse({ ok: false, error: message }, status || 400); }

function esc(v) {
  if (v === null || v === undefined) return '';
  return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function str(v, max) {
  if (v === null || v === undefined) return '';
  let s = String(v).trim();
  if (max && s.length > max) s = s.slice(0, max);
  return s;
}

function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v || '')); }

function money(cents, currency) {
  const v = Number(cents || 0) / 100;
  const s = (Math.round(v * 100) / 100).toFixed(2).replace(/\.00$/, '');
  return s + ' ' + (currency || 'جنيه');
}

async function sha256Hex(value) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function b64(bytes) {
  let s = '';
  const arr = new Uint8Array(bytes);
  for (let i = 0; i < arr.length; i++) s += String.fromCharCode(arr[i]);
  return btoa(s);
}

function unb64(s) {
  const raw = atob(s);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function hashPassword(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: PBKDF2_ITER, hash: 'SHA-256' }, key, 256);
  return 'pbkdf2$sha256$' + PBKDF2_ITER + '$' + b64(salt) + '$' + b64(bits);
}

async function verifyPassword(password, stored) {
  try {
    const parts = String(stored || '').split('$');
    if (parts.length !== 5) return { ok: false, rehash: false };
    const iter = parseInt(parts[2], 10);
    const salt = unb64(parts[3]);
    const expected = parts[4];
    const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, key, 256);
    const got = b64(bits);
    let diff = got.length === expected.length ? 0 : 1;
    for (let i = 0; i < Math.min(got.length, expected.length); i++) diff |= got.charCodeAt(i) ^ expected.charCodeAt(i);
    return { ok: diff === 0, rehash: diff === 0 && iter < PBKDF2_ITER };
  } catch (e) {
    return { ok: false, rehash: false };
  }
}

function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function parseCookies(request) {
  const out = {};
  const header = request.headers.get('cookie') || '';
  header.split(';').forEach((pair) => {
    const i = pair.indexOf('=');
    if (i > 0) out[pair.slice(0, i).trim()] = decodeURIComponent(pair.slice(i + 1).trim());
  });
  return out;
}

function sessionCookie(token, maxAgeSeconds, secure) {
  const bits = [COOKIE_NAME + '=' + encodeURIComponent(token), 'Path=/', 'HttpOnly', 'SameSite=Lax', 'Max-Age=' + maxAgeSeconds];
  if (secure) bits.push('Secure');
  return bits.join('; ');
}

function clientIp(request) {
  return request.headers.get('cf-connecting-ip') || request.headers.get('x-forwarded-for') || '';
}

async function all(env, sql, params) {
  const st = params && params.length ? env.DB.prepare(sql).bind(...params) : env.DB.prepare(sql);
  const res = await st.all();
  return res.results || [];
}

async function first(env, sql, params) {
  const st = params && params.length ? env.DB.prepare(sql).bind(...params) : env.DB.prepare(sql);
  return await st.first();
}

async function run(env, sql, params) {
  const st = params && params.length ? env.DB.prepare(sql).bind(...params) : env.DB.prepare(sql);
  return await st.run();
}

async function batchAll(env, items) {
  const stmts = items.map((it) => (it[1] && it[1].length ? env.DB.prepare(it[0]).bind(...it[1]) : env.DB.prepare(it[0])));
  const res = await env.DB.batch(stmts);
  return (res || []).map((r) => (r && r.results) || []);
}

const CACHE_TTL_PUBLIC = 300;
const CACHE_TTL_LIST = 120;
const CACHE_TTL_USER = 30;
const CACHE_EPOCH_MEMO_MS = 10000;
let CACHE_MEMO = { epoch: 0, at: 0 };
const PUBLIC_CACHE = {
  '/api/public/bootstrap': CACHE_TTL_PUBLIC,
  '/api/public/courses': CACHE_TTL_LIST,
  '/api/public/teachers': CACHE_TTL_PUBLIC
};
const PUBLIC_CACHE_PREFIX = ['/api/public/courses/', '/api/public/teachers/'];
const USER_CACHE = [
  '/api/me/overview',
  '/api/student/files',
  '/api/teacher/files',
  '/api/admin/files',
  '/api/student/dashboard',
  '/api/teacher/dashboard'
];
function cacheStore() {
  try { return typeof caches !== 'undefined' && caches.default ? caches.default : null; } catch (e) { return null; }
}
async function cacheEpoch(env) {
  const now = Date.now();
  if (CACHE_MEMO.at && now - CACHE_MEMO.at < CACHE_EPOCH_MEMO_MS) return CACHE_MEMO.epoch;
  let epoch = CACHE_MEMO.epoch;
  try {
    const row = await first(env, "SELECT value FROM cache_meta WHERE key = 'epoch'");
    epoch = row ? Number(row.value) || 0 : 0;
  } catch (e) { epoch = CACHE_MEMO.epoch; }
  CACHE_MEMO = { epoch: epoch, at: now };
  return epoch;
}
async function bumpCache(env) {
  CACHE_MEMO = { epoch: CACHE_MEMO.epoch + 1, at: Date.now() };
  try {
    const t = nowIso();
    await run(env, "INSERT INTO cache_meta (key, value, updated_at) VALUES ('epoch', '1', ?) ON CONFLICT(key) DO UPDATE SET value = CAST(CAST(cache_meta.value AS INTEGER) + 1 AS TEXT), updated_at = ?", [t, t]);
  } catch (e) {}
}
function cacheSpecFor(pathname, search, auth) {
  if (PUBLIC_CACHE[pathname]) return { key: 'pub:' + pathname + (search || ''), ttl: PUBLIC_CACHE[pathname] };
  for (const pre of PUBLIC_CACHE_PREFIX) if (pathname.startsWith(pre)) return { key: 'pub:' + pathname + (search || ''), ttl: CACHE_TTL_LIST };
  if (!auth) return null;
  if (USER_CACHE.indexOf(pathname) >= 0) return { key: 'usr:' + auth.user.id + ':' + pathname + (search || ''), ttl: CACHE_TTL_USER };
  return null;
}
function cacheKeyRequest(key, epoch) {
  return new Request('https://academy-cache.internal/' + encodeURIComponent(key) + '?e=' + epoch);
}
async function cachedApiResponse(env, url, auth, producer, method) {
  const verb = (method || 'GET').toUpperCase();
  if (verb !== 'GET' && verb !== 'HEAD') return await producer();
  const spec = cacheSpecFor(url.pathname, url.search, auth);
  if (!spec) return await producer();
  const store = cacheStore();
  if (!store) return await producer();
  const epoch = await cacheEpoch(env);
  const keyReq = cacheKeyRequest(spec.key, epoch);
  try {
    const hit = await store.match(keyReq);
    if (hit) {
      const body = await hit.text();
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-cache': 'HIT', 'x-content-type-options': 'nosniff' } });
    }
  } catch (e) {}
  const res = await producer();
  if (res && res.status === 200) {
    try {
      const body = await res.clone().text();
      await store.put(keyReq, new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'max-age=' + spec.ttl } }));
      return new Response(body, { status: 200, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-cache': 'MISS', 'x-content-type-options': 'nosniff' } });
    } catch (e) {}
  }
  return res;
}

async function getSettings(env) {
  const rows = await all(env, 'SELECT key, value FROM academy_settings');
  const map = {};
  rows.forEach((r) => { map[r.key] = r.value; });
  return map;
}

async function setSetting(env, key, value) {
  await run(env, 'INSERT INTO academy_settings (key, value, updated_at) VALUES (?,?,?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at', [key, String(value), nowIso()]);
}

async function logActivity(env, request, actor, action, entityType, entityId, details) {
  try {
    await run(env, 'INSERT INTO activity_logs (id, actor_user_id, actor_name, actor_role, action, entity_type, entity_id, details, ip, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
      newId('log'), actor ? actor.id : null, actor ? actor.full_name : 'زائر', actor ? actor.role_key : 'guest',
      action, entityType || null, entityId || null, details ? JSON.stringify(details) : null, clientIp(request), nowIso()
    ]);
  } catch (e) { /* logging must never break the request */ }
}
class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

function fail(message, status) { throw new HttpError(status || 400, message); }

async function resolvePermissions(env, userId, roleId) {
  const perms = new Set();
  const rolePerms = await all(env, 'SELECT p.permission_key AS k FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?', [roleId]);
  rolePerms.forEach((r) => perms.add(r.k));
  const overrides = await all(env, 'SELECT p.permission_key AS k, up.effect AS effect FROM user_permissions up JOIN permissions p ON p.id = up.permission_id WHERE up.user_id = ?', [userId]);
  overrides.forEach((o) => { if (o.effect === 'deny') perms.delete(o.k); else perms.add(o.k); });
  return perms;
}

async function getAuth(request, env) {
  const token = parseCookies(request)[COOKIE_NAME];
  if (!token) return null;
  const tokenHash = await sha256Hex(token);
  const row = await first(env, 'SELECT s.id AS session_id, s.expires_at, s.revoked_at, u.id, u.full_name, u.email, u.username, u.phone, u.status, u.role_id, u.must_change_password, r.role_key, r.name_ar AS role_name FROM auth_sessions s JOIN users u ON u.id = s.user_id JOIN roles r ON r.id = u.role_id WHERE s.token_hash = ?', [tokenHash]);
  if (!row) return null;
  if (row.revoked_at) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;
  if (row.status !== 'active') return null;
  const permissions = await resolvePermissions(env, row.id, row.role_id);
  const user = {
    id: row.id, full_name: row.full_name, email: row.email, username: row.username, phone: row.phone,
    role_id: row.role_id, role_key: row.role_key, role_name: row.role_name,
    must_change_password: row.must_change_password, session_id: row.session_id
  };
  return { user, permissions };
}

function hasPerm(auth, key) {
  if (!auth) return false;
  if (auth.user.role_key === 'admin') return true;
  return auth.permissions.has(key);
}

function requirePerm(auth, key) {
  if (!auth) fail('يجب تسجيل الدخول أولاً', 401);
  if (!hasPerm(auth, key)) fail('لا تملك صلاحية لهذا الإجراء', 403);
  return auth;
}

async function createSession(env, request, user) {
  const token = randomToken();
  const tokenHash = await sha256Hex(token);
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  await run(env, 'INSERT INTO auth_sessions (id, user_id, token_hash, user_agent, ip, created_at, last_seen_at, expires_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('sess'), user.id, tokenHash, (request.headers.get('user-agent') || '').slice(0, 200), clientIp(request), nowIso(), nowIso(), expires
  ]);
  return { token, expires };
}

async function revokeSessions(env, userId, exceptSessionId) {
  if (exceptSessionId) {
    await run(env, 'UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND id != ? AND revoked_at IS NULL', [nowIso(), userId, exceptSessionId]);
  } else {
    await run(env, 'UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [nowIso(), userId]);
  }
}

function passwordProblem(pw) {
  if (!pw || String(pw).length < 8) return 'كلمة المرور يجب أن تكون 8 أحرف على الأقل';
  if (!/[A-Za-z\u0600-\u06FF]/.test(pw) || !/[0-9]/.test(pw)) return 'كلمة المرور يجب أن تحتوي حروفًا وأرقامًا';
  return '';
}

async function recentLoginFails(env, email, ip) {
  const since = new Date(Date.now() - LOGIN_WINDOW_MIN * 60000).toISOString();
  const byEmail = await first(env, 'SELECT COUNT(*) AS c FROM login_attempts WHERE success = 0 AND email = ? AND created_at >= ?', [String(email || '').toLowerCase(), since]);
  const byIp = await first(env, 'SELECT COUNT(*) AS c FROM login_attempts WHERE success = 0 AND ip = ? AND created_at >= ?', [ip, since]);
  return { email: byEmail ? byEmail.c : 0, ip: byIp ? byIp.c : 0 };
}

async function recordLogin(env, request, email, success, reason) {
  await run(env, 'INSERT INTO login_attempts (id, email, ip, success, reason, created_at) VALUES (?,?,?,?,?,?)', [
    newId('la'), String(email || '').toLowerCase().slice(0, 160), clientIp(request), success ? 1 : 0, reason || null, nowIso()
  ]);
}

async function handleLogin(env, request, body) {
  const email = str(body.email, 160).toLowerCase();
  const password = String(body.password || '');
  if (!email || !password) fail('أدخل البريد وكلمة المرور');
  const ip = clientIp(request);
  const fails = await recentLoginFails(env, email, ip);
  if (fails.ip >= LOGIN_MAX_FAILS || fails.email >= LOGIN_MAX_FAILS) {
    fail('محاولات دخول كثيرة. جرّب بعد ' + arCount(LOGIN_WINDOW_MIN,'دقيقة'), 429);
  }
  const user = await first(env, 'SELECT * FROM users WHERE lower(email) = ? OR lower(username) = ?', [email, email]);
  if (!user) {
    await recordLogin(env, request, email, false, 'not_found');
    fail('البريد أو كلمة المرور غير صحيحة', 401);
  }
  if (user.locked_until && new Date(user.locked_until).getTime() > Date.now()) {
    await recordLogin(env, request, email, false, 'locked');
    fail('الحساب مقفل مؤقتًا بسبب محاولات فاشلة. جرّب بعد قليل', 423);
  }
  const check = await verifyPassword(password, user.password_hash);
  if (!check.ok) {
    const count = (user.failed_login_count || 0) + 1;
    const lockUntil = count >= USER_MAX_FAILS ? new Date(Date.now() + 15 * 60000).toISOString() : null;
    await run(env, 'UPDATE users SET failed_login_count = ?, locked_until = ? WHERE id = ?', [count, lockUntil, user.id]);
    await recordLogin(env, request, email, false, 'bad_password');
    fail('البريد أو كلمة المرور غير صحيحة', 401);
  }
  if (user.status === 'pending') fail('حسابك بانتظار موافقة إدارة الأكاديمية', 403);
  if (user.status === 'suspended') fail('هذا الحساب موقوف. تواصل مع إدارة الأكاديمية', 403);
  if (user.status === 'rejected') fail('طلب هذا الحساب مرفوض', 403);
  if (user.status !== 'active') fail('هذا الحساب غير مفعّل', 403);

  if (check.rehash) {
    const rehashed = await hashPassword(password);
    await run(env, 'UPDATE users SET password_hash = ? WHERE id = ?', [rehashed, user.id]);
  }
  await run(env, 'UPDATE users SET failed_login_count = 0, locked_until = NULL, last_login_at = ?, last_login_ip = ? WHERE id = ?', [nowIso(), ip, user.id]);
  await recordLogin(env, request, email, true, 'ok');
  const session = await createSession(env, request, user);
  const role = await first(env, 'SELECT role_key, name_ar FROM roles WHERE id = ?', [user.role_id]);
  await logActivity(env, request, { id: user.id, full_name: user.full_name, role_key: role ? role.role_key : '' }, 'login', 'user', user.id, { email: user.email });
  const secure = new URL(request.url).protocol === 'https:';
  const home = role && role.role_key === 'admin' ? '/admin' : role && role.role_key === 'teacher' ? '/teacher' : role && role.role_key === 'student' ? '/student' : '/account';
  return jsonResponse({ ok: true, redirect: home }, 200, {
    'set-cookie': sessionCookie(session.token, SESSION_DAYS * 86400, secure)
  });
}

async function handleRegisterStudent(env, request, body) {
  const settings = await getSettings(env);
  if (settings.registration_open !== '1') fail('التسجيل مغلق حاليًا. تواصل مع إدارة الأكاديمية', 403);
  const fullName = str(body.full_name, 120);
  const phone = str(body.phone, 20);
  const email = str(body.email, 160).toLowerCase();
  const gradeId = str(body.grade_id, 40);
  const governorate = str(body.governorate, 60);
  const parentPhone = str(body.parent_phone, 20);
  const password = String(body.password || '');
  const confirm = String(body.password_confirm || '');
  if (fullName.length < 3) fail('اكتب الاسم الكامل');
  if (!/^[0-9+\s-]{8,20}$/.test(phone)) fail('رقم الهاتف غير صحيح');
  if (!isEmail(email)) fail('البريد الإلكتروني غير صحيح');
  if (!gradeId) fail('اختر الصف الدراسي');
  const grade = await first(env, 'SELECT id FROM grades WHERE id = ? AND status = ?', [gradeId, 'active']);
  if (!grade) fail('الصف الدراسي غير متاح');
  const pwProblem = passwordProblem(password);
  if (pwProblem) fail(pwProblem);
  if (password !== confirm) fail('كلمتا المرور غير متطابقتين');
  const existing = await first(env, 'SELECT id FROM users WHERE lower(email) = ?', [email]);
  if (existing) fail('هذا البريد مسجل بالفعل. جرّب تسجيل الدخول', 409);
  const role = await first(env, 'SELECT id FROM roles WHERE role_key = ?', ['student']);
  const hash = await hashPassword(password);
  const userId = newId('usr');
  const ts = nowIso();
  const countRow = await first(env, 'SELECT COUNT(*) AS c FROM student_profiles');
  const code = 'ST-' + String((countRow ? countRow.c : 0) + 1001);
  await run(env, 'INSERT INTO users (id, role_id, full_name, email, username, phone, password_hash, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
    userId, role.id, fullName, email, null, phone, hash, 'active', ts, ts
  ]);
  await run(env, 'INSERT INTO student_profiles (user_id, student_code, grade_id, governorate, parent_phone, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', [
    userId, code, gradeId, governorate, parentPhone, ts, ts
  ]);
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), userId, 'مرحبًا بك في الأكاديمية', 'تم إنشاء حسابك بنجاح. يمكنك استكشاف الكورسات وإرسال طلب اشتراك، وسيظهر المحتوى بعد موافقة الإدارة.', 'account', '/account', 0, ts
  ]);
  await logActivity(env, request, { id: userId, full_name: fullName, role_key: 'student' }, 'student.register', 'user', userId, { email });
  const user = await first(env, 'SELECT * FROM users WHERE id = ?', [userId]);
  const session = await createSession(env, request, user);
  const secure = new URL(request.url).protocol === 'https:';
  return jsonResponse({ ok: true, redirect: '/student', student_code: code }, 200, {
    'set-cookie': sessionCookie(session.token, SESSION_DAYS * 86400, secure)
  });
}

async function handleTeacherRequest(env, request, body) {
  const settings = await getSettings(env);
  if (settings.teacher_registration_open !== '1') fail('تقديم طلبات المدرسين مغلق حاليًا', 403);
  const fullName = str(body.full_name, 120);
  const specialization = str(body.specialization, 120);
  const subjectLabel = str(body.subject_label, 120);
  const phone = str(body.phone, 20);
  const email = str(body.email, 160).toLowerCase();
  const username = str(body.username, 60).toLowerCase();
  const avatarUrl = str(body.avatar_url, 500);
  const bio = str(body.bio, 2000);
  const gradesTaught = str(body.grades_taught, 300);
  const password = String(body.password || '');
  const confirm = String(body.password_confirm || '');
  if (fullName.length < 3) fail('اكتب الاسم الكامل');
  if (!specialization) fail('اكتب التخصص');
  if (!subjectLabel) fail('اكتب المادة');
  if (!/^[0-9+\s-]{8,20}$/.test(phone)) fail('رقم الهاتف غير صحيح');
  if (!isEmail(email)) fail('البريد الإلكتروني غير صحيح');
  if (!/^[a-z0-9_.]{4,40}$/.test(username)) fail('اسم المستخدم: 4 أحرف على الأقل، حروف إنجليزية وأرقام فقط');
  if (avatarUrl && !/^https?:\/\//i.test(avatarUrl)) fail('رابط الصورة يجب أن يبدأ بـ http أو https');
  const pwProblem = passwordProblem(password);
  if (pwProblem) fail(pwProblem);
  if (password !== confirm) fail('كلمتا المرور غير متطابقتين');
  const dupEmail = await first(env, 'SELECT id FROM users WHERE lower(email) = ?', [email]);
  const dupReq = await first(env, 'SELECT id FROM teacher_requests WHERE lower(email) = ? AND status = ?', [email, 'pending']);
  if (dupEmail || dupReq) fail('يوجد حساب أو طلب بهذا البريد بالفعل', 409);
  const dupUser = await first(env, 'SELECT id FROM users WHERE lower(username) = ?', [username]);
  if (dupUser) fail('اسم المستخدم مستخدم بالفعل', 409);
  const hash = await hashPassword(password);
  const id = newId('treq');
  await run(env, 'INSERT INTO teacher_requests (id, full_name, specialization, subject_label, phone, email, username, password_hash, avatar_url, bio, grades_taught, status, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [
    id, fullName, specialization, subjectLabel, phone, email, username, hash, avatarUrl, bio, gradesTaught, 'pending', nowIso()
  ]);
  await logActivity(env, request, null, 'teacher.request', 'teacher_request', id, { email, fullName });
  return jsonResponse({ ok: true, message: 'تم إرسال طلبك. سيتم مراجعته من إدارة الأكاديمية، ويمكنك الدخول بعد الموافقة فقط.' });
}

async function handleChangePassword(env, request, auth, body) {
  if (!auth) fail('يجب تسجيل الدخول أولاً', 401);
  const current = String(body.current_password || '');
  const next = String(body.new_password || '');
  const confirm = String(body.new_password_confirm || '');
  const user = await first(env, 'SELECT * FROM users WHERE id = ?', [auth.user.id]);
  const check = await verifyPassword(current, user.password_hash);
  if (!check.ok) fail('كلمة المرور الحالية غير صحيحة', 401);
  const problem = passwordProblem(next);
  if (problem) fail(problem);
  if (next !== confirm) fail('كلمتا المرور غير متطابقتين');
  if (next === current) fail('اختر كلمة مرور مختلفة عن الحالية');
  const hash = await hashPassword(next);
  await run(env, 'UPDATE users SET password_hash = ?, must_change_password = 0, password_changed_at = ?, updated_at = ? WHERE id = ?', [hash, nowIso(), nowIso(), user.id]);
  await revokeSessions(env, user.id, auth.user.session_id);
  await logActivity(env, request, auth.user, 'password.change', 'user', user.id, {});
  return jsonResponse({ ok: true, message: 'تم تغيير كلمة المرور' });
}

async function handleResetRequest(env, request, body) {
  const email = str(body.email, 160).toLowerCase();
  if (!isEmail(email)) fail('البريد الإلكتروني غير صحيح');
  const user = await first(env, 'SELECT id, full_name FROM users WHERE lower(email) = ?', [email]);
  if (user) {
    const openReq = await first(env, 'SELECT id FROM password_reset_requests WHERE user_id = ? AND status = ?', [user.id, 'pending']);
    if (!openReq) {
      await run(env, 'INSERT INTO password_reset_requests (id, user_id, status, note, created_at) VALUES (?,?,?,?,?)', [newId('prr'), user.id, 'pending', str(body.note, 300), nowIso()]);
      await logActivity(env, request, null, 'password.reset_request', 'user', user.id, {});
    }
  }
  return jsonResponse({ ok: true, message: 'إذا كان البريد مسجلًا فسيظهر الطلب لإدارة الأكاديمية، وسيتم التواصل معك لتعيين كلمة مرور جديدة.' });
}

async function handleSetup(env, request, body) {
  const adminRole = await first(env, 'SELECT id FROM roles WHERE role_key = ?', ['admin']);
  const existing = await first(env, 'SELECT COUNT(*) AS c FROM users WHERE role_id = ?', [adminRole.id]);
  if (existing && existing.c > 0) fail('تم إعداد حساب المدير بالفعل. استخدم صفحة تسجيل الدخول', 409);
  const key = String(body.setup_key || '');
  const expected = env.SETUP_KEY;
  if (!expected) fail('لم يتم ضبط مفتاح الإعداد SETUP_KEY في إعدادات Cloudflare', 500);
  if (key.length !== String(expected).length || key !== String(expected)) fail('مفتاح الإعداد غير صحيح', 403);
  const fullName = str(body.full_name, 120);
  const email = str(body.email, 160).toLowerCase();
  const password = String(body.password || '');
  if (fullName.length < 3) fail('اكتب اسم المدير');
  if (!isEmail(email)) fail('البريد الإلكتروني غير صحيح');
  const problem = passwordProblem(password);
  if (problem) fail(problem);
  const hash = await hashPassword(password);
  const id = newId('usr');
  const ts = nowIso();
  await run(env, 'INSERT INTO users (id, role_id, full_name, email, username, phone, password_hash, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
    id, adminRole.id, fullName, email, email.split('@')[0], null, hash, 'active', ts, ts
  ]);
  await logActivity(env, request, { id, full_name: fullName, role_key: 'admin' }, 'setup.admin', 'user', id, {});
  const user = await first(env, 'SELECT * FROM users WHERE id = ?', [id]);
  const session = await createSession(env, request, user);
  const secure = new URL(request.url).protocol === 'https:';
  return jsonResponse({ ok: true, redirect: '/admin' }, 200, { 'set-cookie': sessionCookie(session.token, SESSION_DAYS * 86400, secure) });
}
async function adminStats(env) {
  const one = async (sql, params) => { const r = await first(env, sql, params || []); return r ? Number(Object.values(r)[0] || 0) : 0; };
  const totalStudents = await one("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'student'");
  const activeStudents = await one("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'student' AND u.status = 'active'");
  const totalTeachers = await one("SELECT COUNT(*) FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'teacher'");
  const pendingTeachers = await one("SELECT COUNT(*) FROM teacher_requests WHERE status = 'pending'");
  const courses = await one('SELECT COUNT(*) FROM courses');
  const publishedCourses = await one("SELECT COUNT(*) FROM courses WHERE status = 'published'");
  const lessons = await one('SELECT COUNT(*) FROM lessons');
  const newSubs = await one("SELECT COUNT(*) FROM course_enrollments WHERE requested_at >= ?", [monthStartIso(0)]);
  const pendingSubs = await one("SELECT COUNT(*) FROM course_enrollments WHERE status = 'pending'");
  const paymentsTotal = await one("SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE status = 'confirmed'");
  const revenueMonth = await one("SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE status = 'confirmed' AND created_at >= ?", [monthStartIso(0)]);
  const dues = await one("SELECT COALESCE(SUM(amount_cents),0) FROM teacher_earnings WHERE status = 'due'");
  const upcomingSessions = await one("SELECT COUNT(*) FROM sessions WHERE start_at >= ? AND status = 'scheduled'", [nowIso()]);
  const activeExams = await one("SELECT COUNT(*) FROM exams WHERE status = 'active'");
  const avgResult = await one("SELECT COALESCE(ROUND(AVG(percentage),1),0) FROM exam_results");
  const pendingPayments = await one("SELECT COUNT(*) FROM payment_requests WHERE status = 'pending'");
  const newMessages = await one("SELECT COUNT(*) FROM contact_messages WHERE status = 'new'");
  const resetRequests = await one("SELECT COUNT(*) FROM password_reset_requests WHERE status = 'pending'");
  const since = new Date(Date.now() - 13 * 86400000);
  const signupRows = await all(env, "SELECT u.created_at AS c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'student' AND u.created_at >= ?", [since.toISOString()]);
  const buckets = {};
  for (let i = 0; i < 14; i++) {
    const d = new Date(since.getTime() + i * 86400000);
    buckets[cairoDateKey(d)] = 0;
  }
  signupRows.forEach((r) => { const k = cairoDateKey(r.c); if (k in buckets) buckets[k] += 1; });
  const chart = Object.keys(buckets).sort().map((k) => ({ day: k, count: buckets[k] }));
  const recent = await all(env, 'SELECT id, actor_name, actor_role, action, entity_type, created_at FROM activity_logs ORDER BY created_at DESC LIMIT 12');
  return {
    ok: true,
    stats: {
      total_students: totalStudents, active_students: activeStudents, total_teachers: totalTeachers,
      pending_teachers: pendingTeachers, courses, published_courses: publishedCourses, lessons,
      new_subscriptions: newSubs, pending_subscriptions: pendingSubs, payments_total_cents: paymentsTotal,
      revenue_month_cents: revenueMonth, teacher_dues_cents: dues, upcoming_sessions: upcomingSessions,
      active_exams: activeExams, avg_result_percent: avgResult, pending_payments: pendingPayments,
      new_messages: newMessages, reset_requests: resetRequests
    },
    chart,
    recent_activity: recent
  };
}

async function adminListUsers(env, url) {
  const q = str(url.searchParams.get('q'), 100);
  const roleKey = str(url.searchParams.get('role'), 30);
  const status = str(url.searchParams.get('status'), 30);
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const perPage = Math.min(50, Math.max(5, parseInt(url.searchParams.get('per_page') || '20', 10) || 20));
  const where = [];
  const params = [];
  if (q) { where.push('(u.full_name LIKE ? OR u.email LIKE ? OR u.phone LIKE ? OR u.username LIKE ?)'); const like = '%' + q + '%'; params.push(like, like, like, like); }
  if (roleKey) { where.push('r.role_key = ?'); params.push(roleKey); }
  if (status) { where.push('u.status = ?'); params.push(status); }
  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const total = await first(env, 'SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id' + whereSql, params);
  const rows = await all(env, 'SELECT u.id, u.full_name, u.email, u.username, u.phone, u.status, u.last_login_at, u.created_at, u.must_change_password, r.role_key, r.name_ar AS role_name FROM users u JOIN roles r ON r.id = u.role_id' + whereSql + ' ORDER BY u.created_at DESC LIMIT ? OFFSET ?', params.concat([perPage, (page - 1) * perPage]));
  return { ok: true, users: rows, total: total ? total.c : 0, page, per_page: perPage };
}

async function adminGetUser(env, userId) {
  const u = await first(env, 'SELECT u.*, r.role_key, r.name_ar AS role_name FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [userId]);
  if (!u) fail('المستخدم غير موجود', 404);
  const rolePerms = await all(env, 'SELECT p.permission_key AS k FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id WHERE rp.role_id = ?', [u.role_id]);
  const overrides = await all(env, 'SELECT p.permission_key AS k, up.effect AS effect FROM user_permissions up JOIN permissions p ON p.id = up.permission_id WHERE up.user_id = ?', [userId]);
  const student = await first(env, 'SELECT sp.*, g.name_ar AS grade_name FROM student_profiles sp LEFT JOIN grades g ON g.id = sp.grade_id WHERE sp.user_id = ?', [userId]);
  const teacher = await first(env, 'SELECT * FROM teacher_profiles WHERE user_id = ?', [userId]);
  const sessions = await all(env, 'SELECT id, ip, created_at, last_seen_at, expires_at, revoked_at FROM auth_sessions WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [userId]);
  const activity = await all(env, 'SELECT action, entity_type, created_at FROM activity_logs WHERE actor_user_id = ? ORDER BY created_at DESC LIMIT 15', [userId]);
  const user = Object.assign({}, u);
  delete user.password_hash;
  return {
    ok: true, user,
    role_permissions: rolePerms.map((r) => r.k),
    permission_overrides: overrides,
    student_profile: student || null,
    teacher_profile: teacher || null,
    sessions, activity
  };
}

function generateTempPassword() {
  const letters = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(10));
  let s = '';
  for (let i = 0; i < 6; i++) s += letters[bytes[i] % letters.length];
  for (let i = 6; i < 10; i++) s += digits[bytes[i] % digits.length];
  return 'Gl' + s + '9';
}

async function adminCreateUser(env, request, auth, body) {
  const fullName = str(body.full_name, 120);
  const email = str(body.email, 160).toLowerCase();
  const phone = str(body.phone, 20);
  const roleKey = str(body.role_key, 30) || 'student';
  const gradeId = str(body.grade_id, 40);
  const status = str(body.status, 20) || 'active';
  if (fullName.length < 3) fail('اكتب الاسم الكامل');
  if (!isEmail(email)) fail('البريد الإلكتروني غير صحيح');
  const role = await first(env, 'SELECT id, role_key FROM roles WHERE role_key = ?', [roleKey]);
  if (!role) fail('الدور غير موجود');
  const dup = await first(env, 'SELECT id FROM users WHERE lower(email) = ?', [email]);
  if (dup) fail('البريد مسجل بالفعل', 409);
  let password = str(body.password, 100);
  let generated = false;
  if (password) { const p = passwordProblem(password); if (p) fail(p); }
  else { password = generateTempPassword(); generated = true; }
  const hash = await hashPassword(password);
  const id = newId('usr');
  const ts = nowIso();
  await run(env, 'INSERT INTO users (id, role_id, full_name, email, username, phone, password_hash, status, must_change_password, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [
    id, role.id, fullName, email, str(body.username, 60) || null, phone, hash, status, password ? 0 : 1, ts, ts
  ]);
  if (roleKey === 'student') {
    const countRow = await first(env, 'SELECT COUNT(*) AS c FROM student_profiles');
    await run(env, 'INSERT INTO student_profiles (user_id, student_code, grade_id, governorate, parent_phone, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', [
      id, 'ST-' + String((countRow ? countRow.c : 0) + 1001), gradeId || null, str(body.governorate, 60), str(body.parent_phone, 20), ts, ts
    ]);
  }
  if (roleKey === 'teacher') {
    await run(env, 'INSERT INTO teacher_profiles (user_id, specialization, subject_label, bio, avatar_url, grades_taught, teacher_share_percent, approved_at, approved_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [
      id, str(body.specialization, 120), str(body.subject_label, 120), str(body.bio, 1000), str(body.avatar_url, 500), str(body.grades_taught, 300), 70, ts, auth.user.id, ts, ts
    ]);
  }
  await logActivity(env, request, auth.user, 'user.create', 'user', id, { email, role: roleKey });
  return jsonResponse({ ok: true, id, temp_password: generated ? password : undefined, message: 'تم إنشاء المستخدم' });
}

async function adminUpdateUser(env, request, auth, userId, body) {
  const target = await first(env, 'SELECT u.*, r.role_key FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [userId]);
  if (!target) fail('المستخدم غير موجود', 404);
  const sets = [];
  const params = [];
  const allow = { full_name: 120, phone: 20, username: 60, governorate: 60, parent_phone: 20, specialization: 120, subject_label: 120, bio: 1000, avatar_url: 500, grades_taught: 300 };
  Object.keys(allow).forEach((field) => {
    if (body[field] !== undefined) {
      const val = str(body[field], allow[field]);
      if (field === 'full_name' && val.length < 3) fail('اكتب الاسم الكامل');
      if (field === 'avatar_url' && val && !/^https?:\/\//i.test(val)) fail('رابط الصورة يجب أن يبدأ بـ http أو https');
      if (field === 'full_name' || field === 'phone' || field === 'username') { sets.push(field + ' = ?'); params.push(val || null); }
    }
  });
  if (body.email !== undefined) {
    const email = str(body.email, 160).toLowerCase();
    if (!isEmail(email)) fail('البريد الإلكتروني غير صحيح');
    const dup = await first(env, 'SELECT id FROM users WHERE lower(email) = ? AND id != ?', [email, userId]);
    if (dup) fail('البريد مسجل لمستخدم آخر', 409);
    sets.push('email = ?'); params.push(email);
  }
  if (body.status !== undefined) {
    const status = str(body.status, 20);
    if (!['active', 'pending', 'suspended', 'rejected', 'disabled'].includes(status)) fail('حالة غير صحيحة');
    if (status !== 'active' && target.role_key === 'admin') {
      const admins = await first(env, "SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'admin' AND u.status = 'active' AND u.id != ?", [userId]);
      if (!admins || admins.c === 0) fail('لا يمكن إيقاف آخر مدير نشط');
    }
    sets.push('status = ?'); params.push(status);
    if (status !== 'active') { await run(env, 'UPDATE auth_sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL', [nowIso(), userId]); }
  }
  if (body.role_key !== undefined) {
    const role = await first(env, 'SELECT id, role_key FROM roles WHERE role_key = ?', [str(body.role_key, 30)]);
    if (!role) fail('الدور غير موجود');
    if (target.role_key === 'admin' && role.role_key !== 'admin') {
      const admins = await first(env, "SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'admin' AND u.status = 'active' AND u.id != ?", [userId]);
      if (!admins || admins.c === 0) fail('لا يمكن تغيير دور آخر مدير نشط');
    }
    sets.push('role_id = ?'); params.push(role.id);
  }
  if (!sets.length) fail('لا يوجد تغيير');
  sets.push('updated_at = ?'); params.push(nowIso()); params.push(userId);
  await run(env, 'UPDATE users SET ' + sets.join(', ') + ' WHERE id = ?', params);
  const profileFields = ['governorate', 'parent_phone'];
  if (target.role_key === 'student' && profileFields.some((f) => body[f] !== undefined)) {
    await run(env, 'UPDATE student_profiles SET governorate = COALESCE(?, governorate), parent_phone = COALESCE(?, parent_phone), updated_at = ? WHERE user_id = ?', [
      body.governorate !== undefined ? str(body.governorate, 60) : null, body.parent_phone !== undefined ? str(body.parent_phone, 20) : null, nowIso(), userId
    ]);
  }
  if (target.role_key === 'teacher') {
    const tSets = [];
    const tParams = [];
    ['specialization', 'subject_label', 'bio', 'avatar_url', 'grades_taught'].forEach((f) => {
      if (body[f] !== undefined) { tSets.push(f + ' = ?'); tParams.push(str(body[f], 1000)); }
    });
    if (body.teacher_share_percent !== undefined) {
      const pct = Number(body.teacher_share_percent);
      if (isNaN(pct) || pct < 0 || pct > 100) fail('نسبة المدرس يجب أن تكون بين 0 و 100');
      tSets.push('teacher_share_percent = ?'); tParams.push(pct);
    }
    if (tSets.length) { tSets.push('updated_at = ?'); tParams.push(nowIso()); tParams.push(userId); await run(env, 'UPDATE teacher_profiles SET ' + tSets.join(', ') + ' WHERE user_id = ?', tParams); }
  }
  await logActivity(env, request, auth.user, 'user.update', 'user', userId, { fields: Object.keys(body) });
  return jsonResponse({ ok: true, message: 'تم تحديث البيانات' });
}

async function adminResetPassword(env, request, auth, userId, body) {
  const target = await first(env, 'SELECT id, full_name FROM users WHERE id = ?', [userId]);
  if (!target) fail('المستخدم غير موجود', 404);
  let temp = str(body.temp_password, 100);
  if (temp) { const p = passwordProblem(temp); if (p) fail(p); }
  else temp = generateTempPassword();
  const hash = await hashPassword(temp);
  await run(env, 'UPDATE users SET password_hash = ?, must_change_password = 1, password_changed_at = ?, updated_at = ? WHERE id = ?', [hash, nowIso(), nowIso(), userId]);
  await revokeSessions(env, userId, null);
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), userId, 'تمت إعادة تعيين كلمة المرور', 'تم تعيين كلمة مرور مؤقتة لحسابك. استخدمها للدخول ثم غيّرها فورًا.', 'security', '/account', 0, nowIso()
  ]);
  await logActivity(env, request, auth.user, 'user.reset_password', 'user', userId, {});
  return jsonResponse({ ok: true, temp_password: temp, message: 'تم تعيين كلمة مرور مؤقتة. اعرضها للطالب مرة واحدة فقط.' });
}

async function adminSetUserPermissions(env, request, auth, userId, body) {
  const target = await first(env, 'SELECT id FROM users WHERE id = ?', [userId]);
  if (!target) fail('المستخدم غير موجود', 404);
  const items = Array.isArray(body.overrides) ? body.overrides : [];
  await run(env, 'DELETE FROM user_permissions WHERE user_id = ?', [userId]);
  for (const it of items) {
    const key = str(it.key, 60);
    const effect = it.effect === 'allow' ? 'allow' : it.effect === 'deny' ? 'deny' : '';
    if (!key || !effect) continue;
    const perm = await first(env, 'SELECT id FROM permissions WHERE permission_key = ?', [key]);
    if (!perm) continue;
    await run(env, 'INSERT INTO user_permissions (user_id, permission_id, effect, created_at) VALUES (?,?,?,?) ON CONFLICT(user_id, permission_id) DO UPDATE SET effect = excluded.effect', [userId, perm.id, effect, nowIso()]);
  }
  await logActivity(env, request, auth.user, 'user.permissions', 'user', userId, { count: items.length });
  return jsonResponse({ ok: true, message: 'تم حفظ صلاحيات المستخدم' });
}

async function adminDeleteUser(env, request, auth, userId) {
  if (userId === auth.user.id) fail('لا يمكنك حذف حسابك الحالي');
  const target = await first(env, 'SELECT u.id, r.role_key FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ?', [userId]);
  if (!target) fail('المستخدم غير موجود', 404);
  if (target.role_key === 'admin') {
    const admins = await first(env, "SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'admin' AND u.status = 'active' AND u.id != ?", [userId]);
    if (!admins || admins.c === 0) fail('لا يمكن حذف آخر مدير نشط');
  }
  const money = await first(env, 'SELECT (SELECT COUNT(*) FROM payments WHERE student_user_id = ?) + (SELECT COUNT(*) FROM financial_transactions WHERE teacher_user_id = ? OR student_user_id = ?) AS c', [userId, userId, userId]);
  if (money && money.c > 0) fail('لا يمكن حذف مستخدم له سجلات مالية. أوقف الحساب بدلًا من الحذف', 409);
  const refs = [
    ['activity_logs', 'actor_user_id'], ['password_reset_requests', 'handled_by'], ['teacher_requests', 'reviewed_by'],
    ['teacher_profiles', 'approved_by'], ['courses', 'created_by'], ['courses', 'approved_by'],
    ['course_enrollments', 'decided_by'], ['payments', 'confirmed_by'], ['payment_requests', 'reviewed_by'],
    ['sessions', 'created_by'], ['session_bookings', 'decided_by'], ['attendance', 'recorded_by'],
    ['exam_attempts', 'graded_by'], ['exams', 'created_by'], ['question_bank', 'created_by'],
    ['study_plans', 'created_by'], ['placement_tests', 'created_by'], ['schedules', 'created_by']
  ];
  for (const [table, column] of refs) {
    await run(env, 'UPDATE ' + table + ' SET ' + column + ' = NULL WHERE ' + column + ' = ?', [userId]);
  }
  await run(env, 'DELETE FROM users WHERE id = ?', [userId]);
  await logActivity(env, request, auth.user, 'user.delete', 'user', userId, {});
  return jsonResponse({ ok: true, message: 'تم حذف المستخدم' });
}

async function adminRoles(env) {
  const roles = await all(env, 'SELECT r.*, (SELECT COUNT(*) FROM users u WHERE u.role_id = r.id) AS users_count, (SELECT COUNT(*) FROM role_permissions rp WHERE rp.role_id = r.id) AS perms_count FROM roles r ORDER BY r.is_system DESC, r.created_at');
  const perms = await all(env, 'SELECT id, permission_key, group_key, name_ar FROM permissions ORDER BY group_key, permission_key');
  const matrix = await all(env, 'SELECT role_id, permission_id FROM role_permissions');
  return { ok: true, roles, permissions: perms, matrix };
}

async function adminSaveRole(env, request, auth, roleId, body) {
  const name = str(body.name_ar, 80);
  const desc = str(body.description, 300);
  if (roleId) {
    const role = await first(env, 'SELECT * FROM roles WHERE id = ?', [roleId]);
    if (!role) fail('الدور غير موجود', 404);
    if (!name) fail('اكتب اسم الدور');
    await run(env, 'UPDATE roles SET name_ar = ?, description = ? WHERE id = ?', [name, desc, roleId]);
    await logActivity(env, request, auth.user, 'role.update', 'role', roleId, { name });
    return jsonResponse({ ok: true, id: roleId, message: 'تم تحديث الدور' });
  }
  const key = str(body.role_key, 40).toLowerCase();
  if (!/^[a-z_]{3,30}$/.test(key)) fail('مفتاح الدور: حروف إنجليزية صغيرة فقط (3 أحرف على الأقل)');
  if (!name) fail('اكتب اسم الدور');
  const dup = await first(env, 'SELECT id FROM roles WHERE role_key = ?', [key]);
  if (dup) fail('مفتاح الدور مستخدم بالفعل', 409);
  const id = newId('role');
  await run(env, 'INSERT INTO roles (id, role_key, name_ar, description, is_system, created_at) VALUES (?,?,?,?,?,?)', [id, key, name, desc, 0, nowIso()]);
  await logActivity(env, request, auth.user, 'role.create', 'role', id, { key });
  return jsonResponse({ ok: true, id, message: 'تم إنشاء الدور' });
}

async function adminSetRolePermissions(env, request, auth, roleId, body) {
  const role = await first(env, 'SELECT * FROM roles WHERE id = ?', [roleId]);
  if (!role) fail('الدور غير موجود', 404);
  if (role.role_key === 'admin') fail('صلاحيات دور المدير ثابتة بالكامل ولا تُعدّل', 409);
  const keys = Array.isArray(body.permissions) ? body.permissions.map((k) => str(k, 60)).filter(Boolean) : [];
  await run(env, 'DELETE FROM role_permissions WHERE role_id = ?', [roleId]);
  for (const key of keys) {
    const perm = await first(env, 'SELECT id FROM permissions WHERE permission_key = ?', [key]);
    if (perm) await run(env, 'INSERT INTO role_permissions (role_id, permission_id) VALUES (?,?) ON CONFLICT DO NOTHING', [roleId, perm.id]);
  }
  await logActivity(env, request, auth.user, 'role.permissions', 'role', roleId, { count: keys.length });
  return jsonResponse({ ok: true, message: 'تم حفظ صلاحيات الدور' });
}

async function adminDeleteRole(env, request, auth, roleId) {
  const role = await first(env, 'SELECT * FROM roles WHERE id = ?', [roleId]);
  if (!role) fail('الدور غير موجود', 404);
  if (role.is_system) fail('لا يمكن حذف دور أساسي في النظام', 409);
  const used = await first(env, 'SELECT COUNT(*) AS c FROM users WHERE role_id = ?', [roleId]);
  if (used && used.c > 0) fail('الدور مستخدم من مستخدمين. انقلهم لدور آخر أولًا', 409);
  await run(env, 'DELETE FROM roles WHERE id = ?', [roleId]);
  await logActivity(env, request, auth.user, 'role.delete', 'role', roleId, {});
  return jsonResponse({ ok: true, message: 'تم حذف الدور' });
}

const SETTING_KEYS = ['academy_name', 'academy_tagline', 'logo_url', 'favicon_url', 'color_primary', 'color_primary_dark', 'color_accent', 'color_lavender', 'hero_title', 'hero_subtitle', 'hero_image_url', 'hero_cta_primary', 'hero_cta_secondary', 'contact_phone', 'contact_email', 'contact_whatsapp', 'contact_address', 'contact_hours', 'facebook_url', 'instagram_url', 'youtube_url', 'tiktok_url', 'telegram_url', 'currency', 'registration_open', 'teacher_registration_open', 'academy_percent', 'teacher_percent', 'seo_title', 'seo_description', 'seo_keywords', 'footer_text', 'maintenance_mode', 'storage_notes'];

async function adminSaveSettings(env, request, auth, body) {
  const values = body.settings && typeof body.settings === 'object' ? body.settings : body;
  let changed = 0;
  for (const key of SETTING_KEYS) {
    if (values[key] === undefined) continue;
    let val = String(values[key]);
    if (key === 'color_primary' || key === 'color_primary_dark' || key === 'color_accent' || key === 'color_lavender') {
      if (!/^#[0-9a-fA-F]{6}$/.test(val)) fail('صيغة اللون غير صحيحة: ' + key);
    }
    if (key === 'academy_percent' || key === 'teacher_percent') {
      const n = Number(val);
      if (isNaN(n) || n < 0 || n > 100) fail('النسبة يجب أن تكون بين 0 و 100');
      val = String(n);
    }
    if (key === 'registration_open' || key === 'teacher_registration_open' || key === 'maintenance_mode') val = val === '1' || val === 'true' || val === 'on' ? '1' : '0';
    if (key === 'logo_url' || key === 'hero_image_url' || key === 'favicon_url') {
      if (val && !/^https?:\/\//i.test(val) && !val.startsWith('/')) fail('الرابط يجب أن يبدأ بـ http أو https');
    }
    await setSetting(env, key, val);
    changed++;
  }
  await logActivity(env, request, auth.user, 'settings.update', 'settings', null, { changed });
  return jsonResponse({ ok: true, message: 'تم حفظ الإعدادات' });
}
async function publicBootstrap(env) {
  const s = await getSettings(env);
  const publicKeys = ['academy_name', 'academy_tagline', 'logo_url', 'favicon_url', 'color_primary', 'color_primary_dark', 'color_accent', 'color_lavender', 'hero_title', 'hero_subtitle', 'hero_image_url', 'hero_cta_primary', 'hero_cta_secondary', 'contact_phone', 'contact_email', 'contact_whatsapp', 'contact_address', 'contact_hours', 'facebook_url', 'instagram_url', 'youtube_url', 'tiktok_url', 'telegram_url', 'currency', 'seo_title', 'seo_description', 'seo_keywords', 'footer_text', 'registration_open', 'teacher_registration_open', 'storage_enabled'];
  const settings = {};
  publicKeys.forEach((k) => { settings[k] = s[k] || ''; });
  const b = await batchAll(env, [
    ['SELECT label, href, sort_order FROM nav_links WHERE is_visible = 1 ORDER BY sort_order, label', []],
    ['SELECT section_key, title, is_visible, sort_order FROM site_sections ORDER BY sort_order', []],
    ['SELECT id, name_ar, level FROM grades WHERE status = ? ORDER BY sort_order, level', ['active']],
    ['SELECT id, name_ar, slug FROM subjects WHERE status = ? ORDER BY sort_order', ['active']],
    ['SELECT id, question, answer FROM faqs WHERE is_visible = 1 ORDER BY sort_order, created_at', []],
    ['SELECT id, student_name, grade_label, body, avatar_url, rating FROM testimonials WHERE is_visible = 1 ORDER BY sort_order, created_at', []],
    ['SELECT id, name, url, description, logo_url, supported_types FROM media_providers WHERE status = ? ORDER BY sort_order', ['active']],
    ['SELECT slug, title FROM site_pages WHERE is_visible = 1', []],
    ["SELECT (SELECT COUNT(*) FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = 'student' AND u.status = 'active') AS students, (SELECT COUNT(*) FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = 'teacher' AND u.status = 'active') AS teachers, (SELECT COUNT(*) FROM courses WHERE status = 'published') AS courses, (SELECT COUNT(*) FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.status = 'published' AND c.status = 'published') AS lessons, (SELECT COUNT(*) FROM subjects WHERE status = 'active') AS subjects", []]
  ]);
  const nav = b[0], sections = b[1], grades = b[2], subjects = b[3], faqs = b[4], testimonials = b[5], providers = b[6], pages = b[7];
  const st = b[8][0] || {};
  const stats = { students: Number(st.students) || 0, teachers: Number(st.teachers) || 0, courses: Number(st.courses) || 0, lessons: Number(st.lessons) || 0, subjects: Number(st.subjects) || 0 };
  return { ok: true, settings, nav, sections, grades, subjects, faqs, testimonials, media_providers: providers, pages, stats };
}

async function publicStats(env) {
  const r = await first(env, "SELECT (SELECT COUNT(*) FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = 'student' AND u.status = 'active') AS students, (SELECT COUNT(*) FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = 'teacher' AND u.status = 'active') AS teachers, (SELECT COUNT(*) FROM courses WHERE status = 'published') AS courses, (SELECT COUNT(*) FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.status = 'published' AND c.status = 'published') AS lessons, (SELECT COUNT(*) FROM subjects WHERE status = 'active') AS subjects");
  return { students: Number(r ? r.students : 0) || 0, teachers: Number(r ? r.teachers : 0) || 0, courses: Number(r ? r.courses : 0) || 0, lessons: Number(r ? r.lessons : 0) || 0, subjects: Number(r ? r.subjects : 0) || 0 };
}

function coursePublicRow(c) {
  return {
    id: c.id, slug: c.slug, title: c.title, short_description: c.short_description || '',
    cover_url: c.cover_url || '', price_cents: c.price_cents, course_type: c.course_type,
    description: c.description || '',
    subject_name: c.subject_name || '', grade_name: c.grade_name || '',
    teacher_name: c.teacher_name || '', lessons_count: c.lessons_count || 0, created_at: c.created_at
  };
}

async function publicCourses(env, url, perPageOverride) {
  const q = str(url.searchParams.get('q'), 80);
  const subject = str(url.searchParams.get('subject'), 40);
  const grade = str(url.searchParams.get('grade'), 40);
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const perPage = Math.max(1, Math.min(50, Number(perPageOverride) || 9));
  const where = ["c.status = 'published'"];
  const params = [];
  if (q) { where.push('(c.title LIKE ? OR c.short_description LIKE ?)'); params.push('%' + q + '%', '%' + q + '%'); }
  if (subject) { where.push('c.subject_id = ?'); params.push(subject); }
  if (grade) { where.push('c.grade_id = ?'); params.push(grade); }
  const whereSql = ' WHERE ' + where.join(' AND ');
  const base = ' FROM courses c LEFT JOIN subjects s ON s.id = c.subject_id LEFT JOIN grades g ON g.id = c.grade_id LEFT JOIN users t ON t.id = c.teacher_user_id';
  const b = await batchAll(env, [
    ['SELECT COUNT(*) AS c' + base + whereSql, params],
    ['SELECT c.*, s.name_ar AS subject_name, g.name_ar AS grade_name, t.full_name AS teacher_name' + base + whereSql + ' ORDER BY c.created_at DESC LIMIT ? OFFSET ?', params.concat([perPage, (page - 1) * perPage])]
  ]);
  const total = (b[0] || [])[0];
  const rows = b[1] || [];
  return { ok: true, courses: rows.map(coursePublicRow), total: total ? total.c : 0, page, pages: Math.max(1, Math.ceil((total ? total.c : 0) / perPage)) };
}

async function publicCourse(env, slug) {
  const c = await first(env, "SELECT c.*, s.name_ar AS subject_name, g.name_ar AS grade_name, t.full_name AS teacher_name, t.id AS teacher_id FROM courses c LEFT JOIN subjects s ON s.id = c.subject_id LEFT JOIN grades g ON g.id = c.grade_id LEFT JOIN users t ON t.id = c.teacher_user_id WHERE c.slug = ? AND c.status = 'published'", [slug]);
  if (!c) return null;
  const lessons = await all(env, "SELECT id, title, description, sort_order, is_free_preview FROM lessons WHERE course_id = ? AND status = 'published' ORDER BY sort_order", [c.id]);
  return { course: coursePublicRow(c), teacher_id: c.teacher_id, lessons };
}

async function publicTeachers(env, limit) {
  const cap = Math.max(1, Math.min(200, Number(limit) || 200));
  const rows = await all(env, "SELECT u.id, u.full_name, tp.specialization, tp.subject_label, tp.bio, tp.avatar_url, tp.grades_taught FROM users u JOIN teacher_profiles tp ON tp.user_id = u.id WHERE u.status = 'active' AND tp.public_profile = 1 ORDER BY u.full_name LIMIT ?", [cap]);
  return { ok: true, teachers: rows };
}

async function publicTeacher(env, id) {
  const t = await first(env, "SELECT u.id, u.full_name, tp.specialization, tp.subject_label, tp.bio, tp.avatar_url, tp.grades_taught FROM users u JOIN teacher_profiles tp ON tp.user_id = u.id WHERE u.id = ? AND u.status = 'active' AND tp.public_profile = 1", [id]);
  if (!t) return null;
  const courses = await all(env, "SELECT c.*, s.name_ar AS subject_name, g.name_ar AS grade_name, c.teacher_user_id AS teacher_name FROM courses c LEFT JOIN subjects s ON s.id = c.subject_id LEFT JOIN grades g ON g.id = c.grade_id WHERE c.teacher_user_id = ? AND c.status = 'published' ORDER BY c.created_at DESC", [id]);
  return { teacher: t, courses: courses.map((c) => Object.assign(coursePublicRow(c), { teacher_name: t.full_name })) };
}

async function publicContact(env, request, body) {
  const name = str(body.name, 100);
  const email = str(body.email, 160);
  const phone = str(body.phone, 20);
  const subject = str(body.subject, 150);
  const message = str(body.message, 3000);
  if (name.length < 2) fail('اكتب اسمك');
  if (!message || message.length < 5) fail('اكتب رسالتك');
  if (email && !isEmail(email)) fail('البريد الإلكتروني غير صحيح');
  if (!email && !phone) fail('اكتب بريدًا أو رقم هاتف للتواصل');
  const since = new Date(Date.now() - 3600000).toISOString();
  const recent = await first(env, 'SELECT COUNT(*) AS c FROM contact_messages WHERE created_at >= ? AND (email = ? OR phone = ?)', [since, email || '-', phone || '-']);
  if (recent && recent.c >= 3) fail('تم إرسال رسائل كثيرة من نفس البيانات. جرّب لاحقًا', 429);
  await run(env, 'INSERT INTO contact_messages (id, name, email, phone, subject, message, status, created_at) VALUES (?,?,?,?,?,?,?,?)', [newId('msg'), name, email, phone, subject, message, 'new', nowIso()]);
  await logActivity(env, request, null, 'contact.message', 'contact_message', null, { email, phone });
  return jsonResponse({ ok: true, message: 'تم إرسال رسالتك، وسيتم الرد عليك في أقرب وقت.' });
}
const SIMPLE_ENTITIES = {
  faqs: {
    table: 'faqs', perm: 'content.manage', order: 'sort_order, created_at', label: 'سؤال شائع',
    fields: { question: { type: 'text', required: true, max: 300 }, answer: { type: 'text', required: true, max: 3000 }, is_visible: { type: 'bool' }, sort_order: { type: 'int' } }
  },
  testimonials: {
    table: 'testimonials', perm: 'content.manage', order: 'sort_order, created_at', label: 'رأي طالب',
    fields: { student_name: { type: 'text', required: true, max: 100 }, grade_label: { type: 'text', max: 80 }, body: { type: 'text', required: true, max: 1000 }, avatar_url: { type: 'url' }, rating: { type: 'int', min: 1, max: 5 }, is_visible: { type: 'bool' }, sort_order: { type: 'int' } }
  },
  'nav-links': {
    table: 'nav_links', perm: 'content.manage', order: 'sort_order, label', label: 'رابط قائمة',
    fields: { label: { type: 'text', required: true, max: 60 }, href: { type: 'text', required: true, max: 200 }, is_visible: { type: 'bool' }, sort_order: { type: 'int' } }
  },
  'site-pages': {
    table: 'site_pages', perm: 'content.manage', order: 'slug', label: 'صفحة',
    fields: { slug: { type: 'text', required: true, max: 60 }, title: { type: 'text', required: true, max: 150 }, body_html: { type: 'text', max: 20000 }, meta_title: { type: 'text', max: 200 }, meta_description: { type: 'text', max: 300 }, is_visible: { type: 'bool' } }
  },
  'media-providers': {
    table: 'media_providers', perm: 'media.manage', order: 'sort_order, name', label: 'موقع استضافة',
    fields: { name: { type: 'text', required: true, max: 80 }, url: { type: 'url', required: true }, description: { type: 'text', max: 300 }, logo_url: { type: 'url' }, supported_types: { type: 'text', max: 100 }, status: { type: 'enum', values: ['active', 'inactive'] }, sort_order: { type: 'int' } }
  },
  'payment-methods': {
    table: 'payment_methods', perm: 'payments.manage', order: 'sort_order, name', label: 'وسيلة دفع',
    fields: { name: { type: 'text', required: true, max: 80 }, account_ref: { type: 'text', required: true, max: 200 }, instructions: { type: 'text', max: 1000 }, icon_url: { type: 'url' }, status: { type: 'enum', values: ['active', 'inactive'] }, sort_order: { type: 'int' } }
  },
  grades: {
    table: 'grades', perm: 'settings.manage', order: 'sort_order, level', label: 'صف دراسي',
    fields: { name_ar: { type: 'text', required: true, max: 80 }, level: { type: 'int' }, status: { type: 'enum', values: ['active', 'inactive'] }, sort_order: { type: 'int' } }
  },
  subjects: {
    table: 'subjects', perm: 'settings.manage', order: 'sort_order, name_ar', label: 'مادة',
    fields: { name_ar: { type: 'text', required: true, max: 80 }, slug: { type: 'text', required: true, max: 60 }, description: { type: 'text', max: 500 }, status: { type: 'enum', values: ['active', 'inactive'] }, sort_order: { type: 'int' } }
  }
};

function coerceEntity(config, body, partial) {
  const out = {};
  for (const name of Object.keys(config.fields)) {
    const def = config.fields[name];
    if (body[name] === undefined) {
      if (partial) continue;
      if (def.required) fail('حقل مطلوب: ' + name);
      continue;
    }
    let v = body[name];
    if (def.type === 'bool') { out[name] = v === true || v === 1 || v === '1' || v === 'true' || v === 'on' ? 1 : 0; continue; }
    if (def.type === 'int') {
      const n = parseInt(v, 10);
      if (isNaN(n)) fail('قيمة رقمية غير صحيحة: ' + name);
      if (def.min !== undefined && n < def.min) fail('أقل قيمة مسموحة: ' + def.min);
      if (def.max !== undefined && n > def.max) fail('أعلى قيمة مسموحة: ' + def.max);
      out[name] = n; continue;
    }
    if (def.type === 'enum') {
      if (!def.values.includes(String(v))) fail('قيمة غير مسموحة: ' + name);
      out[name] = String(v); continue;
    }
    if (def.type === 'url') {
      const s = str(v, 500);
      if (s && !/^https?:\/\//i.test(s)) fail('الرابط يجب أن يبدأ بـ http أو https');
      if (!s && def.required) fail('حقل مطلوب: ' + name);
      out[name] = s; continue;
    }
    const s = str(v, def.max || 5000);
    if (def.required && !s) fail('حقل مطلوب: ' + name);
    out[name] = s;
  }
  return out;
}

async function entityList(env, key) {
  const config = SIMPLE_ENTITIES[key];
  if (!config) fail('قسم غير معروف', 404);
  const rows = await all(env, 'SELECT * FROM ' + config.table + ' ORDER BY ' + config.order);
  return { ok: true, items: rows, fields: config.fields, label: config.label };
}

async function entityCreate(env, request, auth, key, body) {
  const config = SIMPLE_ENTITIES[key];
  if (!config) fail('قسم غير معروف', 404);
  const data = coerceEntity(config, body, false);
  const cols = Object.keys(data);
  const id = newId('row');
  if (config.table === 'site_pages') {
    const exists = await first(env, 'SELECT id FROM site_pages WHERE slug = ?', [data.slug]);
    if (exists) fail('هذا المعرف (slug) مستخدم بالفعل', 409);
  }
  if (config.table === 'subjects') {
    const exists = await first(env, 'SELECT id FROM subjects WHERE slug = ?', [data.slug]);
    if (exists) fail('هذا المعرف (slug) مستخدم بالفعل', 409);
  }
  if (config.table === 'nav_links') { cols.push('is_system'); data.is_system = 0; }
  if (config.table === 'site_pages') { cols.push('updated_at'); data.updated_at = nowIso(); }
  if (config.table === 'media_providers' || config.table === 'payment_methods' || config.table === 'faqs' || config.table === 'testimonials' || config.table === 'grades' || config.table === 'subjects' || config.table === 'nav_links') { cols.push('created_at'); data.created_at = nowIso(); }
  const sql = 'INSERT INTO ' + config.table + ' (id, ' + cols.join(', ') + ') VALUES (' + new Array(cols.length + 1).fill('?').join(',') + ')';
  await run(env, sql, [id].concat(cols.map((c) => data[c])));
  await logActivity(env, request, auth.user, key + '.create', config.table, id, data);
  return jsonResponse({ ok: true, id, message: 'تمت الإضافة' });
}

async function entityUpdate(env, request, auth, key, id, body) {
  const config = SIMPLE_ENTITIES[key];
  if (!config) fail('قسم غير معروف', 404);
  const row = await first(env, 'SELECT * FROM ' + config.table + ' WHERE id = ?', [id]);
  if (!row) fail('العنصر غير موجود', 404);
  const data = coerceEntity(config, body, true);
  const cols = Object.keys(data);
  if (!cols.length) fail('لا يوجد تغيير');
  if (config.table === 'site_pages') { cols.push('updated_at'); data.updated_at = nowIso(); }
  const sql = 'UPDATE ' + config.table + ' SET ' + cols.map((c) => c + ' = ?').join(', ') + ' WHERE id = ?';
  await run(env, sql, cols.map((c) => data[c]).concat([id]));
  await logActivity(env, request, auth.user, key + '.update', config.table, id, data);
  return jsonResponse({ ok: true, message: 'تم التحديث' });
}

async function entityDelete(env, request, auth, key, id) {
  const config = SIMPLE_ENTITIES[key];
  if (!config) fail('قسم غير معروف', 404);
  const row = await first(env, 'SELECT * FROM ' + config.table + ' WHERE id = ?', [id]);
  if (!row) fail('العنصر غير موجود', 404);
  if (config.table === 'nav_links' && row.is_system) fail('هذا رابط أساسي. يمكنك إخفاؤه بدل حذفه', 409);
  if (config.table === 'site_pages' && row.slug === 'about') fail('صفحة من نحن أساسية. يمكنك إخفاؤها بدل حذفها', 409);
  if (config.table === 'grades' || config.table === 'subjects') {
    const usedCourses = await first(env, 'SELECT COUNT(*) AS c FROM courses WHERE ' + (config.table === 'grades' ? 'grade_id' : 'subject_id') + ' = ?', [id]);
    if (usedCourses && usedCourses.c > 0) fail('مرتبط بكورسات موجودة. اجعله غير نشط بدل الحذف', 409);
  }
  if (config.table === 'payment_methods') {
    const used = await first(env, 'SELECT COUNT(*) AS c FROM payment_requests WHERE method_id = ?', [id]);
    if (used && used.c > 0) fail('مرتبط بطلبات دفع. اجعله غير نشط بدل الحذف', 409);
  }
  await run(env, 'DELETE FROM ' + config.table + ' WHERE id = ?', [id]);
  await logActivity(env, request, auth.user, key + '.delete', config.table, id, {});
  return jsonResponse({ ok: true, message: 'تم الحذف' });
}

async function adminSections(env, request, auth, body) {
  const items = Array.isArray(body.sections) ? body.sections : [];
  for (const it of items) {
    const key = str(it.section_key, 40);
    if (!key) continue;
    await run(env, 'UPDATE site_sections SET title = COALESCE(?, title), is_visible = ?, sort_order = ?, updated_at = ? WHERE section_key = ?', [
      it.title !== undefined ? str(it.title, 100) : null, it.is_visible ? 1 : 0, parseInt(it.sort_order || 0, 10) || 0, nowIso(), key
    ]);
  }
  await logActivity(env, request, auth.user, 'content.sections', 'site_sections', null, { count: items.length });
  return jsonResponse({ ok: true, message: 'تم حفظ ترتيب وإظهار الأقسام' });
}

async function adminLogs(env, url) {
  const type = str(url.searchParams.get('type'), 20) || 'activity';
  const page = Math.max(1, parseInt(url.searchParams.get('page') || '1', 10) || 1);
  const perPage = 40;
  if (type === 'login') {
    const total = await first(env, 'SELECT COUNT(*) AS c FROM login_attempts');
    const rows = await all(env, 'SELECT * FROM login_attempts ORDER BY created_at DESC LIMIT ? OFFSET ?', [perPage, (page - 1) * perPage]);
    return { ok: true, type, rows, total: total ? total.c : 0, page, per_page: perPage };
  }
  const q = str(url.searchParams.get('q'), 80);
  const params = [];
  let whereSql = '';
  if (q) { whereSql = ' WHERE actor_name LIKE ? OR action LIKE ? OR entity_type LIKE ?'; params.push('%' + q + '%', '%' + q + '%', '%' + q + '%'); }
  const total = await first(env, 'SELECT COUNT(*) AS c FROM activity_logs' + whereSql, params);
  const rows = await all(env, 'SELECT * FROM activity_logs' + whereSql + ' ORDER BY created_at DESC LIMIT ? OFFSET ?', params.concat([perPage, (page - 1) * perPage]));
  return { ok: true, type, rows, total: total ? total.c : 0, page, per_page: perPage };
}

async function adminContactMessages(env, url) {
  const status = str(url.searchParams.get('status'), 20);
  const params = [];
  let whereSql = '';
  if (status) { whereSql = ' WHERE status = ?'; params.push(status); }
  const rows = await all(env, 'SELECT * FROM contact_messages' + whereSql + ' ORDER BY created_at DESC LIMIT 100', params);
  return { ok: true, messages: rows };
}

async function adminSetMessageStatus(env, request, auth, id, body) {
  const status = str(body.status, 20);
  if (!['new', 'read', 'archived'].includes(status)) fail('حالة غير صحيحة');
  await run(env, 'UPDATE contact_messages SET status = ? WHERE id = ?', [status, id]);
  await logActivity(env, request, auth.user, 'contact.status', 'contact_message', id, { status });
  return jsonResponse({ ok: true, message: 'تم التحديث' });
}

async function adminResetRequests(env) {
  const rows = await all(env, 'SELECT pr.*, u.full_name, u.email FROM password_reset_requests pr JOIN users u ON u.id = pr.user_id ORDER BY pr.created_at DESC LIMIT 100');
  return { ok: true, requests: rows };
}

async function adminHandleResetRequest(env, request, auth, id, body) {
  const reqRow = await first(env, 'SELECT * FROM password_reset_requests WHERE id = ?', [id]);
  if (!reqRow) fail('الطلب غير موجود', 404);
  const action = str(body.action, 20);
  if (action === 'reject') {
    await run(env, 'UPDATE password_reset_requests SET status = ?, handled_by = ?, handled_at = ? WHERE id = ?', ['rejected', auth.user.id, nowIso(), id]);
    await logActivity(env, request, auth.user, 'password.reset_reject', 'user', reqRow.user_id, {});
    return jsonResponse({ ok: true, message: 'تم رفض الطلب' });
  }
  let temp = str(body.temp_password, 100);
  if (temp) { const p = passwordProblem(temp); if (p) fail(p); } else temp = generateTempPassword();
  const hash = await hashPassword(temp);
  await run(env, 'UPDATE users SET password_hash = ?, must_change_password = 1, password_changed_at = ?, failed_login_count = 0, locked_until = NULL, updated_at = ? WHERE id = ?', [hash, nowIso(), nowIso(), reqRow.user_id]);
  await revokeSessions(env, reqRow.user_id, null);
  await run(env, 'UPDATE password_reset_requests SET status = ?, handled_by = ?, handled_at = ? WHERE id = ?', ['handled', auth.user.id, nowIso(), id]);
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), reqRow.user_id, 'تمت إعادة تعيين كلمة المرور', 'تم تعيين كلمة مرور مؤقتة لحسابك بعد مراجعة طلب الاستعادة.', 'security', '/account', 0, nowIso()
  ]);
  await logActivity(env, request, auth.user, 'password.reset_handle', 'user', reqRow.user_id, {});
  return jsonResponse({ ok: true, temp_password: temp, message: 'تم تعيين كلمة مرور مؤقتة' });
}

async function adminTeacherRequests(env, url) {
  const status = str(url.searchParams.get('status'), 20) || 'pending';
  const rows = await all(env, 'SELECT id, full_name, specialization, subject_label, phone, email, username, avatar_url, bio, grades_taught, status, review_note, reviewed_at, created_at FROM teacher_requests WHERE status = ? ORDER BY created_at DESC LIMIT 100', [status]);
  return { ok: true, requests: rows };
}

async function adminReviewTeacherRequest(env, request, auth, id, body) {
  const reqRow = await first(env, 'SELECT * FROM teacher_requests WHERE id = ?', [id]);
  if (!reqRow) fail('الطلب غير موجود', 404);
  if (reqRow.status !== 'pending') fail('تمت مراجعة هذا الطلب بالفعل', 409);
  const action = str(body.action, 20);
  if (action === 'reject') {
    await run(env, 'UPDATE teacher_requests SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?', ['rejected', str(body.note, 500), auth.user.id, nowIso(), id]);
    await logActivity(env, request, auth.user, 'teacher.reject', 'teacher_request', id, {});
    return jsonResponse({ ok: true, message: 'تم رفض الطلب' });
  }
  if (action !== 'approve') fail('إجراء غير معروف');
  const dup = await first(env, 'SELECT id FROM users WHERE lower(email) = ?', [reqRow.email]);
  if (dup) fail('يوجد مستخدم بنفس البريد بالفعل. اربط الطلب بحسابه يدويًا', 409);
  const role = await first(env, 'SELECT id FROM roles WHERE role_key = ?', ['teacher']);
  const userId = newId('usr');
  const ts = nowIso();
  await run(env, 'INSERT INTO users (id, role_id, full_name, email, username, phone, password_hash, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
    userId, role.id, reqRow.full_name, reqRow.email, reqRow.username, reqRow.phone, reqRow.password_hash, 'active', ts, ts
  ]);
  await run(env, 'INSERT INTO teacher_profiles (user_id, specialization, subject_label, bio, avatar_url, grades_taught, teacher_share_percent, approved_at, approved_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [
    userId, reqRow.specialization, reqRow.subject_label, reqRow.bio, reqRow.avatar_url, reqRow.grades_taught, 70, ts, auth.user.id, ts, ts
  ]);
  await run(env, 'UPDATE teacher_requests SET status = ?, review_note = ?, reviewed_by = ?, reviewed_at = ? WHERE id = ?', ['approved', str(body.note, 500), auth.user.id, ts, id]);
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), userId, 'تم قبول طلب الانضمام', 'تمت الموافقة على حسابك كمدرس. يمكنك الآن تسجيل الدخول إلى لوحة المدرس.', 'account', '/account', 0, ts
  ]);
  await logActivity(env, request, auth.user, 'teacher.approve', 'teacher_request', id, { user_id: userId });
  return jsonResponse({ ok: true, user_id: userId, message: 'تم قبول المدرس وإنشاء حسابه' });
}

async function adminStorageState(env) {
  const s = await getSettings(env);
  return {
    ok: true,
    storage: {
      enabled: s.storage_enabled === '1',
      provider: s.storage_provider || '',
      notes: s.storage_notes || '',
      r2_used: false
    },
    message: s.storage_enabled === '1' ? 'التخزين مفعّل: رفع الملفات من الجهاز متاح للمسؤولين' : 'التخزين مش متفعّل: رفع الملفات من الجهاز معطّل، والروابط الخارجية تعمل بشكل طبيعي'
  };
}

async function adminSetStorage(env, request, auth, body) {
  const enabled = body.enabled === true || body.enabled === 1 || body.enabled === '1' || body.enabled === 'on';
  const provider = str(body.provider, 120);
  if (enabled && !provider) fail('اكتب اسم خدمة التخزين التي ستُستخدم قبل التفعيل');
  await setSetting(env, 'storage_enabled', enabled ? '1' : '0');
  await setSetting(env, 'storage_provider', provider);
  if (body.notes !== undefined) await setSetting(env, 'storage_notes', str(body.notes, 300));
  await logActivity(env, request, auth.user, 'storage.update', 'settings', null, { enabled, provider });
  return jsonResponse({ ok: true, message: enabled ? 'تم تفعيل التخزين' : 'تم إيقاف التخزين' });
}

async function adminUsageLimits(env) {
  const limits = await all(env, 'SELECT * FROM usage_limits ORDER BY limit_key, role_key');
  const usage = await all(env, 'SELECT role_key, limit_key, COUNT(*) AS used FROM usage_logs ul JOIN users u ON u.id = ul.user_id JOIN roles r ON r.id = u.role_id WHERE ul.created_at >= ? GROUP BY role_key, limit_key', [new Date(Date.now() - 86400000).toISOString()]);
  return { ok: true, limits, usage_today: usage };
}

async function adminSaveUsageLimits(env, request, auth, body) {
  const items = Array.isArray(body.limits) ? body.limits : (Array.isArray(body.items) ? body.items : []);
  for (const it of items) {
    const id = str(it.id, 40);
    if (!id) continue;
    const value = parseInt(it.limit_value, 10);
    if (isNaN(value) || value < 0) fail('قيمة الحد غير صحيحة');
    const active = it.is_active ? 1 : 0;
    await run(env, 'UPDATE usage_limits SET limit_value = ?, is_active = ?, updated_at = ? WHERE id = ?', [value, active, nowIso(), id]);
  }
  await logActivity(env, request, auth.user, 'usage.update', 'usage_limits', null, { count: items.length });
  return jsonResponse({ ok: true, message: 'تم حفظ الحدود' });
}

async function adminUploadBlocked(env, auth) {
  const state = await adminStorageState(env);
  return jsonResponse({
    ok: false,
    error: state.storage.enabled ? 'رفع الملفات من الجهاز غير مربوط بخدمة تخزين بعد. أضف رابطًا خارجيًا بدلًا من الرفع.' : 'التخزين مش متفعّل: رفع الملفات من الجهاز غير متاح حاليًا. استخدم رابطًا خارجيًا.',
    storage: state.storage
  }, 403);
}
async function readBody(request) {
  const type = request.headers.get('content-type') || '';
  if (!type.includes('application/json')) return {};
  try {
    const text = await request.text();
    if (!text) return {};
    const data = JSON.parse(text);
    return data && typeof data === 'object' ? data : {};
  } catch (e) { return {}; }
}

function matchPath(pattern, pathname) {
  const pSeg = pattern.split('/').filter((s) => s.length);
  const uSeg = pathname.split('/').filter((s) => s.length);
  if (pSeg.length !== uSeg.length) return null;
  const params = {};
  for (let i = 0; i < pSeg.length; i++) {
    if (pSeg[i].startsWith(':')) params[pSeg[i].slice(1)] = decodeURIComponent(uSeg[i]);
    else if (pSeg[i] !== uSeg[i]) return null;
  }
  return params;
}

const API_ROUTES = [
  ['GET', '/api/public/bootstrap', null, (c) => publicBootstrap(c.env).then((d) => jsonResponse(d))],
  ['GET', '/api/public/courses', null, (c) => publicCourses(c.env, c.url).then((d) => jsonResponse(d))],
  ['GET', '/api/public/courses/:slug', null, async (c) => {
    const data = await publicCourse(c.env, c.params.slug);
    if (!data) return bad('الكورس غير موجود', 404);
    return jsonResponse(Object.assign({ ok: true }, data));
  }],
  ['GET', '/api/public/teachers', null, (c) => publicTeachers(c.env).then((d) => jsonResponse(d))],
  ['GET', '/api/public/teachers/:id', null, async (c) => {
    const data = await publicTeacher(c.env, c.params.id);
    if (!data) return bad('المدرس غير موجود', 404);
    return jsonResponse(Object.assign({ ok: true }, data));
  }],
  ['POST', '/api/public/contact', null, (c) => publicContact(c.env, c.request, c.body)],
  ['POST', '/api/auth/login', null, (c) => handleLogin(c.env, c.request, c.body)],
  ['POST', '/api/auth/logout', null, async (c) => {
    const token = parseCookies(c.request)[COOKIE_NAME];
    if (token) {
      const h = await sha256Hex(token);
      await run(c.env, 'UPDATE auth_sessions SET revoked_at = ? WHERE token_hash = ? AND revoked_at IS NULL', [nowIso(), h]);
    }
    const secure = c.url.protocol === 'https:';
    return jsonResponse({ ok: true, redirect: '/' }, 200, { 'set-cookie': sessionCookie('', 0, secure) });
  }],
  ['GET', '/api/auth/me', null, async (c) => {
    if (!c.auth) return jsonResponse({ ok: true, user: null, permissions: [] });
    return jsonResponse({ ok: true, user: c.auth.user, permissions: [...c.auth.permissions] });
  }],
  ['POST', '/api/auth/register', null, (c) => handleRegisterStudent(c.env, c.request, c.body)],
  ['POST', '/api/auth/teacher-request', null, (c) => handleTeacherRequest(c.env, c.request, c.body)],
  ['POST', '/api/auth/reset-request', null, (c) => handleResetRequest(c.env, c.request, c.body)],
  ['POST', '/api/auth/change-password', null, (c) => handleChangePassword(c.env, c.request, c.auth, c.body)],
  ['POST', '/api/setup', null, (c) => handleSetup(c.env, c.request, c.body)],
  ['POST', '/api/upload', 'any', (c) => adminUploadBlocked(c.env, c.auth)],
  ['GET', '/api/me/overview', 'any', async (c) => {
    const uid = c.auth.user.id;
    const b = await batchAll(c.env, [
      ['SELECT id, title, body, notif_type, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [uid]],
      ['SELECT id, ip, created_at, last_seen_at, expires_at FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 10', [uid]],
      ['SELECT sp.*, g.name_ar AS grade_name FROM student_profiles sp LEFT JOIN grades g ON g.id = sp.grade_id WHERE sp.user_id = ?', [uid]],
      ['SELECT * FROM teacher_profiles WHERE user_id = ?', [uid]],
      ['SELECT e.id, e.status, e.requested_at, c.title, c.slug FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_user_id = ? ORDER BY e.requested_at DESC LIMIT 20', [uid]]
    ]);
    const notifications = b[0], sessions = b[1];
    const student = (b[2] || [])[0] || null;
    const teacher = (b[3] || [])[0] || null;
    const enrollments = b[4] || [];
    return jsonResponse({ ok: true, notifications, sessions, student_profile: student, teacher_profile: teacher, enrollments });
  }],
  ['GET', '/api/admin/stats', 'dashboard.view', (c) => adminStats(c.env).then((d) => jsonResponse(d))],
  ['GET', '/api/admin/users', 'users.view', (c) => adminListUsers(c.env, c.url).then((d) => jsonResponse(d))],
  ['POST', '/api/admin/users', 'users.manage', (c) => adminCreateUser(c.env, c.request, c.auth, c.body)],
  ['GET', '/api/admin/users/:id', 'users.view', (c) => adminGetUser(c.env, c.params.id).then((d) => jsonResponse(d))],
  ['PATCH', '/api/admin/users/:id', 'users.manage', (c) => adminUpdateUser(c.env, c.request, c.auth, c.params.id, c.body)],
  ['DELETE', '/api/admin/users/:id', 'users.manage', (c) => adminDeleteUser(c.env, c.request, c.auth, c.params.id)],
  ['POST', '/api/admin/users/:id/reset-password', 'users.manage', (c) => adminResetPassword(c.env, c.request, c.auth, c.params.id, c.body)],
  ['POST', '/api/admin/users/:id/permissions', 'roles.manage', (c) => adminSetUserPermissions(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/roles', 'roles.view', (c) => adminRoles(c.env).then((d) => jsonResponse(d))],
  ['POST', '/api/admin/roles', 'roles.manage', (c) => adminSaveRole(c.env, c.request, c.auth, null, c.body)],
  ['PATCH', '/api/admin/roles/:id', 'roles.manage', (c) => adminSaveRole(c.env, c.request, c.auth, c.params.id, c.body)],
  ['DELETE', '/api/admin/roles/:id', 'roles.manage', (c) => adminDeleteRole(c.env, c.request, c.auth, c.params.id)],
  ['POST', '/api/admin/roles/:id/permissions', 'roles.manage', (c) => adminSetRolePermissions(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/settings', 'settings.view', async (c) => jsonResponse({ ok: true, settings: await getSettings(c.env), keys: SETTING_KEYS })],
  ['PATCH', '/api/admin/settings', 'settings.manage', (c) => adminSaveSettings(c.env, c.request, c.auth, c.body)],
  ['GET', '/api/admin/content', 'content.view', async (c) => {
    const sections = await all(c.env, 'SELECT * FROM site_sections ORDER BY sort_order');
    const faqs = await all(c.env, 'SELECT * FROM faqs ORDER BY sort_order, created_at');
    const testimonials = await all(c.env, 'SELECT * FROM testimonials ORDER BY sort_order, created_at');
    const nav = await all(c.env, 'SELECT * FROM nav_links ORDER BY sort_order, label');
    const pages = await all(c.env, 'SELECT * FROM site_pages ORDER BY slug');
    return jsonResponse({ ok: true, sections, faqs, testimonials, nav, pages });
  }],
  ['PATCH', '/api/admin/content/sections', 'content.manage', (c) => adminSections(c.env, c.request, c.auth, c.body)],
  ['GET', '/api/admin/entities/:key', 'any', async (c) => {
    const config = SIMPLE_ENTITIES[c.params.key];
    if (!config) return bad('قسم غير معروف', 404);
    requirePerm(c.auth, config.perm);
    return jsonResponse(await entityList(c.env, c.params.key));
  }],
  ['POST', '/api/admin/entities/:key', 'any', async (c) => {
    const config = SIMPLE_ENTITIES[c.params.key];
    if (!config) return bad('قسم غير معروف', 404);
    requirePerm(c.auth, config.perm);
    return entityCreate(c.env, c.request, c.auth, c.params.key, c.body);
  }],
  ['PATCH', '/api/admin/entities/:key/:id', 'any', async (c) => {
    const config = SIMPLE_ENTITIES[c.params.key];
    if (!config) return bad('قسم غير معروف', 404);
    requirePerm(c.auth, config.perm);
    return entityUpdate(c.env, c.request, c.auth, c.params.key, c.params.id, c.body);
  }],
  ['DELETE', '/api/admin/entities/:key/:id', 'any', async (c) => {
    const config = SIMPLE_ENTITIES[c.params.key];
    if (!config) return bad('قسم غير معروف', 404);
    requirePerm(c.auth, config.perm);
    return entityDelete(c.env, c.request, c.auth, c.params.key, c.params.id);
  }],
  ['GET', '/api/admin/logs', 'logs.view', (c) => adminLogs(c.env, c.url).then((d) => jsonResponse(d))],
  ['GET', '/api/admin/messages', 'content.view', (c) => adminContactMessages(c.env, c.url).then((d) => jsonResponse(d))],
  ['PATCH', '/api/admin/messages/:id', 'content.manage', (c) => adminSetMessageStatus(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/reset-requests', 'users.view', (c) => adminResetRequests(c.env).then((d) => jsonResponse(d))],
  ['POST', '/api/admin/reset-requests/:id', 'users.manage', (c) => adminHandleResetRequest(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/teacher-requests', 'teachers.view', (c) => adminTeacherRequests(c.env, c.url).then((d) => jsonResponse(d))],
  ['POST', '/api/admin/teacher-requests/:id', 'teachers.manage', (c) => adminReviewTeacherRequest(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/storage', 'settings.view', (c) => adminStorageState(c.env).then((d) => jsonResponse(d))],
  ['POST', '/api/admin/storage', 'storage.manage', (c) => adminSetStorage(c.env, c.request, c.auth, c.body)],
  ['GET', '/api/admin/usage', 'usage.manage', (c) => adminUsageLimits(c.env).then((d) => jsonResponse(d))],
  ['POST', '/api/admin/usage', 'usage.manage', (c) => adminSaveUsageLimits(c.env, c.request, c.auth, c.body)]
];

async function routeApi(request, env, url, auth) {
  const method = request.method.toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    if (request.headers.get('x-acad') !== '1') {
      return bad('طلب غير موثوق: يجب إرسال الترويسة الصحيحة', 403);
    }
  }
  if (url.pathname.startsWith('/api/admin')) {
    if (!auth) return bad('يجب تسجيل الدخول أولاً', 401);
    requirePerm(auth, 'admin.access');
  }
  for (const route of PHASE5_ROUTES) {
    if (route[0] !== method) continue;
    const params5 = matchPath(route[1], url.pathname);
    if (!params5) continue;
    await checkRoleRoute(auth, route[2]);
    const ctx5 = { request, env, url, params: params5, auth, body: {} };
    if (method !== 'GET' && method !== 'HEAD') ctx5.body = await readBody(request);
    return await route[3](ctx5);
  }
  for (const route of PHASE4_ROUTES) {
    if (route[0] !== method) continue;
    const params4 = matchPath(route[1], url.pathname);
    if (!params4) continue;
    await checkRoleRoute(auth, route[2]);
    const ctx4 = { request, env, url, params: params4, auth, body: {} };
    if (method !== 'GET' && method !== 'HEAD') ctx4.body = await readBody(request);
    return await route[3](ctx4);
  }
  for (const route of PHASE3_ROUTES) {
    if (route[0] !== method) continue;
    const params = matchPath(route[1], url.pathname);
    if (!params) continue;
    await checkRoleRoute(auth, route[2]);
    const ctx3 = { request, env, url, params, auth, body: {} };
    if (method !== 'GET' && method !== 'HEAD') ctx3.body = await readBody(request);
    return await route[3](ctx3);
  }
  for (const route of PHASE2_ROUTES) {
    if (route[0] !== method) continue;
    const params = matchPath(route[1], url.pathname);
    if (!params) continue;
    await checkRoleRoute(auth, route[2]);
    const ctx2 = { request, env, url, params, auth, body: {} };
    if (method !== 'GET' && method !== 'HEAD') ctx2.body = await readBody(request);
    return await route[3](ctx2);
  }
  for (const route of API_ROUTES) {
    if (route[0] !== method) continue;
    const params = matchPath(route[1], url.pathname);
    if (!params) continue;
    const perm = route[2];
    if (perm === 'any' && !auth) return bad('يجب تسجيل الدخول أولاً', 401);
    if (perm && perm !== 'any') requirePerm(auth, perm);
    const ctx = { request, env, url, params, auth, body: {} };
    if (method !== 'GET' && method !== 'HEAD') ctx.body = await readBody(request);
    return await route[3](ctx);
  }
  return bad('المسار غير موجود', 404);
}

async function handleApi(request, env, url, auth) {
  const method = request.method.toUpperCase();
  const res = await cachedApiResponse(env, url, auth, () => routeApi(request, env, url, auth), method);
  if (method !== 'GET' && method !== 'HEAD' && res && res.status >= 200 && res.status < 300) {
    await bumpCache(env);
  }
  return res;
}
const BASE_CSS = `
:root{
--p:#4C1D95;--pd:#2E1065;--ac:#A78BFA;--lav:#EDE9FE;--ink:#1F1937;--mut:#6B6485;
--bg:#F7F5FF;--card:#FFFFFF;--line:#E7E2F5;--ok:#0F9D58;--err:#DC2626;--warn:#D97706;
--r:18px;--sh:0 10px 30px rgba(76,29,149,.10);--sh2:0 18px 45px rgba(76,29,149,.16);
}
*{box-sizing:border-box}
html,body{margin:0;padding:0}
body{font-family:"Segoe UI",Tahoma,"Noto Kufi Arabic",Arial,sans-serif;background:var(--bg);color:var(--ink);line-height:1.7;-webkit-font-smoothing:antialiased}
a{color:var(--p);text-decoration:none}
img{max-width:100%;display:block}
h1,h2,h3,h4{margin:0 0 .5rem;line-height:1.35;font-weight:800}
p{margin:0 0 .8rem}
.wrap{width:100%;max-width:1180px;margin:0 auto;padding:0 18px}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:.45rem;border:0;cursor:pointer;font-family:inherit;font-weight:700;font-size:.95rem;padding:.7rem 1.25rem;border-radius:999px;background:linear-gradient(135deg,var(--p),#6D28D9);color:#fff;box-shadow:0 8px 20px rgba(76,29,149,.28);transition:.18s transform,.18s box-shadow}
.btn:hover{transform:translateY(-1px);box-shadow:0 12px 26px rgba(76,29,149,.34)}
.btn:disabled{opacity:.55;cursor:not-allowed;transform:none;box-shadow:none}
.btn.ghost{background:#fff;color:var(--p);border:1.5px solid var(--line);box-shadow:none}
.btn.soft{background:var(--lav);color:var(--pd);box-shadow:none}
.btn.sm{padding:.42rem .8rem;font-size:.83rem}
.btn.danger{background:linear-gradient(135deg,#B91C1C,#DC2626)}
.btn.wide{width:100%}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--r);box-shadow:var(--sh);padding:1.25rem}
.grid{display:grid;gap:1rem}
.muted{color:var(--mut);font-size:.9rem}
.pill{display:inline-flex;align-items:center;gap:.3rem;padding:.2rem .6rem;border-radius:999px;font-size:.76rem;font-weight:700;background:var(--lav);color:var(--pd)}
.pill.ok{background:#DCFCE7;color:#166534}.pill.err{background:#FEE2E2;color:#991B1B}.pill.warn{background:#FEF3C7;color:#92400E}.pill.mut{background:#F1F0F7;color:#4B5563}
header.site{position:sticky;top:0;z-index:40;background:rgba(255,255,255,.92);backdrop-filter:blur(12px);border-bottom:1px solid var(--line)}
.nav{display:flex;align-items:center;gap:1rem;height:68px}
.brand{display:flex;align-items:center;gap:.6rem;font-weight:800;font-size:1.05rem;color:var(--pd)}
.brand .logo{width:40px;height:40px;border-radius:12px;background:linear-gradient(135deg,var(--p),var(--ac));display:flex;align-items:center;justify-content:center;color:#fff;font-weight:800;font-size:1.05rem;box-shadow:0 6px 16px rgba(76,29,149,.3)}
.navlinks{display:flex;gap:.25rem;margin-inline-start:auto;align-items:center}
.navlinks a{padding:.45rem .7rem;border-radius:10px;color:var(--ink);font-weight:600;font-size:.92rem}
.navlinks a:hover{background:var(--lav);color:var(--pd)}
.burger{display:none;margin-inline-start:auto;background:var(--lav);border:0;border-radius:10px;padding:.5rem .7rem;font-size:1.1rem;cursor:pointer;color:var(--pd)}
.hero{position:relative;overflow:hidden;padding:3.4rem 0 3rem;background:radial-gradient(1000px 400px at 85% -10%,rgba(167,139,250,.35),transparent 60%),linear-gradient(160deg,#fff 0%,#F5F1FF 60%,#EDE9FE 100%)}
.hero h1{font-size:clamp(1.7rem,4vw,2.7rem);max-width:22ch}
.hero p{font-size:1.03rem;color:var(--mut);max-width:52ch}
.hero-actions{display:flex;gap:.7rem;flex-wrap:wrap;margin-top:1.2rem}
.hero-grid{display:grid;grid-template-columns:1.15fr .85fr;gap:2rem;align-items:center}
.hero-art{aspect-ratio:1/1;border-radius:28px;background:linear-gradient(135deg,var(--p),#7C3AED 55%,var(--ac));box-shadow:var(--sh2);position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;color:#fff;font-size:3rem}
.hero-banner{position:relative;border-radius:28px;overflow:hidden;box-shadow:var(--sh2);line-height:0;margin:0 auto;max-width:1180px}
.hero-banner img{width:100%;display:block}
.hero-banner-cta{position:absolute;left:21.4%;top:43.6%;width:23.2%;height:7.8%;display:flex;align-items:center;justify-content:center;font-size:clamp(.55rem,1.02vw,.95rem);border-radius:999px;box-shadow:0 10px 24px rgba(0,0,0,.18);white-space:nowrap}
.hero-banner-mobile{display:none;gap:.6rem;margin-top:1rem;flex-wrap:wrap;justify-content:center}
@media(max-width:760px){.hero-banner-cta{display:none}.hero-banner-mobile{display:flex}}
.hero-art:after{content:"";position:absolute;inset:18% 12% auto auto;width:46%;height:46%;border-radius:22px;background:rgba(255,255,255,.16);transform:rotate(12deg)}
section.sec{padding:2.6rem 0}
.sec-head{display:flex;align-items:flex-end;justify-content:space-between;gap:1rem;margin-bottom:1.3rem;flex-wrap:wrap}
.sec-head h2{font-size:1.5rem;margin:0}
.cards{grid-template-columns:repeat(auto-fill,minmax(255px,1fr))}
.course-card{background:#fff;border:1px solid var(--line);border-radius:var(--r);overflow:hidden;box-shadow:var(--sh);display:flex;flex-direction:column;transition:.18s transform,.18s box-shadow}
.course-card:hover{transform:translateY(-3px);box-shadow:var(--sh2)}
.course-cover{aspect-ratio:16/9;background:linear-gradient(135deg,var(--p),var(--ac));display:flex;align-items:center;justify-content:center;color:#fff;font-size:2rem;background-size:cover;background-position:center}
.course-body{padding:1rem;display:flex;flex-direction:column;gap:.5rem;flex:1}
.course-body h3{font-size:1.02rem;margin:0}
.meta-row{display:flex;gap:.4rem;flex-wrap:wrap}
.price{font-weight:800;color:var(--pd);margin-top:auto}
.feature{display:flex;gap:.8rem;align-items:flex-start}
.feature .ic{width:44px;height:44px;border-radius:14px;background:var(--lav);color:var(--p);display:flex;align-items:center;justify-content:center;flex:0 0 auto}
.feature .ic svg,.empty .ic svg{width:22px;height:22px}
.side a svg{width:17px;height:17px;flex:0 0 auto}
.avatar svg{width:22px;height:22px}
.stats-strip{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:1rem}
.stat{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:1.1rem;text-align:center;box-shadow:var(--sh)}
.stat b{display:block;font-size:1.7rem;color:var(--pd)}
.stat span{font-size:.85rem;color:var(--mut)}
.quote{background:#fff;border:1px solid var(--line);border-radius:var(--r);padding:1.2rem;box-shadow:var(--sh)}
.quote .who{display:flex;align-items:center;gap:.6rem;margin-top:.8rem;font-weight:700;font-size:.9rem}
.avatar{width:40px;height:40px;border-radius:50%;background:var(--lav);display:flex;align-items:center;justify-content:center;color:var(--pd);font-weight:800;background-size:cover;background-position:center}
details.faq{background:#fff;border:1px solid var(--line);border-radius:14px;padding:.9rem 1.1rem;margin-bottom:.6rem}
details.faq summary{cursor:pointer;font-weight:700;list-style:none}
details.faq summary::-webkit-details-marker{display:none}
details.faq[open] summary{color:var(--p);margin-bottom:.4rem}
footer.site{background:var(--pd);color:#DDD6FE;margin-top:3rem;padding:2.4rem 0 1.4rem}
footer.site a{color:#EDE9FE}
.foot-grid{display:grid;grid-template-columns:1.4fr 1fr 1fr;gap:1.6rem}
footer.site h4{color:#fff;font-size:.95rem;margin-bottom:.7rem}
footer.site .muted{color:#B9AEE6}
.foot-bottom{border-top:1px solid rgba(255,255,255,.14);margin-top:1.6rem;padding-top:1rem;font-size:.82rem;display:flex;justify-content:space-between;gap:1rem;flex-wrap:wrap}
.form-grid{display:grid;grid-template-columns:1fr 1fr;gap:.9rem}
.field{display:flex;flex-direction:column;gap:.3rem}
.field.full{grid-column:1/-1}
label{font-size:.86rem;font-weight:700;color:#3B3260}
input,select,textarea{font-family:inherit;font-size:.94rem;padding:.62rem .8rem;border:1.5px solid var(--line);border-radius:12px;background:#fff;color:var(--ink);width:100%}
input:focus,select:focus,textarea:focus{outline:none;border-color:var(--ac);box-shadow:0 0 0 3px rgba(167,139,250,.22)}
textarea{min-height:110px;resize:vertical}
.hint{font-size:.78rem;color:var(--mut)}
.alert{padding:.75rem 1rem;border-radius:12px;font-size:.9rem;font-weight:600;margin-bottom:.8rem}
.alert.err{background:#FEE2E2;color:#991B1B}
.alert.ok{background:#DCFCE7;color:#166534}
.alert.info{background:var(--lav);color:var(--pd)}
.auth-shell{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem 1rem;background:radial-gradient(900px 380px at 80% -10%,rgba(167,139,250,.3),transparent 60%),var(--bg)}
.auth-card{width:100%;max-width:520px;background:#fff;border:1px solid var(--line);border-radius:24px;box-shadow:var(--sh2);padding:1.8rem}
.auth-card h1{font-size:1.35rem;text-align:center;margin-bottom:.3rem}
.auth-card .sub{text-align:center;color:var(--mut);font-size:.9rem;margin-bottom:1.2rem}
.auth-links{display:flex;justify-content:space-between;font-size:.86rem;margin-top:.9rem;flex-wrap:wrap;gap:.5rem}
.empty{text-align:center;padding:2.4rem 1rem;color:var(--mut)}
.empty .ic{font-size:2.2rem;margin-bottom:.5rem}
.breadcrumb{font-size:.85rem;color:var(--mut);margin:1rem 0}
.course-hero{display:grid;grid-template-columns:1.3fr .7fr;gap:1.6rem;align-items:start}
.lesson-item{display:flex;gap:.7rem;align-items:center;padding:.7rem 0;border-bottom:1px dashed var(--line)}
.lesson-item:last-child{border-bottom:0}
.lesson-num{width:30px;height:30px;border-radius:9px;background:var(--lav);color:var(--pd);display:flex;align-items:center;justify-content:center;font-weight:800;font-size:.82rem;flex:0 0 auto}
.toast{position:fixed;inset-inline:0;bottom:22px;display:flex;justify-content:center;z-index:99;pointer-events:none}
.toast[hidden]{display:none}
.toast div{background:var(--pd);color:#fff;padding:.7rem 1.2rem;border-radius:999px;font-size:.9rem;font-weight:600;box-shadow:var(--sh2);max-width:92vw}
.admin-body{background:#F4F2FB;margin:0}
.admin-shell{display:grid;grid-template-columns:260px 1fr;min-height:100vh}
.side{background:linear-gradient(180deg,var(--pd),#3B1E7A);color:#DDD6FE;padding:1rem .7rem;position:sticky;top:0;height:100vh;overflow-y:auto}
.side .brand{color:#fff;padding:.4rem .5rem 1rem}
.side nav a{display:flex;align-items:center;gap:.55rem;padding:.55rem .7rem;border-radius:11px;color:#D8CFFB;font-size:.88rem;font-weight:600;margin-bottom:.12rem}
.side nav a:hover{background:rgba(255,255,255,.08);color:#fff}
.side nav a.active{background:rgba(255,255,255,.16);color:#fff}
.side .group{font-size:.72rem;text-transform:uppercase;letter-spacing:.06em;color:#A99BDB;padding:.9rem .7rem .3rem}
.main{padding:1.2rem 1.4rem 3rem;min-width:0}
.topbar{display:flex;align-items:center;gap:1rem;margin-bottom:1.2rem;flex-wrap:wrap}
.topbar h1{font-size:1.25rem;margin:0}
.topbar .spacer{margin-inline-start:auto}
.kpis{display:grid;grid-template-columns:repeat(auto-fill,minmax(165px,1fr));gap:.8rem}
.kpi{background:#fff;border:1px solid var(--line);border-radius:16px;padding:.9rem 1rem;box-shadow:0 6px 18px rgba(76,29,149,.06)}
.kpi span{font-size:.78rem;color:var(--mut);display:block}
.kpi b{font-size:1.35rem;color:var(--pd)}
.panel{background:#fff;border:1px solid var(--line);border-radius:16px;padding:1rem 1.1rem;box-shadow:0 6px 18px rgba(76,29,149,.06);margin-bottom:1rem}
.panel h3{font-size:1rem;margin:0 0 .8rem}
table{width:100%;border-collapse:collapse;font-size:.86rem}
th,td{text-align:start;padding:.6rem .5rem;border-bottom:1px solid var(--line);vertical-align:middle}
th{font-size:.78rem;color:var(--mut);font-weight:700;background:#FBFAFF}
tr:hover td{background:#FCFBFF}
.table-wrap{overflow-x:auto;border-radius:12px;border:1px solid var(--line)}
.toolbar{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin-bottom:.8rem}
.toolbar input,.toolbar select{width:auto;min-width:130px}
.pager{display:flex;gap:.4rem;justify-content:center;margin-top:.9rem;align-items:center;font-size:.85rem}
.modal-bg{position:fixed;inset:0;background:rgba(30,20,60,.45);display:flex;align-items:center;justify-content:center;padding:1rem;z-index:80}
.modal{background:#fff;border-radius:20px;max-width:640px;width:100%;max-height:88vh;overflow-y:auto;padding:1.3rem;box-shadow:var(--sh2)}
.modal h3{margin-top:0}
.modal-actions{display:flex;gap:.5rem;justify-content:flex-end;margin-top:1rem;flex-wrap:wrap}
.chips{display:flex;gap:.35rem;flex-wrap:wrap}
.chip{padding:.25rem .6rem;border-radius:999px;background:var(--lav);color:var(--pd);font-size:.76rem;font-weight:700}
.perm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:.4rem}
.perm-grid label{display:flex;gap:.45rem;align-items:center;font-weight:600;font-size:.84rem;padding:.3rem .4rem;border-radius:8px}
.perm-grid label:hover{background:#FAF8FF}
.perm-grid input{width:auto}
.bar{height:8px;border-radius:99px;background:#EDEAF8;overflow:hidden}
.bar i{display:block;height:100%;background:linear-gradient(90deg,var(--p),var(--ac))}
.spark{display:flex;align-items:flex-end;gap:4px;height:90px}
.spark div{flex:1;background:linear-gradient(180deg,var(--ac),var(--p));border-radius:5px 5px 0 0;min-height:3px}
.loading{padding:2rem;text-align:center;color:var(--mut)}
.login-wrap{min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(900px 400px at 80% -10%,rgba(167,139,250,.35),transparent 60%),linear-gradient(160deg,#F7F5FF,#EDE9FE);padding:1.5rem}
@media(max-width:900px){
.feature .ic{width:38px;height:38px;border-radius:11px}
.feature h3{font-size:.95rem}
.hero-art{max-width:320px;margin:0 auto}
.hero-grid,.course-hero,.foot-grid{grid-template-columns:1fr}
.admin-shell{grid-template-columns:1fr}
.side{position:fixed;inset-inline-start:0;top:0;width:260px;z-index:60;transform:translateX(105%);transition:.22s transform}
.side.open{transform:translateX(0)}
.navlinks{display:none;position:absolute;top:68px;inset-inline:0;background:#fff;flex-direction:column;align-items:stretch;padding:.6rem;border-bottom:1px solid var(--line);box-shadow:var(--sh)}
.navlinks.open{display:flex}
.burger{display:block}
.form-grid{grid-template-columns:1fr}
.main{padding:1rem}
}
@media(max-width:600px){
.topbar{gap:.4rem;align-items:center}
.topbar .burger{order:1}
.topbar h1{order:2;flex:1 1 auto;min-width:0;font-size:1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.topbar .spacer{display:none}
.topbar>a.btn{display:none}
.topbar .pill{order:3;font-size:.72rem;padding:.15rem .5rem;max-width:38vw;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.topbar #logoutBtn{order:4}
.kpis{grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:.6rem}
.kpi b{font-size:1.15rem}
.main{padding:.9rem .8rem 2.4rem}
.table-wrap table{font-size:.78rem;min-width:0}
.table-wrap th,.table-wrap td{padding:.45rem .3rem;white-space:normal}
.hide-sm{display:none}
.nowrap{white-space:nowrap}
.table-wrap .btn.sm{padding:.32rem .5rem;font-size:.7rem;box-shadow:none}
.modal{padding:1rem;border-radius:16px}
.modal .form-grid{grid-template-columns:1fr}
}
@media(max-width:520px){.auth-card{padding:1.2rem}.sec-head h2{font-size:1.25rem}}
`;
const HERO_VARIANT = 'A';

const SVG_PATHS = {
  book: '<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5V5.5z"/><path d="M20 18v3H6.5"/>',
  users: '<circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0111 0"/><path d="M16 5.2a3 3 0 010 5.6"/><path d="M17.5 20a5.6 5.6 0 00-2-4.3"/>',
  shield: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
  inbox: '<path d="M3 12h5l2 3h4l2-3h5"/><path d="M4 12l2-7h12l2 7v7H4v-7z"/>',
  key: '<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3M20 12v2"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 11l5-3v8l-5-3z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  database: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
  clock: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  list: '<path d="M8 7h12M8 12h12M8 17h12"/><circle cx="4" cy="7" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="17" r="1"/>',
  wallet: '<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="17" cy="14" r="1.4"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="10" width="3" height="7"/>',
  robot: '<rect x="4" y="8" width="16" height="11" rx="3"/><circle cx="9" cy="13" r="1.3"/><circle cx="15" cy="13" r="1.3"/><path d="M12 8V5M9 19h6"/>',
  report: '<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/>',
  check: '<path d="M5 12l4 4L19 6"/>',
  cap: '<path d="M3 9l9-4 9 4-9 4-9-4z"/><path d="M7 11v4c0 1.7 2.2 3 5 3s5-1.3 5-3v-4"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
  lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 018 0v3"/>',
  star: '<path d="M12 4l2.4 5 5.6.7-4 3.9 1 5.4-5-2.7-5 2.7 1-5.4-4-3.9 5.6-.7z"/>',
  grad: '<path d="M12 4L2 9l10 5 10-5-10-5z"/><path d="M6 11v4c0 1.7 2.7 3 6 3s6-1.3 6-3v-4"/>'
};
function ico(name, cls) {
  const path = SVG_PATHS[name] || SVG_PATHS.book;
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"' + (cls ? ' class="' + cls + '"' : '') + '>' + path + '</svg>';
}

function brandVars(s) {
  return '--p:' + (s.color_primary || '#4C1D95') + ';--pd:' + (s.color_primary_dark || '#2E1065') + ';--ac:' + (s.color_accent || '#A78BFA') + ';--lav:' + (s.color_lavender || '#EDE9FE') + ';';
}

function siteShell(env, s, nav, opts) {
  const name = s.academy_name || 'أكاديمية جلورا';
  const title = opts.title ? opts.title + ' | ' + name : (s.seo_title || name);
  const desc = opts.description || s.seo_description || '';
  const canonical = opts.canonical || '';
  const logo = s.logo_url ? `<img src="${esc(s.logo_url)}" alt="${esc(name)}" style="width:40px;height:40px;border-radius:12px;object-fit:cover">` : `<div class="logo">${esc(name.slice(0, 1))}</div>`;
  const navHtml = nav.map((n) => `<a href="${esc(n.href)}"${opts.active === n.href ? ' style="background:var(--lav);color:var(--pd)"' : ''}>${esc(n.label)}</a>`).join('');
  const authLinks = opts.user
    ? `<a class="btn sm soft" href="${opts.user.role_key === 'admin' ? '/admin' : '/account'}">حسابي</a>`
    : `<a href="/login" style="font-weight:700">تسجيل الدخول</a><a class="btn sm" href="/register">إنشاء حساب</a>`;
  const socials = [['facebook_url', 'فيسبوك'], ['instagram_url', 'إنستجرام'], ['youtube_url', 'يوتيوب'], ['tiktok_url', 'تيك توك'], ['telegram_url', 'تيليجرام']]
    .filter(([k]) => s[k]).map(([k, label]) => `<a href="${esc(s[k])}" target="_blank" rel="noopener">${label}</a>`).join(' · ');
  const contactBits = [
    s.contact_phone ? `<div>هاتف: <a href="tel:${esc(s.contact_phone)}">${esc(s.contact_phone)}</a></div>` : '',
    s.contact_email ? `<div>بريد: <a href="mailto:${esc(s.contact_email)}">${esc(s.contact_email)}</a></div>` : '',
    s.contact_whatsapp ? `<div>واتساب: ${esc(s.contact_whatsapp)}</div>` : '',
    s.contact_address ? `<div>${esc(s.contact_address)}</div>` : ''
  ].filter(Boolean).join('');
  const structured = opts.jsonLd ? `<script type="application/ld+json">${JSON.stringify(opts.jsonLd)}</script>` : '';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${s.seo_keywords ? `<meta name="keywords" content="${esc(s.seo_keywords)}">` : ''}
${canonical ? `<link rel="canonical" href="${esc(canonical)}">` : ''}
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
${s.logo_url ? `<meta property="og:image" content="${esc(s.logo_url)}">` : ''}
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
${s.favicon_url ? `<link rel="icon" href="${esc(s.favicon_url)}">` : ''}
${opts.noindex ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow">'}
<link rel="stylesheet" href="/assets/app.css">
<style>:root{${brandVars(s)}}</style>
${structured}
</head>
<body>
<header class="site"><div class="wrap"><div class="nav">
<a class="brand" href="/">${logo}<span>${esc(name)}</span></a>
<button class="burger" onclick="document.getElementById('navlinks').classList.toggle('open')" aria-label="القائمة">☰</button>
<div class="navlinks" id="navlinks">${navHtml}${authLinks}</div>
</div></div></header>
${opts.body}
<footer class="site"><div class="wrap">
<div class="foot-grid">
<div>
<h4>${esc(name)}</h4>
<p class="muted">${esc(s.academy_tagline || '')}</p>
<p class="muted">${socials}</p>
</div>
<div><h4>روابط</h4>${nav.map((n) => `<div><a href="${esc(n.href)}">${esc(n.label)}</a></div>`).join('')}</div>
<div><h4>تواصل</h4>${contactBits || '<p class="muted">لم تُضف بيانات تواصل بعد.</p>'}</div>
</div>
<div class="foot-bottom"><span>${esc(s.footer_text || name)}</span><span>© ${new Date().getFullYear()}</span></div>
</div></footer>
<div class="toast" id="toast" hidden><div></div></div>
<script src="/assets/app.js" defer></script>
</body></html>`;
}

function renderHome(env, s, nav, sections, data) {
  const sec = {};
  sections.forEach((x) => { sec[x.section_key] = x; });
  const visible = (k) => sec[k] && sec[k].is_visible;
  const stats = data.stats;
  const parts = [];
  if (visible('hero')) {
    const heroSrc = s.hero_image_url || '/assets/hero.webp';
    if (HERO_VARIANT === 'B') {
      parts.push(`<div class="hero"><div class="wrap"><div class="hero-banner">
<img src="${esc(heroSrc)}" alt="${esc(s.academy_name || 'أكاديمية جلورا')}">
<a class="btn hero-banner-cta" href="/courses">${esc(s.hero_cta_primary || 'ابدأ التعلم الآن')}</a>
</div>
<div class="hero-banner-mobile"><a class="btn" href="/courses">${esc(s.hero_cta_primary || 'ابدأ التعلم الآن')}</a> <a class="btn ghost" href="/register">${esc(s.hero_cta_secondary || 'إنشاء حساب')}</a></div>
</div></div>`);
    } else {
    parts.push(`<div class="hero"><div class="wrap"><div class="hero-grid">
<div>
<h1>${esc(s.hero_title || 'أكاديمية تعليمية متكاملة')}</h1>
<p>${esc(s.hero_subtitle || '')}</p>
<div class="hero-actions">
<a class="btn" href="/courses">${esc(s.hero_cta_primary || 'استكشف الكورسات')}</a>
<a class="btn ghost" href="/register">${esc(s.hero_cta_secondary || 'إنشاء حساب')}</a>
</div>
<div style="margin-top:1.2rem" class="meta-row">
<span class="pill">${arCount(stats.courses,'كورس')} منشور</span>
<span class="pill mut">${arCount(stats.teachers,'مدرس')}</span>
<span class="pill mut">${arCount(stats.students,'طالب')}</span>
</div>
</div>
${`<img src="${esc(heroSrc)}" alt="${esc(s.academy_name || 'أكاديمية جلورا')}" style="border-radius:28px;box-shadow:var(--sh2);aspect-ratio:3/2;object-fit:cover;width:100%;display:block">`}
</div></div></div>`);
    }
  }
  if (visible('features')) {
    const feats = [
      ['book', 'كورسات منظمة', 'كل كورس بدروسه وترتيبه، مع وصول واضح بعد الموافقة على الاشتراك.'],
      ['check', 'امتحانات وتصحيح', 'امتحانات فعلية محفوظة النتائج، وتصحيح تفاعلي يوضح الصحيح والخطأ.'],
      ['calendar', 'حصص وجداول', 'مواعيد الحصص والحضور والغياب في مكان واحد للمدرس والطالب.'],
      ['chart', 'تحليل أداء', 'تقارير مبنية على نتائج حقيقية لا على أرقام تقديرية.'],
      ['shield', 'صلاحيات وأمان', 'كل عملية تُفحص في الخادم قبل تنفيذها، وكلمات المرور مشفّرة.'],
      ['wallet', 'اشتراكات يدوية', 'طلب اشتراك ومراجعة من الإدارة، وتفعيل بعد الموافقة فقط.']
    ];
    parts.push(`<section class="sec"><div class="wrap">
<div class="sec-head"><h2>${esc((sec.features && sec.features.title) || 'مميزات الأكاديمية')}</h2></div>
<div class="grid cards">${feats.map((f) => `<div class="card feature"><div class="ic">${ico(f[0])}</div><div><h3 style="font-size:.98rem">${f[1]}</h3><p class="muted" style="margin:0">${f[2]}</p></div></div>`).join('')}</div>
</div></section>`);
  }
  if (visible('featured_courses')) {
    const list = data.courses;
    const inner = list.length ? `<div class="grid cards">${list.map(courseCard).join('')}</div>` : `<div class="empty"><div class="ic">${ico('book')}</div><p>لا توجد كورسات منشورة بعد.</p><p class="muted">ستظهر الكورسات هنا بعد إضافتها ونشرها من لوحة التحكم.</p></div>`;
    parts.push(`<section class="sec" style="background:#fff"><div class="wrap">
<div class="sec-head"><h2>${esc((sec.featured_courses && sec.featured_courses.title) || 'الكورسات المميزة')}</h2><a href="/courses" class="btn ghost sm">كل الكورسات</a></div>
${inner}</div></section>`);
  }
  if (visible('teachers')) {
    const list = data.teachers;
    const inner = list.length ? `<div class="grid cards">${list.map(teacherCard).join('')}</div>` : `<div class="empty"><div class="ic">${ico('users')}</div><p>لم يُضف مدرسون بعد.</p><p class="muted">يظهر المدرس هنا بعد قبول طلب انضمامه من لوحة التحكم.</p></div>`;
    parts.push(`<section class="sec"><div class="wrap"><div class="sec-head"><h2>${esc((sec.teachers && sec.teachers.title) || 'المدرسون')}</h2><a href="/teachers" class="btn ghost sm">كل المدرسين</a></div>${inner}</div></section>`);
  }
  if (visible('stats')) {
    parts.push(`<section class="sec" style="background:#fff"><div class="wrap"><div class="stats-strip">
<div class="stat"><b>${stats.students}</b><span>طالب مسجل</span></div>
<div class="stat"><b>${stats.teachers}</b><span>مدرس</span></div>
<div class="stat"><b>${stats.courses}</b><span>كورس منشور</span></div>
<div class="stat"><b>${stats.lessons}</b><span>درس متاح</span></div>
</div><p class="muted" style="text-align:center;margin-top:.8rem">أرقام حقيقية من قاعدة البيانات، تتحدث تلقائيًا.</p></div></section>`);
  }
  if (visible('testimonials') && data.testimonials.length) {
    parts.push(`<section class="sec"><div class="wrap"><div class="sec-head"><h2>${esc((sec.testimonials && sec.testimonials.title) || 'آراء الطلاب')}</h2></div>
<div class="grid cards">${data.testimonials.map((t) => `<div class="quote"><div style="color:#F59E0B">${'★'.repeat(Math.max(1, Math.min(5, t.rating || 5)))}</div><p>${esc(t.body)}</p><div class="who"><div class="avatar"${t.avatar_url ? ` style="background-image:url('${esc(t.avatar_url)}')"` : ''}>${t.avatar_url ? '' : esc(String(t.student_name).slice(0, 1))}</div><div>${esc(t.student_name)}<div class="muted" style="font-weight:400">${esc(t.grade_label || '')}</div></div></div></div>`).join('')}</div></div></section>`);
  }
  if (visible('faq') && data.faqs.length) {
    parts.push(`<section class="sec" style="background:#fff"><div class="wrap" style="max-width:820px"><div class="sec-head"><h2>${esc((sec.faq && sec.faq.title) || 'الأسئلة الشائعة')}</h2></div>
${data.faqs.map((f) => `<details class="faq"><summary>${esc(f.question)}</summary><p class="muted" style="margin:0">${esc(f.answer)}</p></details>`).join('')}</div></section>`);
  }
  if (visible('contact')) {
    parts.push(`<section class="sec"><div class="wrap"><div class="card" style="display:grid;grid-template-columns:1fr 1fr;gap:1.4rem;align-items:center">
<div><h2 style="font-size:1.3rem">${esc((sec.contact && sec.contact.title) || 'تواصل معنا')}</h2>
<p class="muted">عندك سؤال عن الكورسات أو الاشتراكات؟ ابعتلنا وهنرد عليك.</p>
<p class="muted">${[s.contact_phone ? 'هاتف: ' + esc(s.contact_phone) : '', s.contact_email ? 'بريد: ' + esc(s.contact_email) : '', s.contact_hours ? 'المواعيد: ' + esc(s.contact_hours) : ''].filter(Boolean).join('<br>')}</p>
<a class="btn" href="/contact">صفحة التواصل</a></div>
<div class="empty" style="padding:1rem"><div class="ic">${ico('mail')}</div><p class="muted">كل رسالة تُحفظ في قاعدة البيانات وتظهر لإدارة الأكاديمية داخل لوحة التحكم.</p></div>
</div></div></section>`);
  }
  const body = parts.join('\n');
  const jsonLd = { '@context': 'https://schema.org', '@type': 'EducationalOrganization', name: s.academy_name, description: s.seo_description, url: '' };
  return siteShell(env, s, nav, { body, active: '/', jsonLd });
}

function courseCard(c) {
  const cover = c.cover_url ? `<div class="course-cover" style="background-image:url('${esc(c.cover_url)}')"></div>` : `<div class="course-cover">${ico('book')}</div>`;
  return `<a class="course-card" href="/courses/${esc(c.slug)}">${cover}<div class="course-body">
<h3>${esc(c.title)}</h3>
<p class="muted" style="margin:0">${esc(c.short_description || '')}</p>
<div class="meta-row">
${c.subject_name ? `<span class="pill">${esc(c.subject_name)}</span>` : ''}
${c.grade_name ? `<span class="pill mut">${esc(c.grade_name)}</span>` : ''}
${c.teacher_name ? `<span class="pill mut">${esc(c.teacher_name)}</span>` : ''}
</div>
<div class="price">${c.price_cents > 0 ? esc(money(c.price_cents, c.currency)) : 'مجاني'}</div>
</div></a>`;
}

function teacherCard(t) {
  return `<a class="course-card" href="/teachers/${esc(t.id)}"><div style="padding:1.1rem;display:flex;gap:.8rem;align-items:center">
<div class="avatar"${t.avatar_url ? ` style="width:56px;height:56px;background-image:url('${esc(t.avatar_url)}')"` : ' style="width:56px;height:56px"'}>${t.avatar_url ? '' : esc(String(t.full_name).slice(0, 1))}</div>
<div><h3 style="font-size:.98rem;margin:0">${esc(t.full_name)}</h3><div class="muted" style="font-size:.82rem">${esc(t.specialization || t.subject_label || '')}</div></div>
</div><div class="course-body" style="padding-top:0"><p class="muted" style="margin:0;font-size:.85rem">${esc((t.bio || '').slice(0, 110))}</p></div></a>`;
}
function renderCoursesPage(env, s, nav, data, filters) {
  const subjectOpts = data.subjects.map((x) => `<option value="${esc(x.id)}"${filters.subject === x.id ? ' selected' : ''}>${esc(x.name_ar)}</option>`).join('');
  const gradeOpts = data.grades.map((x) => `<option value="${esc(x.id)}"${filters.grade === x.id ? ' selected' : ''}>${esc(x.name_ar)}</option>`).join('');
  const list = data.courses;
  const body = `<section class="sec"><div class="wrap">
<div class="sec-head"><div><h2>الكورسات</h2><p class="muted" style="margin:0">${arCount(data.total,'كورس')} متاح</p></div></div>
<form class="card" method="get" action="/courses" style="margin-bottom:1.2rem">
<div class="form-grid" style="grid-template-columns:2fr 1fr 1fr auto;align-items:end">
<div class="field"><label>بحث</label><input type="search" name="q" value="${esc(filters.q || '')}" placeholder="اسم الكورس"></div>
<div class="field"><label>المادة</label><select name="subject"><option value="">كل المواد</option>${subjectOpts}</select></div>
<div class="field"><label>الصف</label><select name="grade"><option value="">كل الصفوف</option>${gradeOpts}</select></div>
<div class="field"><button class="btn" type="submit">تصفية</button></div>
</div></form>
${list.length ? `<div class="grid cards">${list.map(courseCard).join('')}</div>` : `<div class="empty"><div class="ic">${ico('search')}</div><p>لا توجد كورسات مطابقة.</p></div>`}
${data.pages > 1 ? `<div class="pager">${Array.from({ length: data.pages }, (_, i) => `<a class="btn ${i + 1 === data.page ? '' : 'ghost'} sm" href="/courses?page=${i + 1}&q=${encodeURIComponent(filters.q || '')}&subject=${encodeURIComponent(filters.subject || '')}&grade=${encodeURIComponent(filters.grade || '')}">${i + 1}</a>`).join('')}</div>` : ''}
</div></section>`;
  return siteShell(env, s, nav, { body, title: 'الكورسات', active: '/courses' });
}

function renderCoursePage(env, s, nav, data) {
  const c = data.course;
  const lessons = data.lessons;
  const body = `<section class="sec"><div class="wrap">
<div class="breadcrumb"><a href="/">الرئيسية</a> / <a href="/courses">الكورسات</a> / ${esc(c.title)}</div>
<div class="course-hero">
<div>
<div class="card">
<div class="meta-row" style="margin-bottom:.6rem">
${c.subject_name ? `<span class="pill">${esc(c.subject_name)}</span>` : ''}
${c.grade_name ? `<span class="pill mut">${esc(c.grade_name)}</span>` : ''}
${c.teacher_name ? `<a class="pill mut" href="/teachers/${esc(data.teacher_id)}">${esc(c.teacher_name)}</a>` : ''}
</div>
<h1 style="font-size:1.5rem">${esc(c.title)}</h1>
<p class="muted">${esc(c.short_description || '')}</p>
<div style="white-space:pre-line">${esc(courseLongDescription(data))}</div>
</div>
<div class="card" style="margin-top:1rem">
<h3>الدروس (${lessons.length})</h3>
${lessons.length ? lessons.map((l, i) => `<div class="lesson-item"><div class="lesson-num">${i + 1}</div><div><b>${esc(l.title)}</b>${l.is_free_preview ? ' <span class="pill ok">معاينة</span>' : ''}<div class="muted" style="font-size:.83rem">${esc(l.description || '')}</div></div></div>`).join('') : '<p class="muted">لم تُضف دروس لهذا الكورس بعد.</p>'}
</div>
</div>
<div>
<div class="card">
<div class="price" style="font-size:1.5rem;margin:0 0 .3rem">${c.price_cents > 0 ? esc(money(c.price_cents, s.currency)) : 'مجاني'}</div>
<p class="muted">للدخول إلى محتوى الكورس أرسل طلب اشتراك، ويُفعّل بعد موافقة إدارة الأكاديمية.</p>
<a class="btn wide" href="/login?next=${encodeURIComponent('/courses/' + c.slug)}">سجّل الدخول لطلب الاشتراك</a>
<a class="btn ghost wide" href="/register" style="margin-top:.5rem">إنشاء حساب جديد</a>
<p class="hint" style="margin-top:.8rem">الاشتراكات والمدفوعات تُفتح في المرحلة الثانية من البناء.</p>
</div>
</div>
</div></div></section>`;
  const jsonLd = { '@context': 'https://schema.org', '@type': 'Course', name: c.title, description: c.short_description, provider: { '@type': 'Organization', name: s.academy_name } };
  return siteShell(env, s, nav, { body, title: c.title, description: c.short_description, jsonLd });
}

function courseLongDescription(data) {
  return data.course && data.course.description ? data.course.description : '';
}

function renderTeachersPage(env, s, nav, teachers) {
  const body = `<section class="sec"><div class="wrap">
<div class="sec-head"><div><h2>المدرسون</h2><p class="muted" style="margin:0">${arCount(teachers.length,'مدرس')} في الأكاديمية</p></div><a class="btn ghost sm" href="/teacher-apply">تقديم طلب انضمام</a></div>
${teachers.length ? `<div class="grid cards">${teachers.map(teacherCard).join('')}</div>` : `<div class="empty"><div class="ic">${ico('users')}</div><p>لم يُضف مدرسون بعد.</p></div>`}
</div></section>`;
  return siteShell(env, s, nav, { body, title: 'المدرسون', active: '/teachers' });
}

function renderTeacherPage(env, s, nav, data) {
  const t = data.teacher;
  const body = `<section class="sec"><div class="wrap">
<div class="breadcrumb"><a href="/">الرئيسية</a> / <a href="/teachers">المدرسون</a> / ${esc(t.full_name)}</div>
<div class="card" style="display:flex;gap:1rem;align-items:center;flex-wrap:wrap">
<div class="avatar"${t.avatar_url ? ` style="width:84px;height:84px;background-image:url('${esc(t.avatar_url)}')"` : ' style="width:84px;height:84px;font-size:1.6rem"'}>${t.avatar_url ? '' : esc(String(t.full_name).slice(0, 1))}</div>
<div><h1 style="font-size:1.4rem;margin:0">${esc(t.full_name)}</h1>
<div class="muted">${esc(t.specialization || '')}${t.subject_label ? ' · ' + esc(t.subject_label) : ''}</div>
${t.grades_taught ? `<div class="meta-row" style="margin-top:.4rem">${String(t.grades_taught).split(/[,،]/).filter(Boolean).map((g) => `<span class="pill mut">${esc(g.trim())}</span>`).join('')}</div>` : ''}
</div></div>
${t.bio ? `<div class="card" style="margin-top:1rem"><h3>نبذة</h3><p style="margin:0;white-space:pre-line">${esc(t.bio)}</p></div>` : ''}
<div class="sec-head" style="margin-top:1.6rem"><h2 style="font-size:1.2rem">كورسات المدرس</h2></div>
${data.courses.length ? `<div class="grid cards">${data.courses.map(courseCard).join('')}</div>` : `<div class="empty"><div class="ic">${ico('book')}</div><p>لا توجد كورسات منشورة لهذا المدرس.</p></div>`}
</div></section>`;
  return siteShell(env, s, nav, { body, title: t.full_name, description: t.specialization || '' });
}

function renderAboutPage(env, s, nav, page) {
  const body = `<section class="sec"><div class="wrap" style="max-width:820px">
<h1 style="font-size:1.6rem">${esc(page ? page.title : 'من نحن')}</h1>
<div class="card" style="margin-top:1rem">
${page && page.body_html ? page.body_html : `<p class="muted">لم تُكتب محتويات صفحة «من نحن» بعد. يمكن تعديلها من لوحة التحكم ← إدارة المحتوى العام.</p>`}
</div></div></section>`;
  return siteShell(env, s, nav, { body, title: page ? page.title : 'من نحن', description: page ? page.meta_description || '' : '', active: '/about' });
}

function renderContactPage(env, s, nav) {
  const body = `<section class="sec"><div class="wrap" style="max-width:960px">
<div class="sec-head"><h2>تواصل معنا</h2></div>
<div style="display:grid;grid-template-columns:1fr 1fr;gap:1.2rem" class="grid">
<div class="card">
<h3>بيانات التواصل</h3>
${s.contact_phone ? `<p>هاتف: <a href="tel:${esc(s.contact_phone)}">${esc(s.contact_phone)}</a></p>` : ''}
${s.contact_email ? `<p>بريد: <a href="mailto:${esc(s.contact_email)}">${esc(s.contact_email)}</a></p>` : ''}
${s.contact_whatsapp ? `<p>واتساب: ${esc(s.contact_whatsapp)}</p>` : ''}
${s.contact_address ? `<p>العنوان: ${esc(s.contact_address)}</p>` : ''}
${s.contact_hours ? `<p>مواعيد الرد: ${esc(s.contact_hours)}</p>` : ''}
${!s.contact_phone && !s.contact_email ? '<p class="muted">لم تُضف بيانات تواصل بعد. يمكن إضافتها من لوحة التحكم.</p>' : ''}
</div>
<div class="card">
<h3>أرسل رسالة</h3>
<form id="contactForm">
<div class="form-grid">
<div class="field"><label>الاسم</label><input name="name" required></div>
<div class="field"><label>الهاتف</label><input name="phone"></div>
<div class="field full"><label>البريد الإلكتروني</label><input name="email" type="email"></div>
<div class="field full"><label>الموضوع</label><input name="subject"></div>
<div class="field full"><label>الرسالة</label><textarea name="message" required></textarea></div>
</div>
<div id="contactMsg" style="margin-top:.7rem"></div>
<button class="btn wide" type="submit" style="margin-top:.8rem">إرسال</button>
</form>
</div>
</div></div></section>`;
  return siteShell(env, s, nav, { body, title: 'تواصل معنا', active: '/contact' });
}
function authShell(s, opts) {
  const name = s.academy_name || 'أكاديمية جلورا';
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(opts.title + ' | ' + name)}</title>
<meta name="robots" content="noindex,nofollow">
<link rel="stylesheet" href="/assets/app.css">
<style>:root{${brandVars(s)}}</style>
</head><body class="auth-shell">
<div class="auth-card">
<a class="brand" href="/" style="justify-content:center;margin-bottom:1rem">${s.logo_url ? `<img src="${esc(s.logo_url)}" alt="" style="width:40px;height:40px;border-radius:12px">` : `<div class="logo">${esc(name.slice(0, 1))}</div>`}<span>${esc(name)}</span></a>
<h1>${esc(opts.title)}</h1>
<div class="sub">${opts.sub || ''}</div>
${opts.body}
</div>
<div class="toast" id="toast" hidden><div></div></div>
<script src="/assets/app.js" defer></script>
</body></html>`;
}

function renderLoginPage(s) {
  const body = `
<form id="loginForm">
<div class="field"><label>البريد الإلكتروني أو اسم المستخدم</label><input name="email" required autocomplete="username"></div>
<div class="field" style="margin-top:.7rem"><label>كلمة المرور</label><input name="password" type="password" required autocomplete="current-password"></div>
<div id="loginMsg" style="margin-top:.7rem"></div>
<button class="btn wide" type="submit" style="margin-top:.9rem">تسجيل الدخول</button>
</form>
<div class="auth-links"><a href="/forgot-password">نسيت كلمة المرور؟</a><a href="/register">إنشاء حساب طالب</a></div>
<p class="hint" style="text-align:center;margin-top:.8rem"><a href="/teacher-apply">تقديم طلب انضمام كمدرس</a></p>`;
  return authShell(s, { title: 'تسجيل الدخول', sub: 'ادخل إلى حسابك لمتابعة كورساتك', body });
}

function renderRegisterPage(s, grades) {
  const gradeOpts = grades.map((g) => `<option value="${esc(g.id)}">${esc(g.name_ar)}</option>`).join('');
  const body = `
${s.registration_open === '1' ? '' : '<div class="alert err">التسجيل مغلق حاليًا. تواصل مع إدارة الأكاديمية.</div>'}
<form id="registerForm">
<div class="form-grid">
<div class="field full"><label>الاسم الكامل</label><input name="full_name" required></div>
<div class="field"><label>رقم الهاتف</label><input name="phone" required inputmode="tel" placeholder="01xxxxxxxxx"></div>
<div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" required></div>
<div class="field"><label>الصف الدراسي</label><select name="grade_id" required><option value="">اختر الصف</option>${gradeOpts}</select></div>
<div class="field"><label>المحافظة</label><input name="governorate"></div>
<div class="field"><label>هاتف ولي الأمر (اختياري)</label><input name="parent_phone" inputmode="tel"></div>
<div class="field"><label>كلمة المرور</label><input name="password" type="password" required autocomplete="new-password"><span class="hint">8 أحرف على الأقل، حروف وأرقام</span></div>
<div class="field"><label>تأكيد كلمة المرور</label><input name="password_confirm" type="password" required autocomplete="new-password"></div>
</div>
<div id="registerMsg" style="margin-top:.7rem"></div>
<button class="btn wide" type="submit" style="margin-top:.9rem">إنشاء الحساب</button>
</form>
<div class="auth-links"><span>لديك حساب؟</span><a href="/login">تسجيل الدخول</a></div>`;
  return authShell(s, { title: 'إنشاء حساب طالب', sub: 'سجّل بياناتك، ثم أرسل طلب اشتراك في الكورسات', body });
}

function renderTeacherApplyPage(s, grades) {
  const gradeOpts = grades.map((g) => `<option value="${esc(g.name_ar)}">${esc(g.name_ar)}</option>`).join('');
  const body = `
${s.teacher_registration_open === '1' ? '' : '<div class="alert err">تقديم طلبات المدرسين مغلق حاليًا.</div>'}
<form id="teacherForm">
<div class="form-grid">
<div class="field full"><label>الاسم الكامل</label><input name="full_name" required></div>
<div class="field"><label>التخصص</label><input name="specialization" required placeholder="مثال: رياضيات"></div>
<div class="field"><label>المادة</label><input name="subject_label" required placeholder="مثال: الرياضيات - الصف الثالث الثانوي"></div>
<div class="field"><label>رقم الهاتف</label><input name="phone" required inputmode="tel"></div>
<div class="field"><label>البريد الإلكتروني</label><input name="email" type="email" required></div>
<div class="field"><label>اسم المستخدم</label><input name="username" required placeholder="حروف إنجليزية وأرقام"></div>
<div class="field"><label>رابط الصورة الشخصية</label><input name="avatar_url" placeholder="https://..."><span class="hint">ارفع الصورة على موقع استضافة صور وضع الرابط هنا</span></div>
<div class="field full"><label>الصفوف التي تدرّسها</label><select name="grades_taught" multiple size="4">${gradeOpts}</select><span class="hint">اضغط Ctrl لاختيار أكثر من صف</span></div>
<div class="field full"><label>نبذة تعريفية</label><textarea name="bio" placeholder="خبرتك وأسلوبك في الشرح"></textarea></div>
<div class="field"><label>كلمة المرور</label><input name="password" type="password" required autocomplete="new-password"></div>
<div class="field"><label>تأكيد كلمة المرور</label><input name="password_confirm" type="password" required autocomplete="new-password"></div>
</div>
<div id="teacherMsg" style="margin-top:.7rem"></div>
<button class="btn wide" type="submit" style="margin-top:.9rem">إرسال طلب الانضمام</button>
</form>
<p class="hint" style="text-align:center;margin-top:.8rem">لا يمكن الدخول إلى لوحة المدرس قبل موافقة الإدارة على الطلب.</p>`;
  return authShell(s, { title: 'طلب انضمام مدرس', sub: 'أرسل بياناتك لمراجعتها من إدارة الأكاديمية', body });
}

function renderForgotPage(s) {
  const body = `
<form id="forgotForm">
<div class="field"><label>البريد الإلكتروني المسجل</label><input name="email" type="email" required></div>
<div class="field" style="margin-top:.7rem"><label>ملاحظة (اختياري)</label><input name="note" placeholder="رقم هاتفك مثلًا للتواصل"></div>
<div id="forgotMsg" style="margin-top:.7rem"></div>
<button class="btn wide" type="submit" style="margin-top:.9rem">إرسال طلب استعادة</button>
</form>
<div class="alert info" style="margin-top:1rem">لا يوجد إرسال بريد تلقائي حاليًا. يُسجَّل طلبك داخل لوحة التحكم، وتتواصل معك الإدارة لتعيين كلمة مرور مؤقتة.</div>
<div class="auth-links"><a href="/login">رجوع لتسجيل الدخول</a></div>`;
  return authShell(s, { title: 'استعادة الحساب', sub: 'سنراجع طلبك من لوحة التحكم', body });
}

function renderSetupPage(s) {
  const body = `
<div class="alert info">هذه الصفحة تُستخدم مرة واحدة لإنشاء حساب المدير الأول. تحتاج مفتاح الإعداد (SETUP_KEY) الذي تضعه في إعدادات Cloudflare.</div>
<form id="setupForm">
<div class="field"><label>مفتاح الإعداد (SETUP_KEY)</label><input name="setup_key" required></div>
<div class="field" style="margin-top:.7rem"><label>اسم المدير</label><input name="full_name" required></div>
<div class="field" style="margin-top:.7rem"><label>البريد الإلكتروني</label><input name="email" type="email" required></div>
<div class="field" style="margin-top:.7rem"><label>كلمة المرور</label><input name="password" type="password" required autocomplete="new-password"><span class="hint">8 أحرف على الأقل، حروف وأرقام</span></div>
<div id="setupMsg" style="margin-top:.7rem"></div>
<button class="btn wide" type="submit" style="margin-top:.9rem">إنشاء حساب المدير</button>
</form>`;
  return authShell(s, { title: 'إعداد الأكاديمية', sub: 'إنشاء حساب المدير الأول', body });
}

function renderAccountPage(s, auth, data) {
  const nav = [{ label: 'الرئيسية', href: '/' }, { label: 'الكورسات', href: '/courses' }, { label: 'المدرسون', href: '/teachers' }];
  const u = auth.user;
  const roleBadge = `<span class="pill">${esc(u.role_name)}</span>`;
  const student = data.student;
  const teacher = data.teacher;
  const notif = data.notifications.length ? data.notifications.map((n) => `<div class="lesson-item"><div style="flex:1"><b>${esc(n.title)}</b><div class="muted" style="font-size:.84rem">${esc(n.body || '')}</div></div><span class="muted" style="font-size:.78rem">${esc(cairoDisplay(n.created_at))}</span></div>`).join('') : '<p class="muted">لا توجد إشعارات.</p>';
  const body = `<section class="sec"><div class="wrap" style="max-width:960px">
<div class="sec-head"><div><h1 style="font-size:1.4rem;margin:0">مرحبًا، ${esc(u.full_name)}</h1><div class="muted">${esc(u.email)} · ${roleBadge}</div></div>
<div style="display:flex;gap:.5rem">${u.role_key === 'admin' ? '<a class="btn sm" href="/admin">لوحة التحكم</a>' : u.role_key === 'teacher' ? '<a class="btn sm" href="/teacher">لوحة المدرس</a>' : u.role_key === 'student' ? '<a class="btn sm" href="/student">لوحة الطالب</a>' : ''}<button class="btn ghost sm" id="logoutBtn">تسجيل الخروج</button></div></div>
${u.must_change_password ? '<div class="alert err">يجب تغيير كلمة المرور المؤقتة الآن قبل استخدام الحساب.</div>' : ''}
<div class="grid" style="grid-template-columns:1fr 1fr">
<div class="card">
<h3>بيانات الحساب</h3>
<p class="muted" style="margin:0">الاسم: ${esc(u.full_name)}</p>
<p class="muted" style="margin:0">البريد: ${esc(u.email)}</p>
${u.phone ? `<p class="muted" style="margin:0">الهاتف: ${esc(u.phone)}</p>` : ''}
${student ? `<p class="muted" style="margin:0">رقم الطالب: ${esc(student.student_code || '')}</p><p class="muted" style="margin:0">الصف: ${esc(student.grade_name || 'غير محدد')}</p>` : ''}
${teacher ? `<p class="muted" style="margin:0">التخصص: ${esc(teacher.specialization || '')}</p><p class="muted" style="margin:0">نسبة المدرس: ${esc(teacher.teacher_share_percent)}%</p>` : ''}
</div>
<div class="card">
<h3>تغيير كلمة المرور</h3>
<form id="passwordForm">
<div class="field"><label>كلمة المرور الحالية</label><input name="current_password" type="password" required></div>
<div class="field" style="margin-top:.5rem"><label>كلمة المرور الجديدة</label><input name="new_password" type="password" required></div>
<div class="field" style="margin-top:.5rem"><label>تأكيد الجديدة</label><input name="new_password_confirm" type="password" required></div>
<div id="passwordMsg" style="margin-top:.6rem"></div>
<button class="btn wide" type="submit" style="margin-top:.7rem">تغيير كلمة المرور</button>
</form>
</div>
</div>
<div class="card" style="margin-top:1rem"><h3>الإشعارات</h3>${notif}</div>
<div class="card" style="margin-top:1rem"><h3>حالة الاشتراكات</h3>
${data.enrollments.length ? data.enrollments.map((e) => `<div class="lesson-item"><div style="flex:1"><b>${esc(e.title)}</b></div><span class="pill ${e.status === 'active' ? 'ok' : e.status === 'pending' ? 'warn' : 'mut'}">${esc(STATUS_LABEL[e.status] || e.status)}</span></div>`).join('') : '<p class="muted">لا توجد طلبات اشتراك بعد. الكورسات والاشتراكات تُفتح في المرحلة الثانية.</p>'}
</div>
<div class="card" style="margin-top:1rem"><h3>الجلسات النشطة</h3>
${data.sessions.map((x) => `<div class="lesson-item"><div style="flex:1" class="muted">${esc(x.ip || '—')}</div><span class="muted" style="font-size:.78rem">بدأت ${esc(cairoDisplay(x.created_at))}</span></div>`).join('')}
</div>
</div></section>`;
  return siteShell({}, s, nav, { body, title: 'حسابي', noindex: true, user: u });
}

function renderErrorPage(title, message) {
  const s = { academy_name: 'أكاديمية جلورا', color_primary: '#4C1D95', color_primary_dark: '#2E1065', color_accent: '#A78BFA', color_lavender: '#EDE9FE' };
  const body = `<section class="sec"><div class="wrap" style="max-width:640px;text-align:center">
<div class="card"><div style="color:var(--p)">${ico('search')}</div><h1 style="font-size:1.4rem">${esc(title)}</h1><p class="muted">${esc(message)}</p><a class="btn" href="/">العودة للرئيسية</a></div>
</div></section>`;
  return siteShell({}, s, [{ label: 'الرئيسية', href: '/' }], { body, title, noindex: true });
}
let _adminExists = false;
async function adminExists(env) {
  if (_adminExists) return true;
  const r = await first(env, "SELECT COUNT(*) AS c FROM users u JOIN roles r ON r.id = u.role_id WHERE r.role_key = 'admin'");
  _adminExists = !!(r && r.c > 0);
  return _adminExists;
}

async function healthCheck(env) {
  const started = Date.now();
  let db = 'ok';
  try {
    const r = await first(env, 'SELECT 1 AS ok');
    if (!r || Number(r.ok) !== 1) db = 'error';
  } catch (e) { db = 'error'; }
  const body = { ok: db === 'ok', status: db === 'ok' ? 'ok' : 'degraded', db: db, ms: Date.now() - started, checked_at: nowIso() };
  return jsonResponse(body, db === 'ok' ? 200 : 503, { 'cache-control': 'no-store' });
}

const ASSET_ETAGS = {};
function assetResponse(request, body, type, name) {
  let tag = ASSET_ETAGS[name];
  if (!tag) {
    let h = 5381;
    for (let i = 0; i < body.length; i++) h = ((h * 33) ^ body.charCodeAt(i)) >>> 0;
    tag = 'W/"' + name + '-' + h.toString(36) + '-' + body.length + '"';
    ASSET_ETAGS[name] = tag;
  }
  const headers = new Headers();
  headers.set('content-type', type);
  headers.set('cache-control', 'public, max-age=86400, stale-while-revalidate=604800');
  headers.set('etag', tag);
  const inm = request.headers.get('if-none-match');
  if (inm && inm === tag) return new Response(null, { status: 304, headers });
  return new Response(body, { status: 200, headers });
}

function sitemapXml(env, base, courses, teachers) {
  const urls = ['/', '/courses', '/teachers', '/about', '/contact'].map((u) => `<url><loc>${esc(base + u)}</loc><changefreq>weekly</changefreq></url>`);
  courses.forEach((c) => urls.push(`<url><loc>${esc(base + '/courses/' + c.slug)}</loc><changefreq>weekly</changefreq></url>`));
  teachers.forEach((t) => urls.push(`<url><loc>${esc(base + '/teachers/' + t.id)}</loc><changefreq>monthly</changefreq></url>`));
  return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' + urls.join('\n') + '\n</urlset>';
}

function publicCache(res, auth) {
  if (!auth) res.headers.set('cache-control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=600');
  return res;
}

async function handlePage(request, env, url, auth) {
  const p = url.pathname.replace(/\/+$/, '') || '/';
  if (p === '/assets/app.css') return assetResponse(request, BASE_CSS, 'text/css; charset=utf-8', 'app.css');
  if (p === '/assets/app.js') return assetResponse(request, PUBLIC_JS, 'application/javascript; charset=utf-8', 'app.js');
  if (p === '/assets/admin.js') return assetResponse(request, ADMIN_JS, 'application/javascript; charset=utf-8', 'admin.js');
  if (p === '/assets/panel.js') return assetResponse(request, PANEL_JS, 'application/javascript; charset=utf-8', 'panel.js');
  if (p === '/assets/hero.webp') return heroAssetResponse(request);
  if (p === '/favicon.ico') return new Response(null, { status: 204 });
  if (p === '/robots.txt') {
    const base = url.origin;
    return textResponse('User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /account\nDisallow: /login\nDisallow: /register\nDisallow: /setup\nDisallow: /api/\nSitemap: ' + base + '/sitemap.xml\n', 200);
  }
  const s = await getSettings(env);
  if (p === '/sitemap.xml') {
    const courses = await all(env, "SELECT slug FROM courses WHERE status = 'published' ORDER BY created_at DESC LIMIT 500");
    const teachers = await all(env, "SELECT u.id FROM users u JOIN teacher_profiles tp ON tp.user_id = u.id WHERE u.status = 'active' AND tp.public_profile = 1 LIMIT 500");
    return textResponse(sitemapXml(env, url.origin, courses, teachers), 200, 'application/xml; charset=utf-8');
  }
  const hasAdmin = await adminExists(env);
  if (p === '/setup') {
    if (hasAdmin) return Response.redirect(url.origin + '/login', 302);
    return htmlResponse(renderSetupPage(s));
  }
  if (p === '/admin' || p.startsWith('/admin/')) {
    if (!auth) return Response.redirect(url.origin + '/login?next=/admin', 302);
    if (auth.user.role_key !== 'admin' && !auth.permissions.has('admin.access')) {
      return htmlResponse(renderErrorPage('لا تملك صلاحية', 'هذه الصفحة مخصصة لإدارة الأكاديمية.'), 403);
    }
    return htmlResponse(renderAdminShell(s, auth));
  }
  if (p === '/teacher' || p.startsWith('/teacher/')) {
    if (!auth) return Response.redirect(url.origin + '/login?next=/teacher', 302);
    if (auth.user.role_key !== 'teacher' && auth.user.role_key !== 'admin') return htmlResponse(renderErrorPage('لا تملك صلاحية', 'هذه الصفحة للمدرسين فقط.'), 403);
    return htmlResponse(renderPanelShell(s, auth));
  }
  if (p === '/student' || p.startsWith('/student/')) {
    if (!auth) return Response.redirect(url.origin + '/login?next=/student', 302);
    if (auth.user.role_key !== 'student' && auth.user.role_key !== 'admin') return htmlResponse(renderErrorPage('لا تملك صلاحية', 'هذه الصفحة للطلاب فقط.'), 403);
    return htmlResponse(renderPanelShell(s, auth));
  }
  if (s.maintenance_mode === '1' && !(auth && auth.user.role_key === 'admin')) {
    return htmlResponse(renderErrorPage('الموقع تحت الصيانة', 'نعمل على تحديث الأكاديمية. جرّب الدخول بعد قليل.'), 503);
  }
  const nav = await all(env, 'SELECT label, href FROM nav_links WHERE is_visible = 1 ORDER BY sort_order, label');
  if (p === '/') {
    const sections = await all(env, 'SELECT section_key, title, is_visible, sort_order FROM site_sections ORDER BY sort_order');
    const data = {
      stats: await publicStats(env),
      courses: (await publicCourses(env, new URL(url.origin + '/api/public/courses?page=1'), 6)).courses,
      teachers: (await publicTeachers(env, 4)).teachers,
      faqs: await all(env, 'SELECT question, answer FROM faqs WHERE is_visible = 1 ORDER BY sort_order'),
      testimonials: await all(env, 'SELECT student_name, grade_label, body, avatar_url, rating FROM testimonials WHERE is_visible = 1 ORDER BY sort_order LIMIT 6')
    };
    return publicCache(htmlResponse(renderHome(env, s, nav, sections, data)), auth);
  }
  if (p === '/courses') {
    const filters = { q: str(url.searchParams.get('q'), 80), subject: str(url.searchParams.get('subject'), 40), grade: str(url.searchParams.get('grade'), 40) };
    const grades = await all(env, 'SELECT id, name_ar, level FROM grades WHERE status = ? ORDER BY sort_order, level', ['active']);
    const subjects = await all(env, 'SELECT id, name_ar, slug FROM subjects WHERE status = ? ORDER BY sort_order', ['active']);
    const list = await publicCourses(env, url);
    return publicCache(htmlResponse(renderCoursesPage(env, s, nav, Object.assign({ grades: grades, subjects: subjects }, list), filters)), auth);
  }
  if (p.startsWith('/courses/')) {
    const slug = decodeURIComponent(p.slice('/courses/'.length));
    const data = await publicCourse(env, slug);
    if (!data) return htmlResponse(renderErrorPage('الكورس غير موجود', 'ربما تم حذف الكورس أو لم يُنشر بعد.'), 404);
    return publicCache(htmlResponse(renderCoursePage(env, s, nav, data)), auth);
  }
  if (p === '/teachers') {
    const t = await publicTeachers(env);
    return publicCache(htmlResponse(renderTeachersPage(env, s, nav, t.teachers)), auth);
  }
  if (p.startsWith('/teachers/')) {
    const id = decodeURIComponent(p.slice('/teachers/'.length));
    const data = await publicTeacher(env, id);
    if (!data) return htmlResponse(renderErrorPage('المدرس غير موجود', 'ربما لم يُنشر ملف هذا المدرس.'), 404);
    return publicCache(htmlResponse(renderTeacherPage(env, s, nav, data)), auth);
  }
  if (p === '/about') {
    const page = await first(env, "SELECT * FROM site_pages WHERE slug = 'about' AND is_visible = 1");
    return publicCache(htmlResponse(renderAboutPage(env, s, nav, page)), auth);
  }
  if (p === '/contact') return publicCache(htmlResponse(renderContactPage(env, s, nav)), auth);
  if (p === '/login') {
    if (auth) return Response.redirect(url.origin + (auth.user.role_key === 'admin' ? '/admin' : '/account'), 302);
    return htmlResponse(renderLoginPage(s));
  }
  if (p === '/register') {
    if (auth) return Response.redirect(url.origin + '/account', 302);
    const grades = await all(env, 'SELECT id, name_ar FROM grades WHERE status = ? ORDER BY sort_order, level', ['active']);
    return htmlResponse(renderRegisterPage(s, grades));
  }
  if (p === '/teacher-apply') {
    const grades = await all(env, 'SELECT id, name_ar FROM grades WHERE status = ? ORDER BY sort_order, level', ['active']);
    return htmlResponse(renderTeacherApplyPage(s, grades));
  }
  if (p === '/forgot-password') return htmlResponse(renderForgotPage(s));
  if (p === '/account') {
    if (!auth) return Response.redirect(url.origin + '/login?next=/account', 302);
    const notifications = await all(env, 'SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [auth.user.id]);
    const sessions = await all(env, 'SELECT * FROM auth_sessions WHERE user_id = ? AND revoked_at IS NULL ORDER BY created_at DESC LIMIT 10', [auth.user.id]);
    const student = await first(env, 'SELECT sp.*, g.name_ar AS grade_name FROM student_profiles sp LEFT JOIN grades g ON g.id = sp.grade_id WHERE sp.user_id = ?', [auth.user.id]);
    const teacher = await first(env, 'SELECT * FROM teacher_profiles WHERE user_id = ?', [auth.user.id]);
    const enrollments = await all(env, 'SELECT e.*, c.title FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_user_id = ? ORDER BY e.requested_at DESC LIMIT 20', [auth.user.id]);
    return htmlResponse(renderAccountPage(s, auth, { notifications, sessions, student, teacher, enrollments }));
  }
  return htmlResponse(renderErrorPage('الصفحة غير موجودة', 'تأكد من الرابط أو ارجع للرئيسية.'), 404);
}
const PUBLIC_JS = `
(function(){
function $(sel,root){return (root||document).querySelector(sel);}
function toast(msg,ok){
  var t=$('#toast'); if(!t) return; t.hidden=false;
  t.firstElementChild.textContent=msg;
  t.firstElementChild.style.background= ok===false ? '#B91C1C' : '';
  clearTimeout(window.__tt); window.__tt=setTimeout(function(){t.hidden=true;},3600);
}
function showMsg(el,text,ok){
  if(!el) return; el.className='alert '+(ok===false?'err':'ok'); el.textContent=text;
}
async function api(path,method,body){
  var opt={method:method||'GET',headers:{'x-acad':'1','content-type':'application/json'}};
  if(body) opt.body=JSON.stringify(body);
  var res=await fetch(path,opt);
  var data={};
  try{ data=await res.json(); }catch(e){ data={ok:false,error:'تعذر قراءة رد الخادم'}; }
  return {status:res.status,data:data};
}
function collect(form){
  var out={}; var fd=new FormData(form);
  fd.forEach(function(v,k){ if(out[k]!==undefined){ if(!Array.isArray(out[k])) out[k]=[out[k]]; out[k].push(v); } else out[k]=v; });
  return out;
}
function bind(formSel,msgSel,path,opts){
  var form=$(formSel); if(!form) return;
  form.addEventListener('submit',async function(e){
    e.preventDefault();
    var btn=form.querySelector('button[type=submit]');
    var msg=$(msgSel);
    if(btn){btn.disabled=true;}
    var payload=collect(form);
    if(opts && opts.transform) payload=opts.transform(payload);
    var r=await api(path,'POST',payload);
    if(btn){btn.disabled=false;}
    if(r.data && r.data.ok){
      showMsg(msg, r.data.message || 'تم بنجاح', true);
      toast(r.data.message || 'تم بنجاح');
      if(r.data.temp_password){ showMsg(msg, 'كلمة المرور المؤقتة: '+r.data.temp_password, true); }
      if(opts && opts.onOk) opts.onOk(r.data); else if(r.data.redirect){ setTimeout(function(){ location.href=r.data.redirect; },600); }
    } else {
      showMsg(msg, (r.data && r.data.error) || 'حدث خطأ', false);
    }
  });
}
bind('#loginForm','#loginMsg','/api/auth/login');
bind('#registerForm','#registerMsg','/api/auth/register');
bind('#forgotForm','#forgotMsg','/api/auth/reset-request');
bind('#teacherForm','#teacherMsg','/api/auth/teacher-request',{transform:function(p){
  if(Array.isArray(p.grades_taught)) p.grades_taught=p.grades_taught.join('، ');
  return p;
}});
bind('#passwordForm','#passwordMsg','/api/auth/change-password');
bind('#setupForm','#setupMsg','/api/setup');
bind('#contactForm','#contactMsg','/api/public/contact',{onOk:function(){ document.querySelector('#contactForm').reset(); }});
var logoutBtn=$('#logoutBtn');
if(logoutBtn){ logoutBtn.addEventListener('click',async function(){ await api('/api/auth/logout','POST',{}); location.href='/'; }); }
window.ACAD={api:api,toast:toast,showMsg:showMsg,collect:collect,$:$};
})();
`;
function renderAdminShell(s, auth) {
  const name = s.academy_name || 'أكاديمية جلورا';
  const perms = [...auth.permissions];
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>لوحة التحكم | ${esc(name)}</title>
<meta name="robots" content="noindex,nofollow">
<link rel="stylesheet" href="/assets/app.css">
<style>:root{${brandVars(s)}}</style>
</head><body class="admin-body">
<div class="admin-shell">
<aside class="side" id="side">
  <div class="brand">${s.logo_url ? `<img src="${esc(s.logo_url)}" alt="" style="width:34px;height:34px;border-radius:10px">` : `<div class="logo" style="width:34px;height:34px;font-size:.9rem">${esc(name.slice(0, 1))}</div>`}<span style="font-size:.95rem">${esc(name)}</span></div>
  <nav id="nav"></nav>
</aside>
<div class="main">
  <div class="topbar">
    <button class="burger" onclick="document.getElementById('side').classList.toggle('open')">☰</button>
    <h1 id="pageTitle">لوحة التحكم</h1>
    <div class="spacer"></div>
    <span class="pill">${esc(auth.user.full_name)}</span>
    <a class="btn ghost sm" href="/" target="_blank">الموقع</a>
    <button class="btn ghost sm" id="logoutBtn">خروج</button>
  </div>
  <div id="view"><div class="loading">جارٍ التحميل…</div></div>
</div>
</div>
<div id="modalRoot"></div>
<div class="toast" id="toast" hidden><div></div></div>
<script>window.__ADMIN__=${JSON.stringify({ name: auth.user.full_name, role: auth.user.role_key, permissions: perms, must_change_password: auth.user.must_change_password }).replace(/</g, '\\u003c')};</script>
<script src="/assets/admin.js"></script>
</body></html>`;
}

const ADMIN_JS_PART1 = `
(function(){
var ME=window.__ADMIN__||{permissions:[]};
function has(p){ return ME.role==='admin' || ME.permissions.indexOf(p)>=0; }
function $(s,r){return (r||document).querySelector(s);}
function esc(v){ return String(v===undefined||v===null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
var AR_COUNT={
 'سؤال':['سؤال','سؤالان','أسئلة','سؤالًا','سؤال واحد'],
 'نقطة':['نقطة','نقطتان','نقاط','نقطة','نقطة واحدة'],
 'محاولة':['محاولة','محاولتان','محاولات','محاولة','محاولة واحدة'],
 'طالب':['طالب','طالبان','طلاب','طالبًا','طالب واحد'],
 'ناجح':['ناجح','ناجحان','ناجحين','ناجحًا','ناجح واحد'],
 'درس':['درس','درسان','دروس','درسًا','درس واحد'],
 'دقيقة':['دقيقة','دقيقتان','دقائق','دقيقة','دقيقة واحدة'],
 'بند':['بند','بندان','بنود','بندًا','بند واحد'],
 'كورس':['كورس','كورسان','كورسات','كورسًا','كورس واحد'],
 'اشتراك':['اشتراك','اشتراكان','اشتراكات','اشتراكًا','اشتراك واحد'],
 'يوم':['يوم','يومان','أيام','يومًا','يوم واحد'],
 'ساعة':['ساعة','ساعتان','ساعات','ساعة','ساعة واحدة'],
 'مدرس':['مدرس','مدرسان','مدرسين','مدرسًا','مدرس واحد'],
 'اختبار':['اختبار','اختباران','اختبارات','اختبارًا','اختبار واحد'],
 'مهارة':['مهارة','مهارتان','مهارات','مهارة','مهارة واحدة'],
 'إشعار':['إشعار','إشعاران','إشعارات','إشعارًا','إشعار واحد'],
 'تقييم':['تقييم','تقييمان','تقييمات','تقييمًا','تقييم واحد'],
 'ملف':['ملف','ملفان','ملفات','ملفًا','ملف واحد'],
 'حصة':['حصة','حصتان','حصص','حصة','حصة واحدة'],
 'سجل':['سجل','سجلان','سجلات','سجلًا','سجل واحد'],
 'مشاهدة':['مشاهدة','مشاهدتان','مشاهدات','مشاهدة','مشاهدة واحدة'],
 'مراجعة':['مراجعة','مراجعتان','مراجعات','مراجعة','مراجعة واحدة'],
 'طلب':['طلب','طلبان','طلبات','طلبًا','طلب واحد'],
 'خطأ':['خطأ','خطآن','أخطاء','خطأ','خطأ واحد'],
 'مرة':['مرة','مرتان','مرات','مرة','مرة واحدة']
};
function arCount(n, key) {
  var f = AR_COUNT[key] || [key, key, key, key, key];
  n = Number(n) || 0;
  if (n === 0) return '0 ' + f[0];
  if (n === 1) return f[4];
  if (n === 2) return f[1];
  if (n >= 3 && n <= 10) return n + ' ' + f[2];
  return n + ' ' + f[3];
}

function toast(msg,ok){ var t=$('#toast'); if(!t)return; t.hidden=false; t.firstElementChild.textContent=msg; t.firstElementChild.style.background= ok===false?'#B91C1C':''; clearTimeout(window.__tt); window.__tt=setTimeout(function(){t.hidden=true;},3800); }
async function api(path,method,body){
  var opt={method:method||'GET',headers:{'x-acad':'1','content-type':'application/json'}};
  if(body!==undefined) opt.body=JSON.stringify(body);
  var res=await fetch(path,opt);
  var data={};
  try{ data=await res.json(); }catch(e){ data={ok:false,error:'تعذر قراءة رد الخادم ('+res.status+')'}; }
  if(!res.ok && data && !data.error) data.error='خطأ '+res.status;
  return {status:res.status,data:data};
}
function fmtDate(iso){ if(!iso) return '—'; var d=new Date(iso); if(isNaN(d)) return '—';
  try{ var dp=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',day:'numeric',month:'long',year:'numeric'}).format(d); var tp=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',hour:'numeric',minute:'2-digit',hour12:true}).format(d); return dp+' — '+tp; }catch(e){ return iso; } }
function money(cents,currency){ var v=Number(cents||0)/100; var s=v.toFixed(2).replace(/\\.00$/,''); return s+' '+(currency||'جنيه'); }
function statusPill(st){
  var map={active:'ok',published:'ok',approved:'ok',confirmed:'ok',completed:'ok',scheduled:'ok',in_progress:'warn',submitted:'warn',graded:'ok',expired:'err',pending:'warn',draft:'mut',postponed:'warn',suspended:'err',rejected:'err',disabled:'err',canceled:'err',missed:'err',new:'warn',read:'mut',archived:'mut'};
  var label={active:'نشط',pending:'بانتظار الموافقة',suspended:'موقوف',rejected:'مرفوض',disabled:'معطّل',draft:'مسودة',published:'منشور',approved:'مقبول',confirmed:'مؤكد',completed:'مكتمل',scheduled:'مجدولة',postponed:'مؤجلة',canceled:'ملغاة',missed:'لم تُنفّذ',in_progress:'جارٍ',submitted:'بانتظار التصحيح',graded:'مصححة',expired:'منتهية',new:'جديد',read:'مقروء',archived:'مؤرشف',handled:'تم',failed:'فاشل',present:'حاضر',absent:'غائب',late:'متأخر',excused:'بعذر'};
  return '<span class="pill '+(map[st]||'mut')+'">'+esc(label[st]||st||'')+'</span>';
}
function modal(title,bodyHtml,onMount){
  var root=$('#modalRoot');
  root.innerHTML='<div class="modal-bg"><div class="modal"><h3>'+esc(title)+'</h3><div id="modalBody">'+bodyHtml+'</div></div></div>';
  var bg=root.firstElementChild;
  bg.addEventListener('click',function(e){ if(e.target===bg) closeModal(); });
  if(onMount) onMount($('#modalBody'));
}
function closeModal(){ $('#modalRoot').innerHTML=''; }
function fieldHtml(f,val){
  var v=val===undefined||val===null?'':val;
  var label='<label>'+esc(f.label)+(f.required?' *':'')+'</label>';
  var hint=f.hint?'<span class="hint">'+esc(f.hint)+'</span>':'';
  if(f.type==='textarea') return '<div class="field'+(f.full?' full':'')+'">'+label+'<textarea name="'+f.name+'"'+(f.required?' required':'')+'>'+esc(v)+'</textarea>'+hint+'</div>';
  if(f.type==='select'){ var opts=(f.options||[]).map(function(o){ var ov=typeof o==='string'?o:o.value; var ol=typeof o==='string'?o:o.label; return '<option value="'+esc(ov)+'"'+(String(v)===String(ov)?' selected':'')+'>'+esc(ol)+'</option>'; }).join(''); return '<div class="field'+(f.full?' full':'')+'">'+label+'<select name="'+f.name+'"'+(f.required?' required':'')+'>'+(f.empty?'<option value="">'+esc(f.empty)+'</option>':'')+opts+'</select>'+hint+'</div>'; }
  if(f.type==='checkbox') return '<div class="field'+(f.full?' full':'')+'"><label style="display:flex;gap:.5rem;align-items:center"><input type="checkbox" name="'+f.name+'"'+(v===1||v==='1'||v===true?' checked':'')+' style="width:auto"> '+esc(f.label)+'</label>'+hint+'</div>';
  return '<div class="field'+(f.full?' full':'')+'">'+label+'<input name="'+f.name+'" type="'+(f.type||'text')+'" value="'+esc(v)+'"'+(f.required?' required':'')+(f.placeholder?' placeholder="'+esc(f.placeholder)+'"':'')+'>'+hint+'</div>';
}
function formHtml(fields,values){
  return '<div class="form-grid">'+fields.map(function(f){ return fieldHtml(f,values?values[f.name]:''); }).join('')+'</div>';
}
function readForm(root,fields){
  var out={};
  fields.forEach(function(f){
    var el=root.querySelector('[name="'+f.name+'"]');
    if(!el) return;
    if(f.type==='checkbox') out[f.name]=el.checked?1:0;
    else out[f.name]=el.value;
  });
  return out;
}
function confirmAction(text,cb){
  modal('تأكيد', '<p>'+esc(text)+'</p><div class="modal-actions"><button class="btn ghost" id="cNo">إلغاء</button><button class="btn danger" id="cYes">تأكيد</button></div>', function(root){
    root.querySelector('#cNo').onclick=closeModal;
    root.querySelector('#cYes').onclick=function(){ closeModal(); cb(); };
  });
}

var ICONS={
 dashboard:'<path d="M4 13h6V4H4v9zM14 20h6v-9h-6v9zM4 20h6v-3H4v3zM14 7h6V4h-6v3z"/>',
 users:'<circle cx="9" cy="8" r="3"/><path d="M3.5 20a5.5 5.5 0 0111 0"/><path d="M16 5.2a3 3 0 010 5.6"/><path d="M17.5 20a5.6 5.6 0 00-2-4.3"/>',
 shield:'<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
 inbox:'<path d="M3 12h5l2 3h4l2-3h5"/><path d="M4 12l2-7h12l2 7v7H4v-7z"/>',
 key:'<circle cx="8" cy="12" r="4"/><path d="M12 12h9M17 12v3M20 12v2"/>',
 file:'<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4M9 12h6M9 16h6"/>',
 video:'<rect x="3" y="6" width="13" height="12" rx="2"/><path d="M16 11l5-3v8l-5-3z"/>',
 mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
 settings:'<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
 database:'<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v12c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12c0 1.7 3.1 3 7 3s7-1.3 7-3"/>',
 clock:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
 list:'<path d="M8 7h12M8 12h12M8 17h12"/><circle cx="4" cy="7" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="17" r="1"/>',
 book:'<path d="M4 5.5A2.5 2.5 0 016.5 3H20v15H6.5A2.5 2.5 0 004 20.5V5.5z"/><path d="M20 18v3H6.5"/>',
 wallet:'<rect x="3" y="6" width="18" height="13" rx="2"/><path d="M3 10h18"/><circle cx="17" cy="14" r="1.4"/>',
 calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>',
 chart:'<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="10" width="3" height="7"/>',
 robot:'<rect x="4" y="8" width="16" height="11" rx="3"/><circle cx="9" cy="13" r="1.3"/><circle cx="15" cy="13" r="1.3"/><path d="M12 8V5M9 19h6"/>',
 report:'<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/>'
};
function svgIcon(n){ var p=ICONS[n]||ICONS.book; return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>'; }

var NAV=[
  {group:'الرئيسية',items:[{k:'dashboard',t:'لوحة المعلومات',p:'dashboard.view',ic:'dashboard'}]},
  {group:'المستخدمون',items:[
    {k:'users',t:'المستخدمون',p:'users.view',ic:'users'},
    {k:'roles',t:'الأدوار',p:'roles.view',ic:'shield'},
    {k:'teacher-requests',t:'طلبات المدرسين',p:'teachers.view',ic:'inbox'},
    {k:'reset-requests',t:'استعادة الحساب',p:'users.view',ic:'key'}
  ]},
  {group:'المحتوى',items:[
    {k:'content',t:'المحتوى العام',p:'content.view',ic:'file'},
    {k:'media-providers',t:'الوسائط والروابط',p:'media.view',ic:'video'},
    {k:'messages',t:'الرسائل',p:'content.view',ic:'mail'}
  ]},
  {group:'النظام',items:[
    {k:'settings',t:'الإعدادات',p:'settings.view',ic:'settings'},
    {k:'storage',t:'التخزين',p:'settings.view',ic:'database'},
    {k:'usage',t:'الاستخدام والحدود',p:'usage.manage',ic:'clock'},
    {k:'logs',t:'سجل النشاط',p:'logs.view',ic:'list'}
  ]},
  {group:'التعليم',items:[
    {k:'courses',t:'الكورسات',p:'courses.view',ic:'book'},
    {k:'subscriptions',t:'الاشتراكات',p:'subscriptions.view',ic:'wallet'},
    {k:'payments',t:'المدفوعات',p:'payments.view',ic:'chart'},
    {k:'finance',t:'الأرباح والمستحقات',p:'finance.view',ic:'chart'},
    {k:'schedules',t:'الجداول',p:'schedules.view',ic:'calendar'},
    {k:'sessions',t:'الحصص',p:'sessions.view',ic:'clock'},
    {k:'bookings',t:'حجوزات الحصص',p:'schedules.view',ic:'inbox'},
    {k:'change-requests',t:'طلبات تعديل الحصص',p:'schedules.view',ic:'list'},
    {k:'reports',t:'التقارير',p:'reports.view',ic:'report'}
  ]},
  {group:'التعلّم والتقييم',items:[
    {k:'exams',t:'الامتحانات',p:'exams.view',ic:'file'},
    {k:'questions',t:'بنك الأسئلة',p:'questions.manage',ic:'list'},
    {k:'grading',t:'التصحيح والنتائج',p:'exams.view',ic:'inbox'},
    {k:'study-plans',t:'خطط المذاكرة',p:'plans.manage',ic:'calendar'},
    {k:'placements',t:'اختبارات تحديد المستوى',p:'exams.view',ic:'chart'},
    {k:'analytics',t:'تحليل الأداء',p:'analytics.view',ic:'chart'},
    {k:'assistant',t:'المساعد الذكي',p:'assistant.use',ic:'robot'},
    {k:'reviews',t:'المراجعة الذكية',p:'reviews.manage',ic:'chart'},
    {k:'upload-files',t:'ملفات الرفع',p:'files.view',ic:'file'}
  ]}
];
var PHASE_INFO={
  'phase-courses':{t:'الكورسات',n:2,items:['إضافة كورس ورفع الدروس','روابط الفيديو والصور','حالة النشر وموافقة الإدارة','ترتيب الدروس وإتاحتها']},
  'phase-subs':{t:'الاشتراكات',n:2,items:['طلب اشتراك من الطالب','وسائل الدفع اليدوية','مراجعة إثبات الدفع','تفعيل الاشتراك بعد الموافقة']},
  'phase-finance':{t:'الأرباح',n:3,items:['نسبة الأكاديمية ونسبة المدرس','تسجيل النسب وقت كل عملية','مستحقات المدرسين والتسويات']},
  'phase-sessions':{t:'الجداول والحصص',n:3,items:['إنشاء حصص وتكرار أسبوعي','حجز الطلاب ومنع التعارض','الحضور والغياب']},
  'phase-exams':{t:'الامتحانات',n:4,items:['أنواع الأسئلة والصور','التصحيح التفاعلي بالأخضر والأحمر','توقيت عرض الإجابات','نتائج الامتحانات']},
  'phase-plans':{t:'خطط المذاكرة',n:4,items:['خطة أسبوعية بالدروس والتدريبات','متابعة إنجاز الطالب','اختبارات تحديد المستوى']},
  'phase-analytics':{t:'تحليل الأداء',n:4,items:['نسب الإجابات الصحيحة والخطأ','أصعب الموضوعات','تطور الطالب','المراجعة الذكية']},
  'phase-assistant':{t:'المساعد الذكي',n:5,items:['مساعد المدير والمدرس والطالب','كل مخرجات المساعد مسودة تحتاج اعتماد','حدود استخدام موحدة']},
  'phase-reports':{t:'مركز التقارير الكامل',n:6,items:['تقارير الطلاب والمدرسين والكورسات','تقارير مالية وحضور','تصدير CSV']}
};
function renderNav(active){
  var html='';
  NAV.forEach(function(g){
    var items=g.items.filter(function(it){ return has(it.p); });
    if(!items.length) return;
    html+='<div class="group">'+esc(g.group)+'</div>';
    items.forEach(function(it){
      html+='<a href="#/'+it.k+'" class="'+(active===it.k?'active':'')+'"><span style="display:flex">'+svgIcon(it.ic)+'</span> '+esc(it.t)+(it.phase?' <span class="pill mut" style="margin-inline-start:auto;font-size:.66rem">م'+it.phase+'</span>':'')+'</a>';
    });
  });
  $('#nav').innerHTML=html;
}
var VIEWS={};
function setTitle(t){ $('#pageTitle').textContent=t; }
async function render(){
  var hash=location.hash.replace(/^#\\/?/,'')||'dashboard';
  var parts=hash.split('/');
  var key=parts[0];
  renderNav(key);
  var view=$('#view');
  view.innerHTML='<div class="loading">جارٍ التحميل…</div>';
  try{
    if(VIEWS[key]) await VIEWS[key](view,parts.slice(1));
    else if(PHASE_INFO[key]) view.innerHTML='<div class="panel"><h3>'+esc(PHASE_INFO[key].t)+'</h3><div class="alert info">هذا القسم من المرحلة '+PHASE_INFO[key].n+' ولم يُبنَ بعد. المرحلة الأولى تشمل قاعدة البيانات والخادم والدخول والصلاحيات ولوحة التحكم والموقع العام.</div><ul>'+PHASE_INFO[key].items.map(function(i){return '<li>'+esc(i)+'</li>';}).join('')+'</ul></div>';
    else view.innerHTML='<div class="panel"><p>القسم غير موجود.</p></div>';
  }catch(e){
    view.innerHTML='<div class="panel"><div class="alert err">تعذر تحميل القسم: '+esc(e.message||e)+'</div></div>';
  }
  setTitle((function(){ var t='لوحة التحكم'; NAV.forEach(function(g){ g.items.forEach(function(it){ if(it.k===key) t=it.t; }); }); return t; })());
}
window.addEventListener('hashchange',render);
$('#logoutBtn').onclick=async function(){ await api('/api/auth/logout','POST',{}); location.href='/'; };
window.__ACAD_ADMIN__={api:api,esc:esc,toast:toast,modal:modal,closeModal:closeModal,formHtml:formHtml,readForm:readForm,confirmAction:confirmAction,statusPill:statusPill,fmtDate:fmtDate,money:money,has:has,arCount:arCount,VIEWS:VIEWS,render:render,svgIcon:svgIcon,$:$};
})();
`;
const ADMIN_JS_PART2A = `
(function(){
var H=window.__ACAD_ADMIN__; var api=H.api, esc=H.esc, toast=H.toast, modal=H.modal, closeModal=H.closeModal, formHtml=H.formHtml, readForm=H.readForm, confirmAction=H.confirmAction, statusPill=H.statusPill, fmtDate=H.fmtDate, money=H.money, has=H.has, VIEWS=H.VIEWS;
function kpi(label,value,sub){ return '<div class="kpi"><span>'+esc(label)+'</span><b>'+esc(value)+'</b>'+(sub?'<span>'+esc(sub)+'</span>':'')+'</div>'; }
VIEWS.dashboard=async function(view){
  var r=await api('/api/admin/stats');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error||'تعذر التحميل')+'</div></div>'; return; }
  var s=r.data.stats, chart=r.data.chart||[], recent=r.data.recent_activity||[];
  var max=Math.max.apply(null,chart.map(function(c){return c.count;}).concat([1]));
  var bars=chart.map(function(c){ return '<div title="'+esc(c.day)+': '+c.count+'" style="height:'+Math.max(3,Math.round(c.count/max*100))+'%"></div>'; }).join('');
  view.innerHTML='<div class="kpis">'+
    kpi('إجمالي الطلاب',s.total_students)+kpi('طلاب نشطون',s.active_students)+kpi('المدرسون',s.total_teachers)+kpi('طلبات مدرسين معلقة',s.pending_teachers)+
    kpi('الكورسات',s.courses,'منشور: '+s.published_courses)+kpi('الدروس',s.lessons)+kpi('اشتراكات جديدة هذا الشهر',s.new_subscriptions,'معلقة: '+s.pending_subscriptions)+
    kpi('إجمالي المدفوعات',money(s.payments_total_cents))+kpi('إيرادات الشهر',money(s.revenue_month_cents))+kpi('مستحقات المدرسين',money(s.teacher_dues_cents))+
    kpi('حصص قادمة',s.upcoming_sessions)+kpi('امتحانات نشطة',s.active_exams)+kpi('متوسط النتائج',s.avg_result_percent+'%')+
    kpi('طلبات دفع معلقة',s.pending_payments)+kpi('رسائل جديدة',s.new_messages)+kpi('طلبات استعادة',s.reset_requests)+
    '</div>'+
    '<div class="panel" style="margin-top:1rem"><h3>تسجيلات الطلاب آخر 14 يومًا</h3><div class="spark">'+bars+'</div><p class="hint" style="margin:.5rem 0 0">إجمالي هذه الفترة: '+chart.reduce(function(a,c){return a+c.count;},0)+' تسجيل</p></div>'+
    '<div class="panel"><h3>آخر العمليات</h3>'+(recent.length?'<div class="table-wrap"><table><thead><tr><th>الوقت</th><th>المنفّذ</th><th>العملية</th><th>العنصر</th></tr></thead><tbody>'+recent.map(function(a){return '<tr><td>'+esc(fmtDate(a.created_at))+'</td><td>'+esc(a.actor_name||'')+' <span class="pill mut">'+esc(a.actor_role||'')+'</span></td><td>'+esc(a.action)+'</td><td>'+esc(a.entity_type||'—')+'</td></tr>';}).join('')+'</tbody></table></div>':'<p class="muted">لا يوجد نشاط بعد.</p>')+'</div>';
};
var userState={q:'',role:'',status:'',page:1};
VIEWS.users=async function(view,args){
  if(args && args.length && args[0]) return VIEWS.userDetail(view,args);
  var qs='?page='+userState.page+'&q='+encodeURIComponent(userState.q)+'&role='+encodeURIComponent(userState.role)+'&status='+encodeURIComponent(userState.status);
  var r=await api('/api/admin/users'+qs);
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var roles=await api('/api/admin/roles');
  var roleOpts=(roles.data.roles||[]).map(function(x){ return {value:x.role_key,label:x.name_ar}; });
  view.innerHTML='<div class="panel"><div class="toolbar">'+
    '<input id="uq" placeholder="بحث بالاسم أو البريد أو الهاتف" value="'+esc(userState.q)+'" style="min-width:240px">'+
    '<select id="urole"><option value="">كل الأدوار</option>'+roleOpts.map(function(o){return '<option value="'+esc(o.value)+'"'+(userState.role===o.value?' selected':'')+'>'+esc(o.label)+'</option>';}).join('')+'</select>'+
    '<select id="ustatus"><option value="">كل الحالات</option>'+['active','pending','suspended','rejected','disabled'].map(function(x){return '<option value="'+x+'"'+(userState.status===x?' selected':'')+'>'+statusPill(x)+'</option>';}).join('')+'</select>'+
    '<button class="btn sm" id="usearch">بحث</button>'+
    (has('users.manage')?'<button class="btn sm soft" id="uadd" style="margin-inline-start:auto">+ مستخدم جديد</button>':'')+
    '</div>'+
    '<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>البريد</th><th>الدور</th><th>الحالة</th><th>آخر دخول</th><th>إجراءات</th></tr></thead><tbody>'+
    (r.data.users.length?r.data.users.map(function(u){
      return '<tr><td><a href="#/users/'+esc(u.id)+'">'+esc(u.full_name)+'</a>'+(u.must_change_password?' <span class="pill warn">كلمة مرور مؤقتة</span>':'')+'</td><td>'+esc(u.email)+'</td><td>'+esc(u.role_name)+'</td><td>'+statusPill(u.status)+'</td><td>'+esc(fmtDate(u.last_login_at))+'</td><td><a class="btn sm ghost" href="#/users/'+esc(u.id)+'">ملف</a></td></tr>';
    }).join(''):'<tr><td colspan="6" class="muted" style="text-align:center;padding:1.4rem">لا يوجد مستخدمون مطابقون</td></tr>')+
    '</tbody></table></div>'+
    '<div class="pager"><button class="btn ghost sm" id="uprev"'+(r.data.page<=1?' disabled':'')+'>السابق</button><span>صفحة '+r.data.page+' — إجمالي '+r.data.total+'</span><button class="btn ghost sm" id="unext"'+(r.data.page*20>=r.data.total?' disabled':'')+'>التالي</button></div></div>';
  view.querySelector('#usearch').onclick=function(){ userState.q=view.querySelector('#uq').value; userState.role=view.querySelector('#urole').value; userState.status=view.querySelector('#ustatus').value; userState.page=1; VIEWS.users(view); };
  view.querySelector('#uprev').onclick=function(){ if(userState.page>1){ userState.page--; VIEWS.users(view); } };
  view.querySelector('#unext').onclick=function(){ userState.page++; VIEWS.users(view); };
  var addBtn=view.querySelector('#uadd');
  if(addBtn) addBtn.onclick=function(){
    var fields=[
      {name:'full_name',label:'الاسم الكامل',required:true},
      {name:'email',label:'البريد الإلكتروني',type:'email',required:true},
      {name:'phone',label:'الهاتف'},
      {name:'role_key',label:'الدور',type:'select',options:roleOpts,required:true},
      {name:'status',label:'الحالة',type:'select',options:[{value:'active',label:'نشط'},{value:'pending',label:'بانتظار الموافقة'},{value:'suspended',label:'موقوف'}],required:true},
      {name:'password',label:'كلمة المرور (اتركها فارغة لتوليد مؤقتة)',hint:'إن تركتها فارغة ستظهر كلمة مرور مؤقتة مرة واحدة'}
    ];
    modal('إضافة مستخدم', formHtml(fields)+'<div id="mMsg" style="margin-top:.6rem"></div><div class="modal-actions"><button class="btn ghost" id="mCancel">إلغاء</button><button class="btn" id="mSave">حفظ</button></div>', function(root){
      root.querySelector('#mCancel').onclick=closeModal;
      root.querySelector('#mSave').onclick=async function(){
        var body=readForm(root,fields);
        var res=await api('/api/admin/users','POST',body);
        var msg=root.querySelector('#mMsg');
        if(res.data.ok){ if(res.data.temp_password){ msg.className='alert ok'; msg.textContent='تم الإنشاء. كلمة المرور المؤقتة: '+res.data.temp_password; toast('تم إنشاء المستخدم'); setTimeout(function(){ closeModal(); VIEWS.users(view); },4000); } else { toast('تم إنشاء المستخدم'); closeModal(); VIEWS.users(view); } }
        else { msg.className='alert err'; msg.textContent=res.data.error||'فشل'; }
      };
    });
  };
};
VIEWS['users']=VIEWS.users;
VIEWS.userDetail=async function(view,args){
  var id=args[0];
  var r=await api('/api/admin/users/'+id);
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var u=r.data.user;
  var roles=await api('/api/admin/roles');
  var perms=roles.data.permissions||[];
  var overrides={};
  (r.data.permission_overrides||[]).forEach(function(o){ overrides[o.k]=o.effect; });
  var roleSet={}; (r.data.role_permissions||[]).forEach(function(k){ roleSet[k]=true; });
  view.innerHTML='<div class="panel"><div class="toolbar"><a class="btn ghost sm" href="#/users">→ رجوع</a><h3 style="margin:0">ملف: '+esc(u.full_name)+'</h3><span style="margin-inline-start:auto">'+statusPill(u.status)+'</span></div>'+
  '<div class="form-grid">'+
    '<div><b>البريد</b><div class="muted">'+esc(u.email)+'</div></div>'+
    '<div><b>اسم المستخدم</b><div class="muted">'+esc(u.username||'—')+'</div></div>'+
    '<div><b>الهاتف</b><div class="muted">'+esc(u.phone||'—')+'</div></div>'+
    '<div><b>الدور</b><div class="muted">'+esc(u.role_name)+'</div></div>'+
    '<div><b>تاريخ التسجيل</b><div class="muted">'+esc(fmtDate(u.created_at))+'</div></div>'+
    '<div><b>آخر دخول</b><div class="muted">'+esc(fmtDate(u.last_login_at))+'</div></div>'+
    '<div><b>آخر تغيير لكلمة المرور</b><div class="muted">'+esc(fmtDate(u.password_changed_at))+'</div></div>'+
    '<div><b>كلمة مرور مؤقتة</b><div class="muted">'+(u.must_change_password?'نعم — يجب تغييرها':'لا')+'</div></div>'+
    (r.data.student_profile?'<div><b>رقم الطالب</b><div class="muted">'+esc(r.data.student_profile.student_code||'')+'</div></div><div><b>الصف</b><div class="muted">'+esc(r.data.student_profile.grade_name||'—')+'</div></div>':'')+
    (r.data.teacher_profile?'<div><b>التخصص</b><div class="muted">'+esc(r.data.teacher_profile.specialization||'')+'</div></div><div><b>نسبة المدرس</b><div class="muted">'+esc(r.data.teacher_profile.teacher_share_percent)+'%</div></div>':'')+
  '</div></div>'+
  (has('users.manage')?'<div class="panel"><h3>تعديل البيانات</h3><div id="editBox">'+formHtml([
      {name:'full_name',label:'الاسم الكامل',required:true},
      {name:'email',label:'البريد الإلكتروني',type:'email',required:true},
      {name:'phone',label:'الهاتف'},
      {name:'username',label:'اسم المستخدم'},
      {name:'status',label:'الحالة',type:'select',options:[{value:'active',label:'نشط'},{value:'pending',label:'بانتظار الموافقة'},{value:'suspended',label:'موقوف'},{value:'disabled',label:'معطّل'}],required:true},
      {name:'role_key',label:'الدور',type:'select',options:(roles.data.roles||[]).map(function(x){return {value:x.role_key,label:x.name_ar};}),required:true}
    ],{full_name:u.full_name,email:u.email,phone:u.phone,username:u.username,status:u.status,role_key:u.role_key})+'<div id="editMsg" style="margin-top:.6rem"></div><div style="display:flex;gap:.5rem;margin-top:.8rem;flex-wrap:wrap"><button class="btn" id="saveUser">حفظ التعديلات</button><button class="btn soft" id="resetPw">إعادة تعيين كلمة المرور</button><button class="btn danger" id="delUser">حذف المستخدم</button></div></div></div>':'')+
  '<div class="panel"><h3>الصلاحيات الفعلية</h3><p class="hint">صلاحيات الدور محددة من صفحة الأدوار. هنا يمكن منح أو منع صلاحية لهذا المستخدم فقط (المنع يتغلب على السماح).</p>'+
  '<div class="perm-grid">'+perms.map(function(p){
      var ov=overrides[p.permission_key]||'';
      var fromRole=roleSet[p.permission_key]?' ✓ من الدور':'';
      return '<label title="'+esc(p.group_key)+'"><input type="checkbox" data-perm="'+esc(p.permission_key)+'"'+(ov==='allow'||(!ov&&roleSet[p.permission_key])?' checked':'')+' '+(has('roles.manage')?'':'disabled')+'> '+esc(p.name_ar)+'<span class="muted" style="font-size:.72rem">'+fromRole+'</span></label>';
    }).join('')+'</div>'+
    '<div style="margin-top:.7rem"><label class="hint">لتغيير صلاحية واحدة: حدد المربع ثم اضغط حفظ (سيُسجَّل كسماح أو منع صريح).</label></div>'+
    '<button class="btn sm" id="savePerms" style="margin-top:.5rem"'+(has('roles.manage')?'':' disabled')+'>حفظ الصلاحيات</button></div>'+
  '<div class="panel"><h3>آخر نشاط</h3>'+(r.data.activity.length?'<div class="table-wrap"><table><tbody>'+r.data.activity.map(function(a){return '<tr><td>'+esc(a.action)+'</td><td class="muted">'+esc(fmtDate(a.created_at))+'</td></tr>';}).join('')+'</tbody></table></div>':'<p class="muted">لا نشاط مسجل.</p>')+'</div>';
  var saveBtn=view.querySelector('#saveUser');
  if(saveBtn) saveBtn.onclick=async function(){
    var box=view.querySelector('#editBox');
    var fields=['full_name','email','phone','username','status','role_key'].map(function(n){return {name:n};});
    var res=await api('/api/admin/users/'+id,'PATCH',readForm(box,fields));
    var msg=view.querySelector('#editMsg');
    if(res.data.ok){ toast('تم التحديث'); VIEWS.userDetail(view,args); } else { msg.className='alert err'; msg.textContent=res.data.error; }
  };
  var resetBtn=view.querySelector('#resetPw');
  if(resetBtn) resetBtn.onclick=function(){
    confirmAction('سيتم تعيين كلمة مرور مؤقتة وإلغاء كل جلسات المستخدم. متابعة؟', async function(){
      var res=await api('/api/admin/users/'+id+'/reset-password','POST',{});
      if(res.data.ok){ modal('كلمة المرور المؤقتة','<div class="alert ok">كلمة المرور المؤقتة: <b>'+esc(res.data.temp_password)+'</b></div><p class="hint">اعرضها للمستخدم مرة واحدة فقط. لن تظهر مرة أخرى، وسيُطلب منه تغييرها عند أول دخول.</p><div class="modal-actions"><button class="btn" onclick="window.__ACAD_ADMIN__.closeModal()">تم</button></div>'); }
      else toast(res.data.error,false);
    });
  };
  var delBtn=view.querySelector('#delUser');
  if(delBtn) delBtn.onclick=function(){
    confirmAction('حذف المستخدم نهائيًا؟ لا يمكن التراجع.', async function(){
      var res=await api('/api/admin/users/'+id,'DELETE');
      if(res.data.ok){ toast('تم الحذف'); location.hash='#/users'; } else toast(res.data.error,false);
    });
  };
  var savePerms=view.querySelector('#savePerms');
  if(savePerms) savePerms.onclick=async function(){
    var items=[];
    view.querySelectorAll('[data-perm]').forEach(function(cb){
      var key=cb.getAttribute('data-perm');
      var wasRole=!!roleSet[key];
      if(cb.checked && !wasRole) items.push({key:key,effect:'allow'});
      if(!cb.checked && wasRole) items.push({key:key,effect:'deny'});
    });
    var res=await api('/api/admin/users/'+id+'/permissions','POST',{overrides:items});
    if(res.data.ok){ toast('تم حفظ الصلاحيات'); VIEWS.userDetail(view,args); } else toast(res.data.error,false);
  };
};
VIEWS.roles=async function(view){
  var r=await api('/api/admin/roles');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var roles=r.data.roles||[], perms=r.data.permissions||[], matrix=r.data.matrix||[];
  var byRole={};
  matrix.forEach(function(m){ (byRole[m.role_id]=byRole[m.role_id]||{})[m.permission_id]=true; });
  var groups={};
  perms.forEach(function(p){ (groups[p.group_key]=groups[p.group_key]||[]).push(p); });
  var html='<div class="panel"><div class="toolbar"><h3 style="margin:0">الأدوار</h3>'+(has('roles.manage')?'<button class="btn sm soft" id="addRole" style="margin-inline-start:auto">+ دور جديد</button>':'')+'</div><div class="table-wrap"><table><thead><tr><th>الدور</th><th>المفتاح</th><th>المستخدمون</th><th>الصلاحيات</th><th>إجراءات</th></tr></thead><tbody>'+
  roles.map(function(x){ return '<tr><td>'+esc(x.name_ar)+(x.is_system?' <span class="pill mut">أساسي</span>':'')+'</td><td>'+esc(x.role_key)+'</td><td>'+x.users_count+'</td><td>'+x.perms_count+'</td><td><button class="btn sm ghost" data-edit="'+esc(x.id)+'">صلاحيات</button>'+(x.is_system?'':' <button class="btn sm danger" data-del="'+esc(x.id)+'">حذف</button>')+'</td></tr>'; }).join('')+'</tbody></table></div></div>';
  html+='<div class="panel" id="permPanel" hidden><h3>مصفوفة الصلاحيات</h3><div id="permInner"></div></div>';
  view.innerHTML=html;
  var addBtn=view.querySelector('#addRole');
  if(addBtn) addBtn.onclick=function(){
    var fields=[{name:'name_ar',label:'اسم الدور',required:true},{name:'role_key',label:'المفتاح (حروف إنجليزية صغيرة)',required:true},{name:'description',label:'وصف',type:'textarea'}];
    modal('دور جديد', formHtml(fields)+'<div id="mMsg" style="margin-top:.5rem"></div><div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إلغاء</button><button class="btn" id="mSave">حفظ</button></div>', function(root){
      root.querySelector('#mSave').onclick=async function(){
        var res=await api('/api/admin/roles','POST',readForm(root,fields));
        if(res.data.ok){ toast('تم إنشاء الدور'); closeModal(); VIEWS.roles(view); } else { var m=root.querySelector('#mMsg'); m.className='alert err'; m.textContent=res.data.error; }
      };
    });
  };
  view.querySelectorAll('[data-edit]').forEach(function(btn){
    btn.onclick=function(){
      var roleId=btn.getAttribute('data-edit');
      var role=roles.filter(function(x){return x.id===roleId;})[0];
      var panel=view.querySelector('#permPanel'); panel.hidden=false;
      var set=byRole[roleId]||{};
      var inner=view.querySelector('#permInner');
      var isAdmin=role.role_key==='admin';
      inner.innerHTML='<p><b>'+esc(role.name_ar)+'</b>'+(isAdmin?' — دور المدير يملك كل الصلاحيات دائمًا.':'')+'</p>'+
        Object.keys(groups).map(function(g){
          return '<div style="margin-bottom:.6rem"><div class="chip" style="margin-bottom:.3rem">'+esc(g)+'</div><div class="perm-grid">'+groups[g].map(function(p){
            return '<label><input type="checkbox" data-p="'+esc(p.permission_key)+'"'+(isAdmin||set[p.id]?' checked':'')+' '+(isAdmin?'disabled':'')+'> '+esc(p.name_ar)+'</label>';
          }).join('')+'</div></div>';
        }).join('')+
        (isAdmin?'':'<button class="btn sm" id="saveRolePerms">حفظ صلاحيات الدور</button>');
      var save=inner.querySelector('#saveRolePerms');
      if(save) save.onclick=async function(){
        var keys=[]; inner.querySelectorAll('[data-p]').forEach(function(cb){ if(cb.checked) keys.push(cb.getAttribute('data-p')); });
        var res=await api('/api/admin/roles/'+roleId+'/permissions','POST',{permissions:keys});
        if(res.data.ok){ toast('تم الحفظ'); VIEWS.roles(view); } else toast(res.data.error,false);
      };
      panel.scrollIntoView({behavior:'smooth'});
    };
  });
  view.querySelectorAll('[data-del]').forEach(function(btn){
    btn.onclick=function(){ var id=btn.getAttribute('data-del'); confirmAction('حذف هذا الدور؟', async function(){ var res=await api('/api/admin/roles/'+id,'DELETE'); if(res.data.ok){ toast('تم الحذف'); VIEWS.roles(view); } else toast(res.data.error,false); }); };
  });
};
})();
`;
const ADMIN_JS_PART2B = `
(function(){
var H=window.__ACAD_ADMIN__; var api=H.api, esc=H.esc, toast=H.toast, modal=H.modal, closeModal=H.closeModal, formHtml=H.formHtml, readForm=H.readForm, confirmAction=H.confirmAction, statusPill=H.statusPill, fmtDate=H.fmtDate, money=H.money, has=H.has, VIEWS=H.VIEWS, svgIcon=H.svgIcon;
var LABELS={
  question:'السؤال',answer:'الإجابة',is_visible:'ظاهر',sort_order:'الترتيب',
  student_name:'اسم الطالب',grade_label:'الصف',body:'النص',avatar_url:'رابط الصورة',rating:'التقييم (1-5)',
  label:'النص الظاهر',href:'الرابط',
  slug:'المعرّف (slug)',title:'العنوان',body_html:'المحتوى (HTML)',meta_title:'عنوان SEO',meta_description:'وصف SEO',
  name:'الاسم',url:'الرابط',description:'الوصف',logo_url:'رابط الشعار',supported_types:'أنواع الملفات',status:'الحالة',
  account_ref:'الرقم أو الحساب',instructions:'التعليمات',icon_url:'رابط الأيقونة',
  name_ar:'الاسم بالعربية',level:'الترتيب الرقمي'
};
function fieldsFromMeta(meta){
  return Object.keys(meta).map(function(name){
    var def=meta[name];
    var f={name:name,label:LABELS[name]||name,required:!!def.required};
    if(def.type==='bool'){ f.type='checkbox'; }
    else if(def.type==='int'){ f.type='number'; }
    else if(def.type==='enum'){ f.type='select'; f.options=def.values; }
    else if(def.type==='url'){ f.type='text'; f.placeholder='https://...'; }
    else if((def.max||0)>400){ f.type='textarea'; f.full=true; }
    else f.type='text';
    return f;
  });
}
function entityTable(key,title,view){
  return (async function(){
    var r=await api('/api/admin/entities/'+key);
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var items=r.data.items||[]; var fields=fieldsFromMeta(r.data.fields||{});
    var cols=fields.filter(function(f){ return f.name!=='is_visible' && f.name!=='sort_order' && f.name!=='body_html'; }).slice(0,4);
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">'+esc(title)+'</h3><button class="btn sm soft" id="eAdd" style="margin-inline-start:auto">+ إضافة</button></div>'+
      '<div class="table-wrap"><table><thead><tr>'+cols.map(function(c){return '<th>'+esc(c.label)+'</th>';}).join('')+'<th>الترتيب</th><th>إجراءات</th></tr></thead><tbody>'+
      (items.length?items.map(function(it){
        return '<tr>'+cols.map(function(c){ var v=it[c.name]; if(c.type==='checkbox') v=v?'✓':''; return '<td>'+esc(String(v===null||v===undefined?'':v)).slice(0,90)+'</td>'; }).join('')+'<td>'+esc(it.sort_order||0)+'</td><td><button class="btn sm ghost" data-edit="'+esc(it.id)+'">تعديل</button> <button class="btn sm danger" data-del="'+esc(it.id)+'">حذف</button></td></tr>';
      }).join(''):'<tr><td colspan="'+(cols.length+2)+'" class="muted" style="text-align:center;padding:1.2rem">لا توجد عناصر</td></tr>')+
      '</tbody></table></div></div>';
    view.querySelector('#eAdd').onclick=function(){
      modal('إضافة — '+title, formHtml(fields)+'<div id="mMsg" style="margin-top:.5rem"></div><div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إلغاء</button><button class="btn" id="mSave">حفظ</button></div>', function(root){
        root.querySelector('#mSave').onclick=async function(){
          var res=await api('/api/admin/entities/'+key,'POST',readForm(root,fields));
          if(res.data.ok){ toast('تمت الإضافة'); closeModal(); entityTable(key,title,view); } else { var m=root.querySelector('#mMsg'); m.className='alert err'; m.textContent=res.data.error; }
        };
      });
    };
    view.querySelectorAll('[data-edit]').forEach(function(btn){
      btn.onclick=function(){
        var id=btn.getAttribute('data-edit');
        var item=items.filter(function(x){return x.id===id;})[0];
        modal('تعديل — '+title, formHtml(fields,item)+'<div id="mMsg" style="margin-top:.5rem"></div><div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إلغاء</button><button class="btn" id="mSave">حفظ</button></div>', function(root){
          root.querySelector('#mSave').onclick=async function(){
            var res=await api('/api/admin/entities/'+key+'/'+id,'PATCH',readForm(root,fields));
            if(res.data.ok){ toast('تم التحديث'); closeModal(); entityTable(key,title,view); } else { var m=root.querySelector('#mMsg'); m.className='alert err'; m.textContent=res.data.error; }
          };
        });
      };
    });
    view.querySelectorAll('[data-del]').forEach(function(btn){
      btn.onclick=function(){ var id=btn.getAttribute('data-del'); confirmAction('حذف هذا العنصر؟', async function(){ var res=await api('/api/admin/entities/'+key+'/'+id,'DELETE'); if(res.data.ok){ toast('تم الحذف'); entityTable(key,title,view); } else toast(res.data.error,false); }); };
    });
  })();
}
VIEWS['media-providers']=function(view){ return entityTable('media-providers','مواقع استضافة الوسائط',view); };
VIEWS['teacher-requests']=async function(view){
  var r=await api('/api/admin/teacher-requests?status=pending');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var list=r.data.requests||[];
  view.innerHTML='<div class="panel"><h3>طلبات انضمام المدرسين المعلقة</h3>'+(list.length?'<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>المادة</th><th>الهاتف</th><th>البريد</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>'+
    list.map(function(t){ return '<tr><td>'+esc(t.full_name)+'<div class="muted" style="font-size:.78rem">'+esc(t.specialization||'')+'</div></td><td>'+esc(t.subject_label||'')+'</td><td>'+esc(t.phone)+'</td><td>'+esc(t.email)+'</td><td>'+esc(fmtDate(t.created_at))+'</td><td><button class="btn sm" data-ok="'+esc(t.id)+'">قبول</button> <button class="btn sm danger" data-no="'+esc(t.id)+'">رفض</button></td></tr>'; }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">'+svgIcon('inbox')+'</div><p>لا توجد طلبات معلقة.</p></div>')+'</div>';
  view.querySelectorAll('[data-ok]').forEach(function(btn){
    btn.onclick=function(){ var id=btn.getAttribute('data-ok'); confirmAction('قبول الطلب وإنشاء حساب مدرس؟', async function(){ var res=await api('/api/admin/teacher-requests/'+id,'POST',{action:'approve'}); if(res.data.ok){ toast('تم قبول المدرس'); VIEWS['teacher-requests'](view); } else toast(res.data.error,false); }); };
  });
  view.querySelectorAll('[data-no]').forEach(function(btn){
    btn.onclick=function(){ var id=btn.getAttribute('data-no'); confirmAction('رفض الطلب؟', async function(){ var res=await api('/api/admin/teacher-requests/'+id,'POST',{action:'reject'}); if(res.data.ok){ toast('تم الرفض'); VIEWS['teacher-requests'](view); } else toast(res.data.error,false); }); };
  });
};
VIEWS['reset-requests']=async function(view){
  var r=await api('/api/admin/reset-requests');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var list=r.data.requests||[];
  view.innerHTML='<div class="panel"><h3>طلبات استعادة كلمة المرور</h3><p class="hint">لا يوجد إرسال بريد تلقائي. عيّن كلمة مرور مؤقتة وسلّمها للمستخدم بنفسك.</p>'+
  (list.length?'<div class="table-wrap"><table><thead><tr><th>المستخدم</th><th>البريد</th><th>ملاحظة</th><th>الحالة</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>'+
    list.map(function(t){ return '<tr><td>'+esc(t.full_name)+'</td><td>'+esc(t.email)+'</td><td>'+esc(t.note||'—')+'</td><td>'+statusPill(t.status)+'</td><td>'+esc(fmtDate(t.created_at))+'</td><td>'+(t.status==='pending'?'<button class="btn sm" data-ok="'+esc(t.id)+'">تعيين كلمة مرور</button> <button class="btn sm ghost" data-no="'+esc(t.id)+'">رفض</button>':'—')+'</td></tr>'; }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">'+svgIcon('key')+'</div><p>لا توجد طلبات.</p></div>')+'</div>';
  view.querySelectorAll('[data-ok]').forEach(function(btn){
    btn.onclick=async function(){
      var id=btn.getAttribute('data-ok');
      var res=await api('/api/admin/reset-requests/'+id,'POST',{action:'handle'});
      if(res.data.ok){ modal('كلمة مرور مؤقتة','<div class="alert ok">كلمة المرور المؤقتة: <b>'+esc(res.data.temp_password)+'</b></div><p class="hint">سلّمها للمستخدم، وسيُطلب منه تغييرها عند أول دخول.</p><div class="modal-actions"><button class="btn" onclick="window.__ACAD_ADMIN__.closeModal()">تم</button></div>'); VIEWS['reset-requests'](view); } else toast(res.data.error,false);
    };
  });
  view.querySelectorAll('[data-no]').forEach(function(btn){
    btn.onclick=async function(){ var id=btn.getAttribute('data-no'); var res=await api('/api/admin/reset-requests/'+id,'POST',{action:'reject'}); if(res.data.ok){ toast('تم الرفض'); VIEWS['reset-requests'](view); } else toast(res.data.error,false); };
  });
};
VIEWS.messages=async function(view){
  var r=await api('/api/admin/messages');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var list=r.data.messages||[];
  view.innerHTML='<div class="panel"><h3>رسائل نموذج التواصل</h3>'+(list.length?'<div class="table-wrap"><table><thead><tr><th>الاسم</th><th>التواصل</th><th>الرسالة</th><th>الحالة</th><th>التاريخ</th><th></th></tr></thead><tbody>'+
    list.map(function(m){ return '<tr><td>'+esc(m.name)+'</td><td>'+esc(m.email||'')+'<div class="muted" style="font-size:.78rem">'+esc(m.phone||'')+'</div></td><td style="max-width:340px">'+esc(m.message)+'</td><td>'+statusPill(m.status)+'</td><td>'+esc(fmtDate(m.created_at))+'</td><td>'+(m.status!=='archived'?'<button class="btn sm ghost" data-arch="'+esc(m.id)+'">أرشفة</button>':'')+'</td></tr>'; }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">'+svgIcon('mail')+'</div><p>لا توجد رسائل.</p></div>')+'</div>';
  view.querySelectorAll('[data-arch]').forEach(function(btn){ btn.onclick=async function(){ var id=btn.getAttribute('data-arch'); var res=await api('/api/admin/messages/'+id,'PATCH',{status:'archived'}); if(res.data.ok){ toast('تم'); VIEWS.messages(view); } else toast(res.data.error,false); }; });
};
VIEWS.content=async function(view){
  var r=await api('/api/admin/content');
  var st=await api('/api/admin/settings');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var s=st.data.settings||{};
  var tabs=['هوية الموقع','الأقسام','الأسئلة الشائعة','آراء الطلاب','القائمة','الصفحات'];
  view.innerHTML='<div class="panel"><div class="toolbar" id="ctabs">'+tabs.map(function(t,i){return '<button class="btn sm '+(i===0?'':'ghost')+'" data-tab="'+i+'">'+esc(t)+'</button>';}).join('')+'</div><div id="cbody"></div></div>';
  var bodies=[];
  bodies[0]=function(){
    var fields=[
      {name:'academy_name',label:'اسم الأكاديمية',required:true},
      {name:'academy_tagline',label:'الجملة التعريفية'},
      {name:'logo_url',label:'رابط الشعار',placeholder:'https://...'},
      {name:'favicon_url',label:'رابط أيقونة الموقع'},
      {name:'hero_title',label:'عنوان القسم الرئيسي',full:true},
      {name:'hero_subtitle',label:'وصف القسم الرئيسي',type:'textarea',full:true},
      {name:'hero_image_url',label:'رابط صورة القسم الرئيسي'},
      {name:'hero_cta_primary',label:'زر رئيسي'},
      {name:'hero_cta_secondary',label:'زر ثانوي'},
      {name:'color_primary',label:'اللون الأساسي',placeholder:'#4C1D95'},
      {name:'color_primary_dark',label:'اللون الداكن',placeholder:'#2E1065'},
      {name:'color_accent',label:'لون التمييز',placeholder:'#A78BFA'},
      {name:'color_lavender',label:'لون اللافندر',placeholder:'#EDE9FE'},
      {name:'contact_phone',label:'هاتف التواصل'},
      {name:'contact_email',label:'بريد التواصل'},
      {name:'contact_whatsapp',label:'واتساب'},
      {name:'contact_address',label:'العنوان'},
      {name:'contact_hours',label:'مواعيد الرد'},
      {name:'facebook_url',label:'فيسبوك'},
      {name:'instagram_url',label:'إنستجرام'},
      {name:'youtube_url',label:'يوتيوب'},
      {name:'tiktok_url',label:'تيك توك'},
      {name:'telegram_url',label:'تيليجرام'},
      {name:'seo_title',label:'عنوان SEO',full:true},
      {name:'seo_description',label:'وصف SEO',type:'textarea',full:true},
      {name:'seo_keywords',label:'كلمات مفتاحية',full:true},
      {name:'footer_text',label:'نص الفوتر',full:true}
    ];
    return formHtml(fields,s)+'<div id="cMsg" style="margin-top:.6rem"></div><button class="btn" id="saveContent" style="margin-top:.6rem">حفظ هوية الموقع</button>';
  };
  bodies[1]=function(){
    return '<p class="hint">رتّب أقسام الصفحة الرئيسية وأظهر أو أخفِ أي قسم. الحفظ فوري.</p><div class="table-wrap"><table><thead><tr><th>القسم</th><th>العنوان</th><th>ظاهر</th><th>الترتيب</th></tr></thead><tbody>'+
      (r.data.sections||[]).map(function(x){ return '<tr><td>'+esc(x.section_key)+'</td><td><input data-sec-title="'+esc(x.section_key)+'" value="'+esc(x.title||'')+'" style="min-width:180px"></td><td><input type="checkbox" data-sec-vis="'+esc(x.section_key)+'"'+(x.is_visible?' checked':'')+' style="width:auto"></td><td><input type="number" data-sec-order="'+esc(x.section_key)+'" value="'+esc(x.sort_order)+'" style="width:80px"></td></tr>'; }).join('')+'</tbody></table></div><button class="btn" id="saveSections" style="margin-top:.7rem">حفظ الأقسام</button>';
  };
  bodies[2]=function(){ return '<div id="entFaq"></div>'; };
  bodies[3]=function(){ return '<div id="entTest"></div>'; };
  bodies[4]=function(){ return '<div id="entNav"></div>'; };
  bodies[5]=function(){ return '<div id="entPages"></div>'; };
  function showTab(i){
    view.querySelectorAll('#ctabs button').forEach(function(b,idx){ b.className='btn sm '+(idx===i?'':'ghost'); });
    var body=view.querySelector('#cbody');
    body.innerHTML=bodies[i]();
    if(i===0){
      body.querySelector('#saveContent').onclick=async function(){
        var fields=['academy_name','academy_tagline','logo_url','favicon_url','hero_title','hero_subtitle','hero_image_url','hero_cta_primary','hero_cta_secondary','color_primary','color_primary_dark','color_accent','color_lavender','contact_phone','contact_email','contact_whatsapp','contact_address','contact_hours','facebook_url','instagram_url','youtube_url','tiktok_url','telegram_url','seo_title','seo_description','seo_keywords','footer_text'];
        var payload={settings:{}};
        fields.forEach(function(f){ var el=body.querySelector('[name="'+f+'"]'); if(el) payload.settings[f]=el.value; });
        var res=await api('/api/admin/settings','PATCH',payload);
        var m=body.querySelector('#cMsg');
        if(res.data.ok){ m.className='alert ok'; m.textContent='تم الحفظ. حدّث الصفحة لرؤية الألوان الجديدة.'; toast('تم الحفظ'); } else { m.className='alert err'; m.textContent=res.data.error; }
      };
    }
    if(i===1){
      body.querySelector('#saveSections').onclick=async function(){
        var items=(r.data.sections||[]).map(function(x){
          return { section_key:x.section_key, title:body.querySelector('[data-sec-title="'+x.section_key+'"]').value, is_visible:body.querySelector('[data-sec-vis="'+x.section_key+'"]').checked, sort_order:body.querySelector('[data-sec-order="'+x.section_key+'"]').value };
        });
        var res=await api('/api/admin/content/sections','PATCH',{sections:items});
        if(res.data.ok) toast('تم حفظ الأقسام'); else toast(res.data.error,false);
      };
    }
    if(i===2) entityTable('faqs','الأسئلة الشائعة',body.querySelector('#entFaq'));
    if(i===3) entityTable('testimonials','آراء الطلاب',body.querySelector('#entTest'));
    if(i===4) entityTable('nav-links','روابط القائمة',body.querySelector('#entNav'));
    if(i===5) entityTable('site-pages','الصفحات',body.querySelector('#entPages'));
  }
  view.querySelectorAll('#ctabs button').forEach(function(b,i){ b.onclick=function(){ showTab(i); }; });
  showTab(0);
};
VIEWS.settings=async function(view){
  var r=await api('/api/admin/settings');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var s=r.data.settings||{};
  var fields=[
    {name:'academy_name',label:'اسم الأكاديمية',required:true},
    {name:'currency',label:'العملة'},
    {name:'registration_open',label:'فتح تسجيل الطلاب (1/0)'},
    {name:'teacher_registration_open',label:'فتح طلبات المدرسين (1/0)'},
    {name:'maintenance_mode',label:'وضع الصيانة (1/0)'},
    {name:'academy_percent',label:'نسبة الأكاديمية %'},
    {name:'teacher_percent',label:'نسبة المدرس %'}
  ];
  view.innerHTML='<div class="panel"><h3>إعدادات عامة</h3>'+formHtml(fields,s)+'<div id="sMsg" style="margin-top:.6rem"></div><button class="btn" id="saveSettings" style="margin-top:.6rem">حفظ</button></div>'+
  '<div class="panel"><h3>الصفوف الدراسية</h3><div id="entGrades"></div></div>'+
  '<div class="panel"><h3>المواد</h3><div id="entSubjects"></div></div>'+
  '<div class="panel"><h3>وسائل الدفع</h3><p class="hint">تُستخدم في المرحلة الثانية عند تفعيل الاشتراكات.</p><div id="entPay"></div></div>';
  view.querySelector('#saveSettings').onclick=async function(){
    var payload={settings:{}};
    fields.forEach(function(f){ var el=view.querySelector('[name="'+f.name+'"]'); if(el) payload.settings[f.name]=el.value; });
    var res=await api('/api/admin/settings','PATCH',payload);
    var m=view.querySelector('#sMsg');
    if(res.data.ok){ m.className='alert ok'; m.textContent='تم حفظ الإعدادات'; toast('تم الحفظ'); } else { m.className='alert err'; m.textContent=res.data.error; }
  };
  entityTable('grades','الصفوف',view.querySelector('#entGrades'));
  entityTable('subjects','المواد',view.querySelector('#entSubjects'));
  entityTable('payment-methods','وسائل الدفع',view.querySelector('#entPay'));
};
VIEWS.storage=async function(view){
  var r=await api('/api/admin/storage');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var st=r.data.storage;
  view.innerHTML='<div class="panel"><h3>حالة التخزين</h3>'+
  '<div class="alert '+(st.enabled?'ok':'err')+'">'+(st.enabled?'التخزين مفعّل — خدمة: '+esc(st.provider||'غير محددة'):'التخزين مش متفعّل — رفع الملفات من الجهاز معطّل')+'</div>'+
  '<p class="muted">'+esc(r.data.message)+'</p>'+
  '<p class="hint">المنصة لا تخزّن صورًا أو فيديوهات داخل قاعدة البيانات ولا تستخدم Base64. الروابط الخارجية (YouTube، Drive، ImgBB وغيرها) تعمل الآن. عند الاشتراك في خدمة تخزين فعلية، فعّل الخيار هنا ليظهر رفع الملفات للمسؤولين دون إعادة بناء الموقع.</p>'+
  '<div class="form-grid" style="margin-top:.8rem"><div class="field"><label>خدمة التخزين</label><input name="provider" value="'+esc(st.provider)+'" placeholder="مثال: Cloudflare R2 أو Bunny Storage"></div><div class="field"><label>ملاحظات تظهر للمستخدمين</label><input name="notes" value="'+esc(st.notes)+'"></div></div>'+
  '<label style="display:flex;gap:.5rem;align-items:center;margin-top:.7rem"><input type="checkbox" id="stEnabled"'+(st.enabled?' checked':'')+' style="width:auto"> تفعيل رفع الملفات من الجهاز</label>'+
  '<div id="stMsg" style="margin-top:.6rem"></div>'+
  '<button class="btn" id="saveStorage" style="margin-top:.7rem">حفظ إعدادات التخزين</button>'+
  '<div class="panel" style="margin-top:1rem;background:#FBFAFF"><b>نقطة الربط الجاهزة</b><p class="muted" style="margin:.4rem 0 0">المسار <code>/api/upload</code> يعيد الآن رسالة «التخزين مش متفعّل» مع رمز 403. عند تفعيل خدمة تخزين يتم استبدال داخله برفع فعلي، وواجهة الإدارة تقرأ الحالة من هنا تلقائيًا.</p></div>'+
  '</div>';
  view.querySelector('#saveStorage').onclick=async function(){
    var body={ enabled:view.querySelector('#stEnabled').checked, provider:view.querySelector('[name="provider"]').value, notes:view.querySelector('[name="notes"]').value };
    var res=await api('/api/admin/storage','POST',body);
    var m=view.querySelector('#stMsg');
    if(res.data.ok){ m.className='alert ok'; m.textContent=res.data.message; toast('تم الحفظ'); VIEWS.storage(view); } else { m.className='alert err'; m.textContent=res.data.error; }
  };
};
VIEWS.usage=async function(view){
  var r=await api('/api/admin/usage');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var limits=r.data.limits||[];
  view.innerHTML='<div class="panel"><h3>حدود الاستخدام الموحدة</h3><p class="hint">الحد يُطبق على كل حسابات الفئة نفسها. هذه الحدود تُحفظ في قاعدة البيانات وقابلة للتعديل دون تغيير الكود.</p>'+
  '<div class="table-wrap"><table><thead><tr><th>المفتاح</th><th>الفئة</th><th>الحد</th><th>الفترة</th><th>مفعّل</th></tr></thead><tbody>'+
  limits.map(function(l){ return '<tr><td>'+esc(l.limit_key)+'</td><td>'+esc(l.role_key)+'</td><td><input type="number" data-lim="'+esc(l.id)+'" value="'+esc(l.limit_value)+'" style="width:90px"></td><td>'+esc(l.period)+'</td><td><input type="checkbox" data-limact="'+esc(l.id)+'"'+(l.is_active?' checked':'')+' style="width:auto"></td></tr>'; }).join('')+'</tbody></table></div>'+
  '<button class="btn" id="saveLimits" style="margin-top:.7rem">حفظ الحدود</button>'+
  '<p class="hint" style="margin-top:.6rem">يُسجَّل الاستخدام الفعلي في جدول usage_logs، ولا يُحتسب فتح الصفحة استخدامًا.</p></div>';
  view.querySelector('#saveLimits').onclick=async function(){
    var items=limits.map(function(l){ return { id:l.id, limit_value:view.querySelector('[data-lim="'+l.id+'"]').value, is_active:view.querySelector('[data-limact="'+l.id+'"]').checked }; });
    var res=await api('/api/admin/usage','POST',{limits:items});
    if(res.data.ok) toast('تم الحفظ'); else toast(res.data.error,false);
  };
};
VIEWS.logs=async function(view,args){
  var type=(args&&args[0])||'activity';
  var q='';
  var r=await api('/api/admin/logs?type='+type);
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var rows=r.data.rows||[];
  var head=type==='login'?'<tr><th>الوقت</th><th>البريد</th><th>IP</th><th>النتيجة</th><th>السبب</th></tr>':'<tr><th>الوقت</th><th>المنفّذ</th><th>العملية</th><th>النوع</th><th>التفاصيل</th></tr>';
  view.innerHTML='<div class="panel"><div class="toolbar"><button class="btn sm '+(type==='activity'?'':'ghost')+'" data-t="activity">سجل النشاط</button><button class="btn sm '+(type==='login'?'':'ghost')+'" data-t="login">محاولات الدخول</button></div>'+
  '<div class="table-wrap"><table><thead>'+head+'</thead><tbody>'+
  (rows.length?rows.map(function(a){
    if(type==='login') return '<tr><td>'+esc(fmtDate(a.created_at))+'</td><td>'+esc(a.email||'')+'</td><td>'+esc(a.ip||'')+'</td><td>'+(a.success?'<span class="pill ok">نجاح</span>':'<span class="pill err">فشل</span>')+'</td><td>'+esc(a.reason||'')+'</td></tr>';
    return '<tr><td>'+esc(fmtDate(a.created_at))+'</td><td>'+esc(a.actor_name||'')+' <span class="pill mut">'+esc(a.actor_role||'')+'</span></td><td>'+esc(a.action)+'</td><td>'+esc(a.entity_type||'')+'</td><td class="muted" style="max-width:320px;font-size:.78rem">'+esc(a.details||'')+'</td></tr>';
  }).join(''):'<tr><td colspan="5" class="muted" style="text-align:center;padding:1.2rem">لا توجد سجلات</td></tr>')+'</tbody></table></div><p class="hint">إجمالي: '+r.data.total+'</p></div>';
  view.querySelectorAll('[data-t]').forEach(function(b){ b.onclick=function(){ location.hash='#/logs/'+b.getAttribute('data-t'); }; });
};
try{ if(window.__ADMIN__ && window.__ADMIN__.must_change_password){ toast('يجب تغيير كلمة المرور المؤقتة من صفحة حسابك',false); } }catch(e){}
H.render();
})();
`;
async function teacherScope(env, auth) {
  const t = await first(env, 'SELECT * FROM teacher_profiles WHERE user_id = ?', [auth.user.id]);
  if (!t) fail('ملف المدرس غير موجود', 404);
  return t;
}

async function teacherDashboard(env, auth) {
  await teacherScope(env, auth);
  const uid = auth.user.id;
  const one = async (sql, p) => { const r = await first(env, sql, p || []); return r ? Number(Object.values(r)[0] || 0) : 0; };
  const students = await one('SELECT COUNT(DISTINCT e.student_user_id) FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE c.teacher_user_id = ? AND e.status = ?', [uid, 'active']);
  const courses = await one('SELECT COUNT(*) FROM courses WHERE teacher_user_id = ?', [uid]);
  const published = await one("SELECT COUNT(*) FROM courses WHERE teacher_user_id = ? AND status = 'published'", [uid]);
  const lessons = await one('SELECT COUNT(*) FROM lessons l JOIN courses c ON c.id = l.course_id WHERE c.teacher_user_id = ?', [uid]);
  const pendingSubs = await one("SELECT COUNT(*) FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE c.teacher_user_id = ? AND e.status = 'pending'", [uid]);
  const earnings = await one("SELECT COALESCE(SUM(amount_cents),0) FROM teacher_earnings WHERE teacher_user_id = ? AND status = 'due'", [uid]);
  const paid = await one("SELECT COALESCE(SUM(amount_cents),0) FROM teacher_earnings WHERE teacher_user_id = ? AND status = 'paid'", [uid]);
  const revenue = await one("SELECT COALESCE(SUM(p.amount_cents),0) FROM payments p JOIN courses c ON c.id = p.course_id WHERE c.teacher_user_id = ? AND p.status = 'confirmed'", [uid]);
  const upcoming = await one("SELECT COUNT(*) FROM sessions WHERE teacher_user_id = ? AND start_at >= ? AND status = 'scheduled'", [uid, nowIso()]);
  return { ok: true, stats: { students, courses, published, lessons, pending_subscriptions: pendingSubs, dues_cents: earnings, paid_cents: paid, revenue_cents: revenue, upcoming_sessions: upcoming } };
}

async function teacherCourses(env, auth) {
  const rows = await all(env, 'SELECT c.*, s.name_ar AS subject_name, g.name_ar AS grade_name, (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lessons_total, (SELECT COUNT(*) FROM course_enrollments e WHERE e.course_id = c.id AND e.status = ?) AS students_total FROM courses c LEFT JOIN subjects s ON s.id = c.subject_id LEFT JOIN grades g ON g.id = c.grade_id WHERE c.teacher_user_id = ? ORDER BY c.created_at DESC', ['active', auth.user.id]);
  return { ok: true, courses: rows };
}

function slugify(value) {
  const base = String(value || '').trim().toLowerCase().replace(/[^a-z0-9\u0600-\u06FF]+/g, '-').replace(/^-+|-+$/g, '');
  return (base || 'course') + '-' + Math.random().toString(36).slice(2, 7);
}

async function saveCourse(env, request, auth, courseId, body, isTeacher) {
  const settings = await getSettings(env);
  const title = str(body.title, 150);
  const shortDesc = str(body.short_description, 300);
  const description = str(body.description, 5000);
  const coverUrl = str(body.cover_url, 500);
  const subjectId = str(body.subject_id, 40);
  const gradeId = str(body.grade_id, 40);
  const courseType = str(body.course_type, 20) || 'recorded';
  const startDate = str(body.start_date, 20);
  const endDate = str(body.end_date, 20);
  let priceCents = parseInt(body.price_cents || 0, 10);
  if (isNaN(priceCents) || priceCents < 0) fail('السعر غير صحيح');
  if (coverUrl && !/^https?:\/\//i.test(coverUrl)) fail('رابط الصورة يجب أن يبدأ بـ http أو https');
  if (!['recorded', 'live', 'hybrid', 'exam', 'workshop'].includes(courseType)) fail('نوع الكورس غير صحيح');
  if (subjectId) { const s = await first(env, 'SELECT id FROM subjects WHERE id = ?', [subjectId]); if (!s) fail('المادة غير موجودة'); }
  if (gradeId) { const g = await first(env, 'SELECT id FROM grades WHERE id = ?', [gradeId]); if (!g) fail('الصف غير موجود'); }
  const ts = nowIso();
  if (courseId) {
    const course = await first(env, 'SELECT * FROM courses WHERE id = ?', [courseId]);
    if (!course) fail('الكورس غير موجود', 404);
    if (isTeacher && course.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الكورس', 403);
    if (!title) fail('اكتب اسم الكورس');
    let status = course.status;
    if (isTeacher && course.status === 'published') status = 'pending';
    await run(env, 'UPDATE courses SET title = ?, short_description = ?, description = ?, cover_url = ?, subject_id = ?, grade_id = ?, price_cents = ?, course_type = ?, start_date = ?, end_date = ?, status = ?, updated_at = ? WHERE id = ?', [
      title, shortDesc, description, coverUrl, subjectId || null, gradeId || null, priceCents, courseType, startDate || null, endDate || null, status, ts, courseId
    ]);
    await logActivity(env, request, auth.user, 'course.update', 'course', courseId, { title });
    return jsonResponse({ ok: true, id: courseId, message: isTeacher ? 'تم حفظ التعديلات، وسيراجعها الكنترول قبل النشر' : 'تم حفظ الكورس' });
  }
  if (!title) fail('اكتب اسم الكورس');
  if (!isTeacher && settings.course_price_policy === 'admin_only' && body.price_cents === undefined) fail('حدد سعر الكورس');
  const id = newId('crs');
  const status = isTeacher ? (settings.course_publish_policy === 'direct' ? 'published' : 'pending') : (str(body.status, 20) === 'published' ? 'published' : 'draft');
  await run(env, 'INSERT INTO courses (id, slug, title, short_description, description, cover_url, subject_id, grade_id, teacher_user_id, price_cents, course_type, status, start_date, end_date, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
    id, slugify(title), title, shortDesc, description, coverUrl, subjectId || null, gradeId || null, isTeacher ? auth.user.id : (str(body.teacher_user_id, 40) || null), priceCents, courseType, status, startDate || null, endDate || null, auth.user.id, ts, ts
  ]);
  if (isTeacher) await run(env, 'INSERT INTO course_teachers (course_id, teacher_user_id, share_percent, role_label, created_at) VALUES (?,?,?,?,?) ON CONFLICT DO NOTHING', [id, auth.user.id, null, 'main', ts]);
  await logActivity(env, request, auth.user, 'course.create', 'course', id, { title, status });
  return jsonResponse({ ok: true, id, status, message: status === 'published' ? 'تم إنشاء الكورس ونشره' : 'تم إنشاء الكورس وسيراجعه الكنترول قبل النشر' });
}

async function setCourseStatus(env, request, auth, courseId, body) {
  const status = str(body.status, 20);
  if (!['draft', 'pending', 'published', 'suspended', 'completed'].includes(status)) fail('حالة غير صحيحة');
  const course = await first(env, 'SELECT * FROM courses WHERE id = ?', [courseId]);
  if (!course) fail('الكورس غير موجود', 404);
  await run(env, 'UPDATE courses SET status = ?, approved_by = ?, approved_at = ?, updated_at = ? WHERE id = ?', [
    status, status === 'published' ? auth.user.id : course.approved_by, status === 'published' ? nowIso() : course.approved_at, nowIso(), courseId
  ]);
  if (status === 'published') {
    await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
      newId('ntf'), course.teacher_user_id, 'تم نشر كورسك', 'تمت الموافقة على كورس «' + course.title + '» ونشره في الموقع.', 'course', '/teacher', 0, nowIso()
    ]);
  }
  await logActivity(env, request, auth.user, 'course.status', 'course', courseId, { status });
  return jsonResponse({ ok: true, message: 'تم تحديث حالة الكورس' });
}

async function listLessons(env, auth, courseId, isTeacher) {
  const course = await first(env, 'SELECT * FROM courses WHERE id = ?', [courseId]);
  if (!course) fail('الكورس غير موجود', 404);
  if (isTeacher && course.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الكورس', 403);
  const rows = await all(env, 'SELECT * FROM lessons WHERE course_id = ? ORDER BY sort_order, created_at', [courseId]);
  const media = await all(env, 'SELECT lm.*, mp.name AS provider_name FROM lesson_media lm LEFT JOIN media_providers mp ON mp.id = lm.provider_id WHERE lm.lesson_id IN (SELECT id FROM lessons WHERE course_id = ?) ORDER BY lm.sort_order', [courseId]);
  return { ok: true, course, lessons: rows, media };
}

async function saveLesson(env, request, auth, courseId, lessonId, body, isTeacher) {
  const course = await first(env, 'SELECT * FROM courses WHERE id = ?', [courseId]);
  if (!course) fail('الكورس غير موجود', 404);
  if (isTeacher && course.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الكورس', 403);
  const title = str(body.title, 200);
  const description = str(body.description, 3000);
  const sortOrder = parseInt(body.sort_order || 0, 10) || 0;
  const status = str(body.status, 20) || 'draft';
  if (!['draft', 'published', 'hidden'].includes(status)) fail('حالة الدرس غير صحيحة');
  const isFree = body.is_free_preview ? 1 : 0;
  const availableFrom = str(body.available_from, 30);
  if (!title) fail('اكتب عنوان الدرس');
  const ts = nowIso();
  let id = lessonId;
  if (lessonId) {
    const lesson = await first(env, 'SELECT * FROM lessons WHERE id = ? AND course_id = ?', [lessonId, courseId]);
    if (!lesson) fail('الدرس غير موجود', 404);
    await run(env, 'UPDATE lessons SET title = ?, description = ?, sort_order = ?, status = ?, is_free_preview = ?, available_from = ?, updated_at = ? WHERE id = ?', [
      title, description, sortOrder, status, isFree, availableFrom || null, ts, lessonId
    ]);
  } else {
    id = newId('lsn');
    await run(env, 'INSERT INTO lessons (id, course_id, title, description, sort_order, status, is_free_preview, available_from, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
      id, courseId, title, description, sortOrder, status, isFree, availableFrom || null, ts, ts
    ]);
  }
  const countRow = await first(env, 'SELECT COUNT(*) AS c FROM lessons WHERE course_id = ?', [courseId]);
  await run(env, 'UPDATE courses SET lessons_count = ?, updated_at = ? WHERE id = ?', [countRow.c, ts, courseId]);
  await logActivity(env, request, auth.user, lessonId ? 'lesson.update' : 'lesson.create', 'lesson', id, { course_id: courseId, title });
  return jsonResponse({ ok: true, id, message: 'تم حفظ الدرس' });
}

async function deleteLesson(env, request, auth, courseId, lessonId, isTeacher) {
  const settings = await getSettings(env);
  if (isTeacher && settings.teacher_can_delete_lessons !== '1') fail('حذف الدروس غير مسموح لك حاليًا', 403);
  const course = await first(env, 'SELECT * FROM courses WHERE id = ?', [courseId]);
  if (!course) fail('الكورس غير موجود', 404);
  if (isTeacher && course.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الكورس', 403);
  const lesson = await first(env, 'SELECT * FROM lessons WHERE id = ? AND course_id = ?', [lessonId, courseId]);
  if (!lesson) fail('الدرس غير موجود', 404);
  await run(env, 'DELETE FROM lessons WHERE id = ?', [lessonId]);
  const countRow = await first(env, 'SELECT COUNT(*) AS c FROM lessons WHERE course_id = ?', [courseId]);
  await run(env, 'UPDATE courses SET lessons_count = ?, updated_at = ? WHERE id = ?', [countRow.c, nowIso(), courseId]);
  await logActivity(env, request, auth.user, 'lesson.delete', 'lesson', lessonId, { course_id: courseId });
  return jsonResponse({ ok: true, message: 'تم حذف الدرس' });
}

async function saveLessonMedia(env, request, auth, lessonId, body, isTeacher) {
  const settings = await getSettings(env);
  const lesson = await first(env, 'SELECT l.*, c.teacher_user_id FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?', [lessonId]);
  if (!lesson) fail('الدرس غير موجود', 404);
  if (isTeacher && lesson.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الدرس', 403);
  if (settings.storage_enabled === '1' && body.file_data) fail('رفع الملفات من الجهاز غير مربوط بخدمة تخزين بعد. استخدم رابطًا خارجيًا.', 403);
  const url = str(body.url, 800);
  const mediaType = str(body.media_type, 20) || 'video';
  if (!/^https?:\/\//i.test(url)) fail('أدخل رابطًا يبدأ بـ http أو https');
  if (!['video', 'image', 'file', 'link'].includes(mediaType)) fail('نوع الوسيط غير صحيح');
  const providerId = str(body.provider_id, 40);
  let provider = null;
  if (providerId) {
    provider = await first(env, 'SELECT * FROM media_providers WHERE id = ? AND status = ?', [providerId, 'active']);
    if (!provider) fail('موقع الاستضافة غير متاح');
  }
  const id = newId('lmd');
  const sortOrder = parseInt(body.sort_order || 0, 10) || 0;
  await run(env, 'INSERT INTO lesson_media (id, lesson_id, media_type, url, provider_id, title, sort_order, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    id, lessonId, mediaType, url, provider ? provider.id : null, str(body.title, 200), sortOrder, nowIso()
  ]);
  await logActivity(env, request, auth.user, 'lesson.media_add', 'lesson', lessonId, { url, media_type: mediaType });
  return jsonResponse({ ok: true, id, message: 'تم ربط الرابط بالدرس' });
}

async function deleteLessonMedia(env, request, auth, mediaId, isTeacher) {
  const row = await first(env, 'SELECT lm.*, c.teacher_user_id FROM lesson_media lm JOIN lessons l ON l.id = lm.lesson_id JOIN courses c ON c.id = l.course_id WHERE lm.id = ?', [mediaId]);
  if (!row) fail('الرابط غير موجود', 404);
  if (isTeacher && row.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الرابط', 403);
  await run(env, 'DELETE FROM lesson_media WHERE id = ?', [mediaId]);
  await logActivity(env, request, auth.user, 'lesson.media_delete', 'lesson', row.lesson_id, {});
  return jsonResponse({ ok: true, message: 'تم حذف الرابط' });
}
async function activeEnrollment(env, studentId, courseId) {
  return await first(env, "SELECT * FROM course_enrollments WHERE student_user_id = ? AND course_id = ? AND status = 'active'", [studentId, courseId]);
}

async function studentDashboard(env, auth) {
  const uid = auth.user.id;
  const enrollments = await all(env, "SELECT e.id, e.status, e.requested_at, e.expires_at, c.id AS course_id, c.title, c.slug, c.cover_url, c.lessons_count FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_user_id = ? ORDER BY e.requested_at DESC", [uid]);
  const activeIds = enrollments.filter((e) => e.status === 'active').map((e) => e.course_id);
  let lessons = [];
  let progress = [];
  if (activeIds.length) {
    const placeholders = activeIds.map(() => '?').join(',');
    lessons = await all(env, "SELECT l.id, l.course_id, l.title, l.sort_order FROM lessons l WHERE l.course_id IN (" + placeholders + ") AND l.status = 'published' ORDER BY l.course_id, l.sort_order", activeIds);
    progress = await all(env, 'SELECT lesson_id, is_completed, position_seconds, updated_at FROM lesson_progress WHERE student_user_id = ?', [uid]);
  }
  const doneSet = {};
  progress.forEach((p) => { if (p.is_completed) doneSet[p.lesson_id] = true; });
  const completed = lessons.filter((l) => doneSet[l.id]).length;
  const last = progress.slice().sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)))[0] || null;
  const payments = await all(env, 'SELECT p.id, p.amount_cents, p.status, p.created_at, c.title FROM payments p JOIN courses c ON c.id = p.course_id WHERE p.student_user_id = ? ORDER BY p.created_at DESC LIMIT 20', [uid]);
  const notifications = await all(env, 'SELECT id, title, body, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 10', [uid]);
  const profile = await first(env, 'SELECT sp.*, g.name_ar AS grade_name FROM student_profiles sp LEFT JOIN grades g ON g.id = sp.grade_id WHERE sp.user_id = ?', [uid]);
  return {
    ok: true,
    profile: profile || null,
    enrollments,
    stats: { courses_active: activeIds.length, lessons_total: lessons.length, lessons_completed: completed, percent: lessons.length ? Math.round(completed * 100 / lessons.length) : 0 },
    last_lesson_id: last ? last.lesson_id : null,
    payments, notifications
  };
}

async function studentCourse(env, auth, courseId) {
  const course = await first(env, 'SELECT * FROM courses WHERE id = ?', [courseId]);
  if (!course) fail('الكورس غير موجود', 404);
  const enrollment = await first(env, 'SELECT * FROM course_enrollments WHERE student_user_id = ? AND course_id = ?', [auth.user.id, courseId]);
  const lessons = await all(env, "SELECT id, title, description, sort_order, is_free_preview, available_from FROM lessons WHERE course_id = ? AND status = 'published' ORDER BY sort_order", [courseId]);
  const canAccess = !!(enrollment && enrollment.status === 'active');
  const progress = await all(env, 'SELECT lesson_id, is_completed, position_seconds FROM lesson_progress WHERE student_user_id = ? AND course_id = ?', [auth.user.id, courseId]);
  const doneMap = {};
  progress.forEach((p) => { doneMap[p.lesson_id] = p; });
  return {
    ok: true, course, enrollment: enrollment || null, can_access: canAccess,
    lessons: lessons.map((l) => ({ id: l.id, title: l.title, description: l.description, sort_order: l.sort_order, is_free_preview: l.is_free_preview, available_from: l.available_from, unlocked: canAccess || !!l.is_free_preview, completed: !!(doneMap[l.id] && doneMap[l.id].is_completed), position_seconds: doneMap[l.id] ? doneMap[l.id].position_seconds : 0 }))
  };
}

async function studentLesson(env, auth, lessonId) {
  const lesson = await first(env, 'SELECT l.*, c.title AS course_title, c.id AS course_id FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?', [lessonId]);
  if (!lesson) fail('الدرس غير موجود', 404);
  const enrollment = await first(env, "SELECT * FROM course_enrollments WHERE student_user_id = ? AND course_id = ? AND status = 'active'", [auth.user.id, lesson.course_id]);
  if (!enrollment && !lesson.is_free_preview) fail('محتوى هذا الدرس متاح بعد الموافقة على اشتراكك في الكورس', 403);
  if (lesson.status !== 'published') fail('هذا الدرس غير متاح حاليًا', 403);
  const media = await all(env, 'SELECT id, media_type, url, title, sort_order FROM lesson_media WHERE lesson_id = ? ORDER BY sort_order', [lessonId]);
  const progress = await first(env, 'SELECT * FROM lesson_progress WHERE lesson_id = ? AND student_user_id = ?', [lessonId, auth.user.id]);
  const siblings = await all(env, "SELECT id, title, sort_order FROM lessons WHERE course_id = ? AND status = 'published' ORDER BY sort_order", [lesson.course_id]);
  return { ok: true, lesson, media, progress: progress || null, siblings, can_access: !!enrollment };
}

async function saveLessonProgress(env, request, auth, lessonId, body) {
  const lesson = await first(env, 'SELECT l.*, c.id AS course_id FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?', [lessonId]);
  if (!lesson) fail('الدرس غير موجود', 404);
  const enrollment = await first(env, "SELECT * FROM course_enrollments WHERE student_user_id = ? AND course_id = ? AND status = 'active'", [auth.user.id, lesson.course_id]);
  if (!enrollment) fail('لا يمكن تسجيل التقدم بدون اشتراك نشط', 403);
  const position = Math.max(0, parseInt(body.position_seconds || 0, 10) || 0);
  const completed = body.is_completed ? 1 : 0;
  const existing = await first(env, 'SELECT id FROM lesson_progress WHERE lesson_id = ? AND student_user_id = ?', [lessonId, auth.user.id]);
  const ts = nowIso();
  if (existing) {
    await run(env, 'UPDATE lesson_progress SET position_seconds = ?, is_completed = ?, completed_at = ?, updated_at = ? WHERE id = ?', [
      position, completed, completed ? ts : null, ts, existing.id
    ]);
  } else {
    await run(env, 'INSERT INTO lesson_progress (id, lesson_id, student_user_id, course_id, position_seconds, is_completed, started_at, updated_at, completed_at) VALUES (?,?,?,?,?,?,?,?,?)', [
      newId('prg'), lessonId, auth.user.id, lesson.course_id, position, completed, ts, ts, completed ? ts : null
    ]);
  }
  return jsonResponse({ ok: true });
}

async function requestSubscription(env, request, auth, body) {
  const courseId = str(body.course_id, 40);
  const course = await first(env, "SELECT * FROM courses WHERE id = ? AND status = 'published'", [courseId]);
  if (!course) fail('الكورس غير متاح للاشتراك', 404);
  const existing = await first(env, 'SELECT * FROM course_enrollments WHERE student_user_id = ? AND course_id = ?', [auth.user.id, courseId]);
  if (existing && existing.status === 'active') fail('اشتراكك في هذا الكورس نشط بالفعل', 409);
  if (existing && existing.status === 'pending') fail('لديك طلب اشتراك قيد المراجعة لهذا الكورس', 409);
  const methodId = str(body.method_id, 40);
  const reference = str(body.reference, 120);
  const note = str(body.note, 300);
  if (!methodId) fail('اختر وسيلة الدفع');
  const method = await first(env, 'SELECT * FROM payment_methods WHERE id = ? AND status = ?', [methodId, 'active']);
  if (!method) fail('وسيلة الدفع غير متاحة');
  if (!reference) fail('اكتب رقم العملية أو المرجع');
  const ts = nowIso();
  const priceCents = course.price_cents;
  let enrollmentId = existing ? existing.id : newId('enr');
  if (existing) {
    await run(env, "UPDATE course_enrollments SET status = 'pending', price_cents = ?, requested_at = ?, decided_at = NULL, decided_by = NULL, note = ? WHERE id = ?", [priceCents, ts, note, enrollmentId]);
  } else {
    await run(env, 'INSERT INTO course_enrollments (id, course_id, student_user_id, status, price_cents, note, requested_at) VALUES (?,?,?,?,?,?,?)', [
      enrollmentId, courseId, auth.user.id, 'pending', priceCents, note, ts
    ]);
  }
  await run(env, 'INSERT INTO payment_requests (id, enrollment_id, student_user_id, course_id, amount_cents, method_id, reference, status, note, submitted_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
    newId('prq'), enrollmentId, auth.user.id, courseId, priceCents, method.id, reference, 'pending', note, ts
  ]);
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), course.teacher_user_id, 'طلب اشتراك جديد', 'أرسل طالب طلب اشتراك في كورس «' + course.title + '» بانتظار مراجعة الكنترول.', 'subscription', '/teacher', 0, ts
  ]);
  await logActivity(env, request, auth.user, 'subscription.request', 'course', courseId, { amount: priceCents, method: method.name });
  return jsonResponse({ ok: true, message: 'تم إرسال طلب الاشتراك. سيظهر المحتوى بعد موافقة إدارة الأكاديمية.' });
}

async function adminSubscriptions(env, url) {
  const status = str(url.searchParams.get('status'), 20) || 'pending';
  const rows = await all(env, 'SELECT e.*, c.title AS course_title, c.price_cents AS course_price, u.full_name AS student_name, u.email AS student_email, u.phone AS student_phone, pr.id AS request_id, pr.method_id, pr.reference, pr.status AS request_status, pr.submitted_at, pm.name AS method_name FROM course_enrollments e JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.student_user_id LEFT JOIN payment_requests pr ON pr.enrollment_id = e.id AND pr.status = ? LEFT JOIN payment_methods pm ON pm.id = pr.method_id WHERE e.status = ? ORDER BY e.requested_at DESC LIMIT 100', ['pending', status]);
  return { ok: true, subscriptions: rows };
}

async function reviewSubscription(env, request, auth, enrollmentId, body) {
  const action = str(body.action, 20);
  const enrollment = await first(env, 'SELECT e.*, c.title AS course_title, c.teacher_user_id, c.academy_percent, c.teacher_percent FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE e.id = ?', [enrollmentId]);
  if (!enrollment) fail('طلب الاشتراك غير موجود', 404);
  if (enrollment.status !== 'pending') fail('تمت مراجعة هذا الطلب بالفعل', 409);
  const settings = await getSettings(env);
  const ts = nowIso();
  if (action === 'reject') {
    await run(env, "UPDATE course_enrollments SET status = 'rejected', decided_at = ?, decided_by = ?, note = ? WHERE id = ?", [ts, auth.user.id, str(body.note, 300), enrollmentId]);
    await run(env, "UPDATE payment_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = ?, note = ? WHERE enrollment_id = ? AND status = 'pending'", [auth.user.id, ts, str(body.note, 300), enrollmentId]);
    await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
      newId('ntf'), enrollment.student_user_id, 'تم رفض طلب الاشتراك', 'تم رفض طلب اشتراكك في «' + enrollment.course_title + '».' + (body.note ? ' ملاحظة: ' + str(body.note, 200) : ''), 'subscription', '/student', 0, ts
    ]);
    await logActivity(env, request, auth.user, 'subscription.reject', 'enrollment', enrollmentId, {});
    return jsonResponse({ ok: true, message: 'تم رفض الطلب' });
  }
  if (action !== 'approve') fail('إجراء غير معروف');
  const days = parseInt(body.days || settings.subscription_days_default || 30, 10) || 30;
  const expires = new Date(Date.now() + days * 86400000).toISOString();
  await run(env, "UPDATE course_enrollments SET status = 'active', decided_at = ?, decided_by = ?, expires_at = ? WHERE id = ?", [ts, auth.user.id, expires, enrollmentId]);
  const pendingRequest = await first(env, "SELECT * FROM payment_requests WHERE enrollment_id = ? AND status = 'pending' ORDER BY submitted_at DESC", [enrollmentId]);
  if (pendingRequest) {
    await run(env, "UPDATE payment_requests SET status = 'approved', reviewed_by = ?, reviewed_at = ? WHERE id = ?", [auth.user.id, ts, pendingRequest.id]);
  }
  const amount = enrollment.price_cents || (pendingRequest ? pendingRequest.amount_cents : 0);
  const paymentId = newId('pay');
  await run(env, 'INSERT INTO payments (id, payment_request_id, student_user_id, course_id, amount_cents, method_id, reference, status, paid_at, confirmed_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [
    paymentId, pendingRequest ? pendingRequest.id : null, enrollment.student_user_id, enrollment.course_id, amount, pendingRequest ? pendingRequest.method_id : null, pendingRequest ? pendingRequest.reference : null, 'confirmed', ts, auth.user.id, ts
  ]);
  const academyPercent = enrollment.academy_percent !== null && enrollment.academy_percent !== undefined ? Number(enrollment.academy_percent) : Number(settings.academy_percent || 30);
  const teacherPercent = enrollment.teacher_percent !== null && enrollment.teacher_percent !== undefined ? Number(enrollment.teacher_percent) : Number(settings.teacher_percent || 70);
  const academyCents = Math.round(amount * academyPercent / 100);
  const teacherCents = Math.round(amount * teacherPercent / 100);
  const txId = newId('tx');
  await run(env, 'INSERT INTO financial_transactions (id, tx_type, payment_id, course_id, teacher_user_id, student_user_id, gross_cents, academy_percent, teacher_percent, academy_cents, teacher_cents, status, note, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
    txId, 'subscription', paymentId, enrollment.course_id, enrollment.teacher_user_id, enrollment.student_user_id, amount, academyPercent, teacherPercent, academyCents, teacherCents, 'recorded', 'نسب محفوظة وقت العملية', ts
  ]);
  if (enrollment.teacher_user_id && teacherCents > 0) {
    await run(env, 'INSERT INTO teacher_earnings (id, teacher_user_id, transaction_id, amount_cents, status, created_at) VALUES (?,?,?,?,?,?)', [
      newId('ern'), enrollment.teacher_user_id, txId, teacherCents, 'due', ts
    ]);
  }
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), enrollment.student_user_id, 'تم تفعيل اشتراكك', 'تمت الموافقة على اشتراكك في «' + enrollment.course_title + '». يمكنك الآن مشاهدة الدروس.', 'subscription', '/student', 0, ts
  ]);
  await logActivity(env, request, auth.user, 'subscription.approve', 'enrollment', enrollmentId, { amount, academyPercent, teacherPercent });
  return jsonResponse({ ok: true, message: 'تم تفعيل الاشتراك وتسجيل العملية المالية', expires_at: expires, amount_cents: amount });
}

async function studentPaymentMethods(env) {
  const rows = await all(env, 'SELECT id, name, account_ref, instructions, icon_url FROM payment_methods WHERE status = ? ORDER BY sort_order, name', ['active']);
  return { ok: true, methods: rows };
}

async function teacherStudents(env, auth) {
  const rows = await all(env, 'SELECT e.id AS enrollment_id, e.status, e.requested_at, e.decided_at, c.title AS course_title, u.id AS student_id, u.full_name, u.email, u.phone, sp.student_code, sp.parent_phone, g.name_ar AS grade_name FROM course_enrollments e JOIN courses c ON c.id = e.course_id JOIN users u ON u.id = e.student_user_id LEFT JOIN student_profiles sp ON sp.user_id = u.id LEFT JOIN grades g ON g.id = sp.grade_id WHERE c.teacher_user_id = ? ORDER BY e.requested_at DESC LIMIT 200', [auth.user.id]);
  return { ok: true, students: rows };
}

async function teacherEarnings(env, auth) {
  const earnings = await all(env, 'SELECT te.*, ft.gross_cents, ft.academy_cents, ft.teacher_cents, ft.academy_percent, ft.teacher_percent, ft.created_at AS tx_date, c.title AS course_title FROM teacher_earnings te JOIN financial_transactions ft ON ft.id = te.transaction_id LEFT JOIN courses c ON c.id = ft.course_id WHERE te.teacher_user_id = ? ORDER BY te.created_at DESC LIMIT 200', [auth.user.id]);
  const totals = await first(env, "SELECT COALESCE(SUM(CASE WHEN status = 'due' THEN amount_cents ELSE 0 END),0) AS due, COALESCE(SUM(CASE WHEN status = 'paid' THEN amount_cents ELSE 0 END),0) AS paid FROM teacher_earnings WHERE teacher_user_id = ?", [auth.user.id]);
  return { ok: true, earnings, totals };
}

async function adminCourses(env, url) {
  const status = str(url.searchParams.get('status'), 20);
  const params = [];
  let whereSql = '';
  if (status) { whereSql = ' WHERE c.status = ?'; params.push(status); }
  const rows = await all(env, 'SELECT c.*, s.name_ar AS subject_name, g.name_ar AS grade_name, u.full_name AS teacher_name, (SELECT COUNT(*) FROM course_enrollments e WHERE e.course_id = c.id AND e.status = ?) AS students_total FROM courses c LEFT JOIN subjects s ON s.id = c.subject_id LEFT JOIN grades g ON g.id = c.grade_id LEFT JOIN users u ON u.id = c.teacher_user_id' + whereSql + ' ORDER BY c.created_at DESC LIMIT 200', ['active'].concat(params));
  return { ok: true, courses: rows };
}

async function adminPaymentsList(env) {
  const rows = await all(env, 'SELECT p.*, c.title AS course_title, u.full_name AS student_name FROM payments p JOIN courses c ON c.id = p.course_id JOIN users u ON u.id = p.student_user_id ORDER BY p.created_at DESC LIMIT 200');
  const totals = await first(env, "SELECT COALESCE(SUM(amount_cents),0) AS total, COUNT(*) AS c FROM payments WHERE status = 'confirmed'");
  return { ok: true, payments: rows, totals };
}

async function adminFinance(env) {
  const tx = await all(env, 'SELECT ft.*, c.title AS course_title, t.full_name AS teacher_name, s.full_name AS student_name FROM financial_transactions ft LEFT JOIN courses c ON c.id = ft.course_id LEFT JOIN users t ON t.id = ft.teacher_user_id LEFT JOIN users s ON s.id = ft.student_user_id ORDER BY ft.created_at DESC LIMIT 200');
  const totals = await first(env, 'SELECT COALESCE(SUM(gross_cents),0) AS gross, COALESCE(SUM(academy_cents),0) AS academy, COALESCE(SUM(teacher_cents),0) AS teachers FROM financial_transactions WHERE status = ?', ['recorded']);
  const dues = await all(env, 'SELECT te.teacher_user_id, u.full_name, SUM(CASE WHEN te.status = ? THEN te.amount_cents ELSE 0 END) AS due, SUM(CASE WHEN te.status = ? THEN te.amount_cents ELSE 0 END) AS paid FROM teacher_earnings te JOIN users u ON u.id = te.teacher_user_id GROUP BY te.teacher_user_id', ['due', 'paid']);
  return { ok: true, transactions: tx, totals, teacher_dues: dues };
}

async function markEarningsPaid(env, request, auth, teacherId) {
  await run(env, "UPDATE teacher_earnings SET status = 'paid', paid_at = ? WHERE teacher_user_id = ? AND status = 'due'", [nowIso(), teacherId]);
  await logActivity(env, request, auth.user, 'earnings.settle', 'user', teacherId, {});
  return jsonResponse({ ok: true, message: 'تم تسجيل صرف المستحقات' });
}

async function mediaCenter(env) {
  const providers = await all(env, 'SELECT id, name, url, description, logo_url, supported_types FROM media_providers WHERE status = ? ORDER BY sort_order', ['active']);
  return { ok: true, providers, storage: await adminStorageState(env) };
}
const PHASE2_ROUTES = [
  ['GET', '/api/teacher/dashboard', 'teacher', (c) => teacherDashboard(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/teacher/courses', 'teacher', (c) => teacherCourses(c.env, c.auth).then(jsonResponse)],
  ['POST', '/api/teacher/courses', 'teacher', (c) => saveCourse(c.env, c.request, c.auth, null, c.body, true)],
  ['PATCH', '/api/teacher/courses/:id', 'teacher', (c) => saveCourse(c.env, c.request, c.auth, c.params.id, c.body, true)],
  ['GET', '/api/teacher/courses/:id/lessons', 'teacher', (c) => listLessons(c.env, c.auth, c.params.id, true).then(jsonResponse)],
  ['POST', '/api/teacher/courses/:id/lessons', 'teacher', (c) => saveLesson(c.env, c.request, c.auth, c.params.id, null, c.body, true)],
  ['PATCH', '/api/teacher/courses/:id/lessons/:lessonId', 'teacher', (c) => saveLesson(c.env, c.request, c.auth, c.params.id, c.params.lessonId, c.body, true)],
  ['DELETE', '/api/teacher/courses/:id/lessons/:lessonId', 'teacher', (c) => deleteLesson(c.env, c.request, c.auth, c.params.id, c.params.lessonId, true)],
  ['POST', '/api/teacher/lessons/:id/media', 'teacher', (c) => saveLessonMedia(c.env, c.request, c.auth, c.params.id, c.body, true)],
  ['DELETE', '/api/teacher/media/:id', 'teacher', (c) => deleteLessonMedia(c.env, c.request, c.auth, c.params.id, true)],
  ['GET', '/api/teacher/students', 'teacher', (c) => teacherStudents(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/teacher/earnings', 'teacher', (c) => teacherEarnings(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/media-center', 'any', (c) => mediaCenter(c.env).then(jsonResponse)],
  ['GET', '/api/student/payment-methods', 'student', (c) => studentPaymentMethods(c.env).then(jsonResponse)],
  ['GET', '/api/student/dashboard', 'student', (c) => studentDashboard(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/student/courses/:id', 'student', (c) => studentCourse(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['GET', '/api/student/lessons/:id', 'student', (c) => studentLesson(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/student/lessons/:id/progress', 'student', (c) => saveLessonProgress(c.env, c.request, c.auth, c.params.id, c.body)],
  ['POST', '/api/student/subscribe', 'student', (c) => requestSubscription(c.env, c.request, c.auth, c.body)],
  ['GET', '/api/admin/courses', 'courses.view', (c) => adminCourses(c.env, c.url).then(jsonResponse)],
  ['POST', '/api/admin/courses', 'courses.manage', (c) => saveCourse(c.env, c.request, c.auth, null, c.body, false)],
  ['PATCH', '/api/admin/courses/:id', 'courses.manage', (c) => saveCourse(c.env, c.request, c.auth, c.params.id, c.body, false)],
  ['POST', '/api/admin/courses/:id/status', 'courses.manage', (c) => setCourseStatus(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/courses/:id/lessons', 'courses.view', (c) => listLessons(c.env, c.auth, c.params.id, false).then(jsonResponse)],
  ['POST', '/api/admin/courses/:id/lessons', 'lessons.manage', (c) => saveLesson(c.env, c.request, c.auth, c.params.id, null, c.body, false)],
  ['PATCH', '/api/admin/courses/:id/lessons/:lessonId', 'lessons.manage', (c) => saveLesson(c.env, c.request, c.auth, c.params.id, c.params.lessonId, c.body, false)],
  ['DELETE', '/api/admin/courses/:id/lessons/:lessonId', 'lessons.manage', (c) => deleteLesson(c.env, c.request, c.auth, c.params.id, c.params.lessonId, false)],
  ['POST', '/api/admin/lessons/:id/media', 'lessons.manage', (c) => saveLessonMedia(c.env, c.request, c.auth, c.params.id, c.body, false)],
  ['DELETE', '/api/admin/media/:id', 'lessons.manage', (c) => deleteLessonMedia(c.env, c.request, c.auth, c.params.id, false)],
  ['GET', '/api/admin/subscriptions', 'subscriptions.view', (c) => adminSubscriptions(c.env, c.url).then(jsonResponse)],
  ['POST', '/api/admin/subscriptions/:id', 'subscriptions.manage', (c) => reviewSubscription(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/payments', 'payments.view', (c) => adminPaymentsList(c.env).then(jsonResponse)],
  ['GET', '/api/admin/finance', 'finance.view', (c) => adminFinance(c.env).then(jsonResponse)],
  ['POST', '/api/admin/finance/settle/:teacherId', 'finance.view', (c) => markEarningsPaid(c.env, c.request, c.auth, c.params.teacherId)]
];

const ROLE_ROUTE_PREFIX = { teacher: '/api/teacher', student: '/api/student' };

async function checkRoleRoute(auth, perm) {
  if (!auth) fail('يجب تسجيل الدخول أولاً', 401);
  if (perm === 'any') return;
  if (perm === 'teacher') {
    if (auth.user.role_key !== 'teacher' && auth.user.role_key !== 'admin') fail('هذه الصفحة للمدرسين فقط', 403);
    return;
  }
  if (perm === 'student') {
    if (auth.user.role_key !== 'student' && auth.user.role_key !== 'admin') fail('هذه الصفحة للطلاب فقط', 403);
    return;
  }
  requirePerm(auth, perm);
}
function renderPanelShell(s, auth) {
  const name = s.academy_name || 'أكاديمية جلورا';
  const role = auth.user.role_key;
  return `<!DOCTYPE html>
<html lang="ar" dir="rtl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${role === 'teacher' ? 'لوحة المدرس' : 'لوحة الطالب'} | ${esc(name)}</title>
<meta name="robots" content="noindex,nofollow">
<link rel="stylesheet" href="/assets/app.css">
<style>:root{${brandVars(s)}}</style>
</head><body class="admin-body">
<div class="admin-shell">
<aside class="side" id="side">
  <div class="brand">${s.logo_url ? `<img src="${esc(s.logo_url)}" alt="" style="width:34px;height:34px;border-radius:10px">` : `<div class="logo" style="width:34px;height:34px;font-size:.9rem">${esc(name.slice(0, 1))}</div>`}<span style="font-size:.95rem">${esc(name)}</span></div>
  <nav id="nav"></nav>
</aside>
<div class="main">
  <div class="topbar">
    <button class="burger" onclick="document.getElementById('side').classList.toggle('open')">☰</button>
    <h1 id="pageTitle">${role === 'teacher' ? 'لوحة المدرس' : 'لوحة الطالب'}</h1>
    <div class="spacer"></div>
    <span class="pill">${esc(auth.user.full_name)}</span>
    <a class="btn ghost sm" href="/" target="_blank">الموقع</a>
    <button class="btn ghost sm" id="logoutBtn">خروج</button>
  </div>
  <div id="view"><div class="loading">جارٍ التحميل…</div></div>
</div>
</div>
<div id="modalRoot"></div>
<div class="toast" id="toast" hidden><div></div></div>
<script>window.__PANEL__=${JSON.stringify({ role, name: auth.user.full_name, currency: s.currency || 'جنيه' }).replace(/</g, '\\u003c')};</script>
<script src="/assets/panel.js"></script>
</body></html>`;
}
const PANEL_JS_1 = `
(function(){
var P=window.__PANEL__||{role:'student'};
function $(s,r){return (r||document).querySelector(s);}
function esc(v){return String(v===undefined||v===null?'':v).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
var AR_COUNT={
 'سؤال':['سؤال','سؤالان','أسئلة','سؤالًا','سؤال واحد'],
 'نقطة':['نقطة','نقطتان','نقاط','نقطة','نقطة واحدة'],
 'محاولة':['محاولة','محاولتان','محاولات','محاولة','محاولة واحدة'],
 'طالب':['طالب','طالبان','طلاب','طالبًا','طالب واحد'],
 'ناجح':['ناجح','ناجحان','ناجحين','ناجحًا','ناجح واحد'],
 'درس':['درس','درسان','دروس','درسًا','درس واحد'],
 'دقيقة':['دقيقة','دقيقتان','دقائق','دقيقة','دقيقة واحدة'],
 'بند':['بند','بندان','بنود','بندًا','بند واحد'],
 'كورس':['كورس','كورسان','كورسات','كورسًا','كورس واحد'],
 'اشتراك':['اشتراك','اشتراكان','اشتراكات','اشتراكًا','اشتراك واحد'],
 'يوم':['يوم','يومان','أيام','يومًا','يوم واحد'],
 'ساعة':['ساعة','ساعتان','ساعات','ساعة','ساعة واحدة'],
 'مدرس':['مدرس','مدرسان','مدرسين','مدرسًا','مدرس واحد'],
 'اختبار':['اختبار','اختباران','اختبارات','اختبارًا','اختبار واحد'],
 'مهارة':['مهارة','مهارتان','مهارات','مهارة','مهارة واحدة'],
 'إشعار':['إشعار','إشعاران','إشعارات','إشعارًا','إشعار واحد'],
 'تقييم':['تقييم','تقييمان','تقييمات','تقييمًا','تقييم واحد'],
 'ملف':['ملف','ملفان','ملفات','ملفًا','ملف واحد'],
 'حصة':['حصة','حصتان','حصص','حصة','حصة واحدة'],
 'سجل':['سجل','سجلان','سجلات','سجلًا','سجل واحد'],
 'مشاهدة':['مشاهدة','مشاهدتان','مشاهدات','مشاهدة','مشاهدة واحدة'],
 'مراجعة':['مراجعة','مراجعتان','مراجعات','مراجعة','مراجعة واحدة'],
 'طلب':['طلب','طلبان','طلبات','طلبًا','طلب واحد'],
 'خطأ':['خطأ','خطآن','أخطاء','خطأ','خطأ واحد'],
 'مرة':['مرة','مرتان','مرات','مرة','مرة واحدة']
};
function arCount(n, key) {
  var f = AR_COUNT[key] || [key, key, key, key, key];
  n = Number(n) || 0;
  if (n === 0) return '0 ' + f[0];
  if (n === 1) return f[4];
  if (n === 2) return f[1];
  if (n >= 3 && n <= 10) return n + ' ' + f[2];
  return n + ' ' + f[3];
}

function toast(m,ok){var t=$('#toast');if(!t)return;t.hidden=false;t.firstElementChild.textContent=m;t.firstElementChild.style.background=ok===false?'#B91C1C':'';clearTimeout(window.__tt);window.__tt=setTimeout(function(){t.hidden=true;},3800);}
async function api(p,m,b){var o={method:m||'GET',headers:{'x-acad':'1','content-type':'application/json'}};if(b!==undefined)o.body=JSON.stringify(b);var r=await fetch(p,o);var d={};try{d=await r.json();}catch(e){d={ok:false,error:'تعذر قراءة الرد'};}if(!r.ok&&!d.error)d.error='خطأ '+r.status;return d;}
function money(c){var v=Number(c||0)/100;return v.toFixed(2).replace(/\\.00$/,'')+' '+(P.currency||'جنيه');}
function dt(iso){if(!iso)return '—';var d=new Date(iso);if(isNaN(d))return '—';try{var dp=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',day:'numeric',month:'long',year:'numeric'}).format(d);var tp=new Intl.DateTimeFormat('ar-EG',{timeZone:'Africa/Cairo',hour:'numeric',minute:'2-digit',hour12:true}).format(d);return dp+' — '+tp;}catch(e){return iso;}}
function pill(s){var m={active:'ok',pending:'warn',rejected:'err',expired:'mut',suspended:'err',published:'ok',draft:'mut',confirmed:'ok',due:'warn',paid:'ok',scheduled:'ok',in_progress:'warn',submitted:'warn',graded:'ok',expired:'err',postponed:'warn',canceled:'err',missed:'err',accepted:'ok',requested:'warn',pending:'warn',present:'ok',absent:'err',late:'warn',excused:'mut',approved:'ok',completed:'ok'};var l={active:'نشط',pending:'قيد المراجعة',rejected:'مرفوض',expired:'منتهي',suspended:'موقوف',published:'منشور',draft:'مسودة',confirmed:'مؤكد',due:'مستحق',paid:'مدفوع',scheduled:'مجدولة',postponed:'مؤجلة',canceled:'ملغاة',missed:'لم تُنفّذ',in_progress:'جارٍ',submitted:'بانتظار التصحيح',graded:'مصححة',expired:'منتهية',accepted:'مقبول',requested:'بانتظار الموافقة',pending:'بانتظار الموافقة',present:'حاضر',absent:'غائب',late:'متأخر',excused:'بعذر',approved:'مقبول',completed:'مكتملة'};return '<span class="pill '+(m[s]||'mut')+'">'+esc(l[s]||s)+'</span>';}
function modal(title,html,mount){var r=$('#modalRoot');r.innerHTML='<div class="modal-bg"><div class="modal"><h3>'+esc(title)+'</h3>'+html+'</div></div>';var bg=r.firstElementChild;bg.addEventListener('click',function(e){if(e.target===bg)close();});if(mount)mount(bg.querySelector('.modal'));}
function close(){$('#modalRoot').innerHTML='';}
function embed(url){
  var u=String(url||'');
  var yt=u.match(/(?:youtube\\.com\\/(?:watch\\?v=|embed\\/|shorts\\/)|youtu\\.be\\/)([A-Za-z0-9_-]{6,})/);
  if(yt) return '<iframe src="https://www.youtube.com/embed/'+yt[1]+'" style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px" allowfullscreen allow="accelerometer;autoplay;clipboard-write;encrypted-media;picture-in-picture"></iframe>';
  var vm=u.match(/vimeo\\.com\\/(\\d+)/);
  if(vm) return '<iframe src="https://player.vimeo.com/video/'+vm[1]+'" style="width:100%;aspect-ratio:16/9;border:0;border-radius:14px" allowfullscreen></iframe>';
  if(/\\.(mp4|webm|ogg)(\\?|$)/i.test(u)) return '<video src="'+esc(u)+'" controls style="width:100%;border-radius:14px"></video>';
  if(/\\.(png|jpe?g|webp|gif)(\\?|$)/i.test(u)) return '<img src="'+esc(u)+'" style="width:100%;border-radius:14px">';
  return '<a class="btn ghost sm" href="'+esc(u)+'" target="_blank" rel="noopener">فتح الرابط في نافذة جديدة</a>';
}
var NAVS={
  teacher:[['dashboard','لوحة المعلومات'],['courses','كورساتي'],['students','طلابي'],['schedule','جدولي وحصصي'],['exams','امتحاناتي'],['question-bank','بنك الأسئلة'],['grading','التصحيح'],['media','مركز الوسائط'],['earnings','الأرباح'],['assistant','المساعد الذكي'],['upload-files','ملفات الرفع'],['myusage','الاستخدام'],['account','حسابي']],
  student:[['dashboard','لوحة المعلومات'],['courses','كورساتي'],['schedule','جدولي وحصصي'],['exams','امتحاناتي'],['results','نتائجي'],['study-plan','خطة المذاكرة'],['placement','تحديد المستوى'],['review','المراجعة الذكية'],['assistant','المساعد الذكي'],['my-files','ملفاتي'],['myusage','الاستخدام'],['payments','المدفوعات'],['account','حسابي']]
};
function renderNav(active){
  var items=NAVS[P.role]||NAVS.student;
  $('#nav').innerHTML=items.map(function(it){return '<a href="#/'+it[0]+'" class="'+(active===it[0]?'active':'')+'"><span style="flex:1">'+esc(it[1])+'</span></a>';}).join('');
}
var VIEWS={};
async function render(){
  var hash=location.hash.replace(/^#\\/?/,'')||'dashboard';
  var parts=hash.split('/');
  var key=parts[0];
  renderNav(key);
  var v=$('#view');
  v.innerHTML='<div class="loading">جارٍ التحميل…</div>';
  var items=NAVS[P.role]||[];
  var title='لوحة التحكم';
  items.forEach(function(it){ if(it[0]===key) title=it[1]; });
  var EXTRA={lessons:'الدروس',course:'الكورس',lesson:'الدرس'};
  if(EXTRA[key]) title=EXTRA[key];
  $('#pageTitle').textContent=title;
  try{ if(VIEWS[key]) await VIEWS[key](v,parts.slice(1)); else v.innerHTML='<div class="panel"><p>القسم غير موجود.</p></div>'; }
  catch(e){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(e.message||e)+'</div></div>'; }
}
window.addEventListener('hashchange',render);
$('#logoutBtn').onclick=async function(){ await api('/api/auth/logout','POST',{}); location.href='/'; };
window.__PANEL_HELPERS__={api:api,esc:esc,toast:toast,money:money,dt:dt,pill:pill,arCount:arCount,modal:modal,close:close,embed:embed,VIEWS:VIEWS,render:render,$:$};
})();
`;
const PANEL_JS_2 = `
(function(){
var H=window.__PANEL_HELPERS__, api=H.api, esc=H.esc, toast=H.toast, money=H.money, dt=H.dt, pill=H.pill, modal=H.modal, close=H.close, embed=H.embed, VIEWS=H.VIEWS, $=H.$;
var P=window.__PANEL__;
function kpi(l,v,s){return '<div class="kpi"><span>'+esc(l)+'</span><b>'+esc(v)+'</b>'+(s?'<span>'+esc(s)+'</span>':'')+'</div>';}
var META=null;
async function meta(){ if(META) return META; var d=await api('/api/public/bootstrap'); META=d; return d; }
function opts(list,val,labelKey){ return (list||[]).map(function(x){return '<option value="'+esc(x.id)+'"'+(String(val||'')===String(x.id)?' selected':'')+'>'+esc(x[labelKey||'name_ar'])+'</option>';}).join(''); }

VIEWS.dashboard=async function(v){
  if(P.role==='teacher'){
    var d=await api('/api/teacher/dashboard');
    if(!d.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>';return;}
    var s=d.stats;
    v.innerHTML='<div class="kpis">'+kpi('طلابي',s.students)+kpi('كورساتي',s.courses,'منشور: '+s.published)+kpi('الدروس',s.lessons)+kpi('طلبات اشتراك معلقة',s.pending_subscriptions)+kpi('إيرادات كورساتي',money(s.revenue_cents))+kpi('مستحقاتي',money(s.dues_cents))+kpi('تم صرفه',money(s.paid_cents))+kpi('حصص قادمة',s.upcoming_sessions)+'</div>'+
    '<div class="panel" style="margin-top:1rem"><h3>ابدأ من هنا</h3><div style="display:flex;gap:.5rem;flex-wrap:wrap"><a class="btn sm" href="#/courses">كورساتي</a><a class="btn sm ghost" href="#/students">طلابي</a><a class="btn sm ghost" href="#/media">مركز الوسائط</a></div><p class="hint" style="margin-top:.6rem">الإيرادات والمستحقات تُحسب فقط من الاشتراكات التي وافق عليها الكنترول.</p></div>';
    return;
  }
  var s2=await api('/api/student/dashboard');
  if(!s2.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(s2.error)+'</div></div>';return;}
  var st=s2.stats;
  v.innerHTML='<div class="kpis">'+kpi('كورسات نشطة',st.courses_active)+kpi('دروس متاحة',st.lessons_total)+kpi('دروس مكتملة',st.lessons_completed)+kpi('نسبة التقدم',st.percent+'%')+'</div>'+
  '<div class="panel" style="margin-top:1rem"><h3>كورساتي</h3>'+(s2.enrollments.length?'<div class="table-wrap"><table><thead><tr><th>الكورس</th><th>الحالة</th><th>تاريخ الطلب</th><th></th></tr></thead><tbody>'+s2.enrollments.map(function(e){
    return '<tr><td>'+esc(e.title)+'</td><td>'+pill(e.status)+'</td><td>'+esc(dt(e.requested_at))+'</td><td>'+(e.status==='active'?'<a class="btn sm" href="#/course/'+esc(e.course_id)+'">دخول الكورس</a>':'<span class="muted" style="font-size:.8rem">يفتح بعد الموافقة</span>')+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لم تشترك في كورس بعد.</p><a class="btn sm" href="/courses">تصفح الكورسات</a></div>')+'</div>'+
  '<div class="panel"><h3>آخر الإشعارات</h3>'+(s2.notifications.length?s2.notifications.map(function(n){return '<div class="lesson-item"><div style="flex:1"><b>'+esc(n.title)+'</b><div class="muted" style="font-size:.83rem">'+esc(n.body||'')+'</div></div><span class="muted" style="font-size:.75rem">'+esc(dt(n.created_at))+'</span></div>';}).join(''):'<p class="muted">لا إشعارات.</p>')+'</div>';
};

VIEWS.courses=async function(v){
  if(P.role==='student'){
    var d=await api('/api/student/dashboard');
    var list=(d.enrollments||[]);
    v.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">كورساتي</h3><a class="btn sm soft" href="/courses" style="margin-inline-start:auto">تصفح كورسات جديدة</a></div>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>الكورس</th><th>الحالة</th><th>الدروس</th><th></th></tr></thead><tbody>'+list.map(function(e){
      return '<tr><td>'+esc(e.title)+'</td><td>'+pill(e.status)+'</td><td>'+esc(e.lessons_count||0)+'</td><td>'+(e.status==='active'?'<a class="btn sm" href="#/course/'+esc(e.course_id)+'">فتح</a>':'<span class="muted" style="font-size:.8rem">بانتظار الموافقة</span>')+'</td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا كورسات.</p></div>')+'</div>';
    return;
  }
  var r=await api('/api/teacher/courses');
  if(!r.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>';return;}
  v.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">كورساتي</h3><button class="btn sm soft" id="newCourse" style="margin-inline-start:auto">+ كورس جديد</button></div>'+
  (r.courses.length?'<div class="table-wrap"><table><thead><tr><th>الكورس</th><th>المادة / الصف</th><th>السعر</th><th>الدروس</th><th>الطلاب</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+r.courses.map(function(c){
    return '<tr><td>'+esc(c.title)+'</td><td class="muted" style="font-size:.8rem">'+esc(c.subject_name||'—')+' / '+esc(c.grade_name||'—')+'</td><td>'+money(c.price_cents)+'</td><td>'+c.lessons_total+'</td><td>'+c.students_total+'</td><td>'+pill(c.status)+'</td><td><button class="btn sm ghost" data-lessons="'+esc(c.id)+'">الدروس</button> <button class="btn sm ghost" data-edit="'+esc(c.id)+'">تعديل</button> <button class="btn sm danger" data-delc="'+esc(c.id)+'">حذف</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا كورسات بعد. ابدأ بإضافة كورس.</p></div>')+'</div>';
  async function courseForm(course){
    var m=await meta();
    var fields=[{n:'title',l:'اسم الكورس',r:true},{n:'price_cents',l:'السعر بالقروش (100 = جنيه)',t:'number'},
      {n:'subject_id',l:'المادة',sel:opts(m.subjects,course&&course.subject_id)},{n:'grade_id',l:'الصف',sel:opts(m.grades,course&&course.grade_id)},
      {n:'course_type',l:'نوع الكورس',sel:['recorded','live','hybrid','exam','workshop'].map(function(t){return '<option value="'+t+'"'+(course&&course.course_type===t?' selected':'')+'>'+t+'</option>';}).join('')},
      {n:'cover_url',l:'رابط صورة الكورس'},{n:'start_date',l:'تاريخ البداية',t:'date'},{n:'end_date',l:'تاريخ النهاية',t:'date'}];
    var html='<div class="form-grid">'+fields.map(function(f){
      var v=course?(course[f.n]===undefined?'':course[f.n]):'';
      if(f.sel) return '<div class="field"><label>'+f.l+'</label><select name="'+f.n+'"><option value="">اختر</option>'+f.sel+'</select></div>';
      return '<div class="field"><label>'+f.l+'</label><input name="'+f.n+'" type="'+(f.t||'text')+'" value="'+esc(v)+'"></div>';
    }).join('')+'<div class="field full"><label>وصف مختصر</label><input name="short_description" value="'+esc(course?course.short_description||'':'')+'"></div><div class="field full"><label>الوصف الكامل</label><textarea name="description">'+esc(course?course.description||'':'')+'</textarea></div></div><div id="mMsg" style="margin-top:.6rem"></div><div class="modal-actions"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn" id="save">حفظ</button></div>';
    modal(course?'تعديل كورس':'كورس جديد',html,function(root){
      root.querySelector('#cancel').onclick=close;
      root.querySelector('#save').onclick=async function(){
        var body={}; root.querySelectorAll('[name]').forEach(function(el){ body[el.name]=el.value; });
        var res=course?await api('/api/teacher/courses/'+course.id,'PATCH',body):await api('/api/teacher/courses','POST',body);
        if(res.ok){ toast(res.message||'تم الحفظ'); close(); VIEWS.courses(v); } else { var m2=root.querySelector('#mMsg'); m2.className='alert err'; m2.textContent=res.error; }
      };
    });
  }
  $('#newCourse').onclick=function(){ courseForm(null); };
  v.querySelectorAll('[data-edit]').forEach(function(b){ b.onclick=function(){ var c=r.courses.filter(function(x){return x.id===b.getAttribute('data-edit');})[0]; courseForm(c); }; });
  v.querySelectorAll('[data-delc]').forEach(function(b){ b.onclick=function(){
    confirmAction('حذف الكورس وكل دروسه وامتحاناته؟ لا يمكن الرجوع.', async function(){
      var res=await api('/api/teacher/courses/'+encodeURIComponent(b.getAttribute('data-delc')),'DELETE',{});
      if(!res.ok){ toast(res.error||'تعذر الحذف',false); return; }
      toast('تم حذف الكورس'); VIEWS.courses(v);
    });
  }; });
  v.querySelectorAll('[data-lessons]').forEach(function(b){ b.onclick=function(){ location.hash='#/lessons/'+b.getAttribute('data-lessons'); }; });
};

VIEWS.lessons=async function(v,args){
  var courseId=args[0];
  var d=await api('/api/teacher/courses/'+courseId+'/lessons');
  if(!d.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>'; return; }
  var mediaByLesson={};
  (d.media||[]).forEach(function(m){ (mediaByLesson[m.lesson_id]=mediaByLesson[m.lesson_id]||[]).push(m); });
  v.innerHTML='<div class="panel"><div class="toolbar"><a class="btn ghost sm" href="#/courses">→ رجوع</a><h3 style="margin:0">دروس: '+esc(d.course.title)+'</h3><button class="btn sm soft" id="addLesson" style="margin-inline-start:auto">+ درس</button></div>'+
  (d.lessons.length?d.lessons.map(function(l,i){
    var ms=mediaByLesson[l.id]||[];
    return '<div class="panel" style="box-shadow:none;border:1px solid var(--line)"><div style="display:flex;gap:.6rem;align-items:center;flex-wrap:wrap"><b>'+esc(l.title)+'</b>'+pill(l.status)+(l.is_free_preview?' <span class="pill ok">معاينة</span>':'')+'<span class="muted" style="font-size:.8rem">ترتيب '+l.sort_order+'</span><div style="margin-inline-start:auto;display:flex;gap:.4rem"><button class="btn sm ghost" data-editl="'+esc(l.id)+'">تعديل</button><button class="btn sm danger" data-dell="'+esc(l.id)+'">حذف</button></div></div>'+
    '<div class="muted" style="font-size:.84rem;margin:.3rem 0">'+esc(l.description||'')+'</div>'+
    (ms.length?ms.map(function(m){return '<div class="lesson-item"><span class="pill mut">'+esc(m.media_type)+'</span><a href="'+esc(m.url)+'" target="_blank" rel="noopener" style="flex:1;font-size:.82rem">'+esc(m.title||m.url)+'</a><button class="btn sm ghost" data-delm="'+esc(m.id)+'">حذف</button></div>';}).join(''):'<p class="hint">لا روابط بعد.</p>')+
    '<button class="btn sm" data-addm="'+esc(l.id)+'" style="margin-top:.4rem">+ إضافة رابط</button></div>';
  }).join(''):'<div class="empty"><p>لا دروس. أضف الدرس الأول.</p></div>')+'</div>';
  function lessonForm(l){
    var html='<div class="form-grid"><div class="field full"><label>عنوان الدرس</label><input name="title" value="'+esc(l?l.title:'')+'"></div>'+
    '<div class="field full"><label>الوصف</label><textarea name="description">'+esc(l?l.description||'':'')+'</textarea></div>'+
    '<div class="field"><label>الترتيب</label><input name="sort_order" type="number" value="'+esc(l?l.sort_order:0)+'"></div>'+
    '<div class="field"><label>الحالة</label><select name="status"><option value="draft"'+(l&&l.status==='draft'?' selected':'')+'>مسودة</option><option value="published"'+(l&&l.status==='published'?' selected':'')+'>منشور</option><option value="hidden"'+(l&&l.status==='hidden'?' selected':'')+'>مخفي</option></select></div>'+
    '<div class="field"><label>معاينة مجانية</label><select name="is_free_preview"><option value="">لا</option><option value="1"'+(l&&l.is_free_preview?' selected':'')+'>نعم</option></select></div>'+
    '<div class="field"><label>متاح من تاريخ</label><input name="available_from" type="date" value="'+esc(l&&l.available_from?String(l.available_from).slice(0,10):'')+'"></div></div><div id="mMsg" style="margin-top:.6rem"></div><div class="modal-actions"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn" id="save">حفظ</button></div>';
    modal(l?'تعديل درس':'درس جديد',html,function(root){
      root.querySelector('#cancel').onclick=close;
      root.querySelector('#save').onclick=async function(){
        var body={}; root.querySelectorAll('[name]').forEach(function(el){body[el.name]=el.value;});
        var res=l?await api('/api/teacher/courses/'+courseId+'/lessons/'+l.id,'PATCH',body):await api('/api/teacher/courses/'+courseId+'/lessons','POST',body);
        if(res.ok){ toast('تم الحفظ'); close(); VIEWS.lessons(v,args); } else { var m=root.querySelector('#mMsg'); m.className='alert err'; m.textContent=res.error; }
      };
    });
  }
  $('#addLesson').onclick=function(){ lessonForm(null); };
  v.querySelectorAll('[data-editl]').forEach(function(b){ b.onclick=function(){ lessonForm(d.lessons.filter(function(x){return x.id===b.getAttribute('data-editl');})[0]); }; });
  v.querySelectorAll('[data-dell]').forEach(function(b){ b.onclick=function(){ modal('تأكيد','<p>حذف الدرس؟</p><div class="modal-actions"><button class="btn ghost" id="no">إلغاء</button><button class="btn danger" id="yes">حذف</button></div>',function(root){ root.querySelector('#no').onclick=close; root.querySelector('#yes').onclick=async function(){ var res=await api('/api/teacher/courses/'+courseId+'/lessons/'+b.getAttribute('data-dell'),'DELETE'); if(res.ok){ toast('تم الحذف'); close(); VIEWS.lessons(v,args);} else toast(res.error,false); }; }); }; });
  v.querySelectorAll('[data-delm]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/teacher/media/'+b.getAttribute('data-delm'),'DELETE'); if(res.ok){ toast('تم الحذف'); VIEWS.lessons(v,args);} else toast(res.error,false); }; });
  v.querySelectorAll('[data-addm]').forEach(function(b){ b.onclick=async function(){
    var mc=await api('/api/media-center');
    var provs=(mc.providers||[]).map(function(p){return '<option value="'+esc(p.id)+'">'+esc(p.name)+'</option>';}).join('');
    var html='<div class="field"><label>موقع الاستضافة</label><select name="provider_id"><option value="">بدون</option>'+provs+'</select></div>'+
    '<div class="field" style="margin-top:.5rem"><label>نوع الوسيط</label><select name="media_type"><option value="video">فيديو</option><option value="image">صورة</option><option value="file">ملف</option><option value="link">رابط</option></select></div>'+
    '<div class="field" style="margin-top:.5rem"><label>الرابط</label><input name="url" placeholder="https://..."></div>'+
    '<div class="field" style="margin-top:.5rem"><label>عنوان الرابط</label><input name="title"></div>'+
    '<p class="hint">ارفع الملف على موقع الاستضافة وانسخ الرابط والصقه هنا. رفع الملفات من الجهاز غير مفعّل.</p><div id="mMsg" style="margin-top:.5rem"></div><div class="modal-actions"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn" id="save">إضافة</button></div>';
    modal('إضافة رابط للدرس',html,function(root){
      root.querySelector('#cancel').onclick=close;
      root.querySelector('#save').onclick=async function(){
        var body={}; root.querySelectorAll('[name]').forEach(function(el){body[el.name]=el.value;});
        var res=await api('/api/teacher/lessons/'+b.getAttribute('data-addm')+'/media','POST',body);
        if(res.ok){ toast('تم إضافة الرابط'); close(); VIEWS.lessons(v,args);} else { var m=root.querySelector('#mMsg'); m.className='alert err'; m.textContent=res.error; }
      };
    });
  }; });
};
})();
`;
const PANEL_JS_3 = `
(function(){
var H=window.__PANEL_HELPERS__, api=H.api, esc=H.esc, toast=H.toast, money=H.money, dt=H.dt, pill=H.pill, modal=H.modal, close=H.close, embed=H.embed, VIEWS=H.VIEWS, $=H.$;
var P=window.__PANEL__;

VIEWS.students=async function(v){
  var d=await api('/api/teacher/students');
  if(!d.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>';return;}
  v.innerHTML='<div class="panel"><h3>طلابي</h3><p class="hint">يظهر هنا فقط الطلاب المشتركون في كورساتك.</p>'+
  (d.students.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الكورس</th><th>الصف</th><th>الهاتف</th><th>ولي الأمر</th><th>الحالة</th><th>الطلب</th></tr></thead><tbody>'+d.students.map(function(s){
    return '<tr><td>'+esc(s.full_name)+'<div class="muted" style="font-size:.75rem">'+esc(s.student_code||'')+' · '+esc(s.email)+'</div></td><td>'+esc(s.course_title)+'</td><td>'+esc(s.grade_name||'—')+'</td><td>'+esc(s.phone||'—')+'</td><td>'+esc(s.parent_phone||'—')+'</td><td>'+pill(s.status)+'</td><td class="muted" style="font-size:.78rem">'+esc(dt(s.requested_at))+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا طلاب بعد.</p></div>')+'</div>';
};

VIEWS.media=async function(v){
  var d=await api('/api/media-center');
  if(!d.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>';return;}
  var st=d.storage||{};
  v.innerHTML='<div class="panel"><h3>مركز الوسائط والروابط</h3><p class="hint">ارفع الفيديو أو الصورة على أحد المواقع التالية، انسخ الرابط، ثم أضفه إلى الدرس من صفحة الدروس.</p>'+
  '<div class="alert '+(st.storage&&st.storage.enabled?'ok':'info')+'">'+esc(st.message||'')+'</div>'+
  '<div class="table-wrap"><table><thead><tr><th>الموقع</th><th>الوصف</th><th>الأنواع</th><th></th></tr></thead><tbody>'+
  (d.providers||[]).map(function(p){return '<tr><td><b>'+esc(p.name)+'</b></td><td class="muted" style="font-size:.82rem">'+esc(p.description||'')+'</td><td class="muted" style="font-size:.8rem">'+esc(p.supported_types||'')+'</td><td><a class="btn sm ghost" href="'+esc(p.url)+'" target="_blank" rel="noopener">فتح</a></td></tr>';}).join('')+
  '</tbody></table></div></div>';
};

VIEWS.earnings=async function(v){
  var d=await api('/api/teacher/earnings');
  if(!d.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>';return;}
  var t=d.totals||{};
  v.innerHTML='<div class="kpis">'+'<div class="kpi"><span>مستحق</span><b>'+money(t.due)+'</b></div><div class="kpi"><span>تم صرفه</span><b>'+money(t.paid)+'</b></div></div>'+
  '<div class="panel" style="margin-top:1rem"><h3>سجل المستحقات</h3>'+(d.earnings.length?'<div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>الكورس</th><th>قيمة الاشتراك</th><th>نسبتي</th><th>نصيبي</th><th>الحالة</th></tr></thead><tbody>'+d.earnings.map(function(e){
    return '<tr><td>'+esc(dt(e.tx_date||e.created_at))+'</td><td>'+esc(e.course_title||'—')+'</td><td>'+money(e.gross_cents)+'</td><td>'+esc(e.teacher_percent)+'%</td><td>'+money(e.amount_cents)+'</td><td>'+pill(e.status)+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا مستحقات بعد. تُحسب بعد موافقة الكنترول على اشتراكات كورساتك.</p></div>')+'</div>';
};

VIEWS.payments=async function(v){
  var d=await api('/api/student/dashboard');
  var list=d.payments||[];
  v.innerHTML='<div class="panel"><h3>مدفوعاتي</h3>'+(list.length?'<div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>الكورس</th><th>المبلغ</th><th>الحالة</th></tr></thead><tbody>'+list.map(function(p){
    return '<tr><td>'+esc(dt(p.created_at))+'</td><td>'+esc(p.title)+'</td><td>'+money(p.amount_cents)+'</td><td>'+pill(p.status)+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا مدفوعات بعد.</p></div>')+'</div>';
};

VIEWS.account=async function(v){
  var d=await api('/api/auth/me');
  var o=await api('/api/me/overview');
  v.innerHTML='<div class="panel"><h3>بياناتي</h3><div class="form-grid"><div><b>الاسم</b><div class="muted">'+esc(d.user.full_name)+'</div></div><div><b>البريد</b><div class="muted">'+esc(d.user.email)+'</div></div><div><b>الهاتف</b><div class="muted">'+esc(d.user.phone||'—')+'</div></div><div><b>الدور</b><div class="muted">'+esc(d.user.role_name)+'</div></div></div></div>'+
  '<div class="panel"><h3>تغيير كلمة المرور</h3><div class="form-grid"><div class="field"><label>الحالية</label><input type="password" id="pwCur"></div><div class="field"><label>الجديدة</label><input type="password" id="pwNew"></div><div class="field"><label>تأكيد الجديدة</label><input type="password" id="pwNew2"></div></div><div id="pwMsg" style="margin-top:.5rem"></div><button class="btn" id="pwSave" style="margin-top:.6rem">تغيير</button></div>';
  $('#pwSave').onclick=async function(){
    var res=await api('/api/auth/change-password','POST',{current_password:$('#pwCur').value,new_password:$('#pwNew').value,new_password_confirm:$('#pwNew2').value});
    var m=$('#pwMsg'); m.className='alert '+(res.ok?'ok':'err'); m.textContent=res.ok?'تم تغيير كلمة المرور':res.error;
  };
};

VIEWS.course=async function(v,args){
  var id=args[0];
  var d=await api('/api/student/courses/'+id);
  if(!d.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>';return;}
  var c=d.course;
  var gate=d.can_access?'':'<div class="alert info">محتوى الكورس يُفتح بعد موافقة الكنترول على اشتراكك. الدروس المعلّمة بـ «معاينة» متاحة الآن.</div>';
  v.innerHTML='<div class="panel"><div class="toolbar"><a class="btn ghost sm" href="#/courses">→ رجوع</a><h3 style="margin:0">'+esc(c.title)+'</h3></div>'+gate+
  (d.lessons.length?d.lessons.map(function(l,i){
    return '<div class="lesson-item"><div class="lesson-num">'+(i+1)+'</div><div style="flex:1"><b>'+esc(l.title)+'</b>'+(l.is_free_preview?' <span class="pill ok">معاينة</span>':'')+(l.completed?' <span class="pill ok">مكتمل</span>':'')+'<div class="muted" style="font-size:.82rem">'+esc(l.description||'')+'</div></div>'+(l.unlocked?'<a class="btn sm" href="#/lesson/'+esc(l.id)+'">فتح</a>':'<span class="pill mut">مغلق</span>')+'</div>';
  }).join(''):'<div class="empty"><p>لا دروس منشورة بعد.</p></div>')+
  (!d.can_access?'<div style="margin-top:1rem"><button class="btn" id="subscribe">طلب اشتراك</button></div>':'')+'</div>';
  var btn=$('#subscribe');
  if(btn) btn.onclick=async function(){
    var b=await api('/api/student/payment-methods');
    var methods=(b.methods||[]);
    if(!methods.length){ modal('طلب اشتراك','<div class="alert err">لا توجد وسيلة دفع مضافة. تواصل مع إدارة الأكاديمية.</div><div class="modal-actions"><button class="btn" id="cancel">حسنًا</button></div>',function(r){r.querySelector('#cancel').onclick=close;}); return; }
    var html='<p class="hint">السعر: '+money(c.price_cents)+'. حوّل المبلغ على إحدى الوسائل ثم اكتب رقم العملية.</p>'+
    methods.map(function(m){return '<div class="card" style="box-shadow:none;margin-bottom:.5rem"><b>'+esc(m.name)+'</b><div class="muted" style="font-size:.85rem">'+esc(m.account_ref||'')+'</div>'+(m.instructions?'<div class="hint">'+esc(m.instructions)+'</div>':'')+'</div>';}).join('')+
    '<div class="field" style="margin-top:.6rem"><label>وسيلة الدفع</label><select name="method_id">'+methods.map(function(m){return '<option value="'+esc(m.id)+'">'+esc(m.name)+'</option>';}).join('')+'</select></div>'+
    '<div class="field" style="margin-top:.5rem"><label>رقم العملية / المرجع</label><input name="reference"></div>'+
    '<div class="field" style="margin-top:.5rem"><label>ملاحظة</label><input name="note"></div><div id="mMsg" style="margin-top:.5rem"></div>'+
    '<div class="modal-actions"><button class="btn ghost" id="cancel">إلغاء</button><button class="btn" id="send">إرسال الطلب</button></div>';
    modal('طلب اشتراك في '+c.title,html,function(root){
      root.querySelector('#cancel').onclick=close;
      root.querySelector('#send').onclick=async function(){
        var body={course_id:id,method_id:root.querySelector('[name=method_id]').value,reference:root.querySelector('[name=reference]').value,note:root.querySelector('[name=note]').value};
        var res=await api('/api/student/subscribe','POST',body);
        if(res.ok){ toast(res.message); close(); VIEWS.course(v,args); } else { var m=root.querySelector('#mMsg'); m.className='alert err'; m.textContent=res.error; }
      };
    });
  };
};

VIEWS.lesson=async function(v,args){
  var id=args[0];
  var d=await api('/api/student/lessons/'+id);
  if(!d.ok){v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>';return;}
  var l=d.lesson;
  var media=(d.media||[]);
  var next=(d.siblings||[]).filter(function(s){return s.sort_order>l.sort_order;})[0];
  v.innerHTML='<div class="panel"><div class="toolbar"><a class="btn ghost sm" href="#/course/'+esc(l.course_id)+'">→ رجوع للكورس</a><h3 style="margin:0">'+esc(l.title)+'</h3></div>'+
  (media.length?media.map(function(m){return '<div style="margin-bottom:.8rem">'+embed(m.url)+'</div>';}).join(''):'<div class="alert info">لم يُضف المدرس رابطًا لهذا الدرس بعد.</div>')+
  '<div class="muted" style="margin:.6rem 0;white-space:pre-line">'+esc(l.description||'')+'</div>'+
  '<div style="display:flex;gap:.5rem;flex-wrap:wrap;margin-top:.8rem"><button class="btn sm" id="done">تحديد كمكتمل</button>'+(next?'<a class="btn sm ghost" href="#/lesson/'+esc(next.id)+'">الدرس التالي</a>':'')+'</div></div>';
  $('#done').onclick=async function(){
    var res=await api('/api/student/lessons/'+id+'/progress','POST',{position_seconds:0,is_completed:1});
    if(res.ok){ toast('تم تسجيل إتمام الدرس'); } else toast(res.error,false);
  };
};
H.render();
})();
`;
async function panelData(env, auth) {
  return await getSettings(env);
}
const ADMIN_JS_PART3 = `
(function(){
var H=window.__ACAD_ADMIN__; var api=H.api, esc=H.esc, toast=H.toast, modal=H.modal, closeModal=H.closeModal, formHtml=H.formHtml, readForm=H.readForm, confirmAction=H.confirmAction, statusPill=H.statusPill, fmtDate=H.fmtDate, money=H.money, has=H.has, VIEWS=H.VIEWS;
VIEWS.courses=async function(view){
  var r=await api('/api/admin/courses');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var list=r.data.courses||[];
  var META={subjects:[],grades:[],teachers:[]};
  async function loadMeta(){
    if(META.subjects.length) return META;
    var boot=await api('/api/public/bootstrap');
    if(boot.data&&boot.data.ok){ META.subjects=boot.data.subjects||[]; META.grades=boot.data.grades||[]; }
    var us=await api('/api/admin/users?role=teacher&limit=100');
    META.teachers=(us.data&&us.data.users)||[];
    return META;
  }
  function opts(list,empty,labelKey,sel){ return '<option value="">'+esc(empty)+'</option>'+(list||[]).map(function(o){ return '<option value="'+esc(o.id)+'"'+(sel&&String(sel)===String(o.id)?' selected':'')+'>'+esc(o[labelKey||'name_ar']||o.full_name||'')+'</option>'; }).join(''); }
  function openNewCourse(cur){
    loadMeta().then(function(m){
      var v=cur||{};
      modal(cur?'تعديل الكورس':'كورس جديد','<form id="ncF">'+
      '<label>اسم الكورس</label><input name="title" value="'+esc(v.title||'')+'" required>'+
      '<label>المدرس</label><select name="teacher_user_id">'+opts(m.teachers,'بدون مدرس','full_name')+'</select>'+
      '<label>المادة</label><select name="subject_id">'+opts(m.subjects,'بدون مادة',null,v.subject_id)+'</select>'+
      '<label>الصف</label><select name="grade_id">'+opts(m.grades,'بدون صف',null,v.grade_id)+'</select>'+
      '<label>السعر بالقروش (100 = جنيه)</label><input name="price_cents" type="number" min="0" value="'+esc(v.price_cents||0)+'">'+
      '<label>نوع الكورس</label><select name="course_type"><option value="recorded">مسجل</option><option value="live">مباشر</option><option value="hybrid">مختلط</option><option value="exam">امتحان</option><option value="workshop">ورشة</option></select>'+
      '<label>رابط صورة الكورس</label><input name="cover_url" value="'+esc(v.cover_url||'')+'" placeholder="https://...">'+
      '<label>وصف مختصر</label><input name="short_description" value="'+esc(v.short_description||'')+'">'+
      '<label>الوصف الكامل</label><textarea name="description" rows="3">'+esc(v.description||'')+'</textarea>'+
      '<label>حالة الكورس</label><select name="status"><option value="draft">مسودة</option><option value="published">منشور</option></select>'+
      '<div class="row"><button class="btn" type="submit">حفظ</button> <button class="btn ghost" type="button" id="ncC">إلغاء</button></div></form>',function(mm){
        mm.querySelector('#ncC').onclick=function(){ closeModal(); };
        mm.querySelector('#ncF').onsubmit=async function(e){
          e.preventDefault();
          var b=readForm(this);
          var res=cur?await api('/api/admin/courses/'+encodeURIComponent(cur.id),'PATCH',b):await api('/api/admin/courses','POST',b);
          if(!res.data.ok){ toast(res.data.error,false); return; }
          closeModal(); toast('تم إنشاء الكورس'); VIEWS.courses(view);
        };
      });
    });
  }
  view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">الكورسات</h3><button class="btn sm" id="newCourse">كورس جديد</button></div><p class="hint">النشر يتم بعد مراجعة الكورس. سياسة النشر: لوحة التحكم ← الإعدادات.</p>'+
  (list.length?'<div class="table-wrap"><table><thead><tr><th>الكورس</th><th>المدرس</th><th>المادة / الصف</th><th>السعر</th><th>الدروس</th><th>الطلاب</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(c){
    return '<tr><td>'+esc(c.title)+'</td><td>'+esc(c.teacher_name||'—')+'</td><td class="muted" style="font-size:.8rem">'+esc(c.subject_name||'—')+' / '+esc(c.grade_name||'—')+'</td><td>'+money(c.price_cents)+'</td><td>'+esc(c.lessons_count||0)+'</td><td>'+esc(c.students_total||0)+'</td><td>'+statusPill(c.status)+'</td><td>'+
      (c.status!=='published'?'<button class="btn sm" data-pub="'+esc(c.id)+'">نشر</button> ':'<button class="btn sm ghost" data-sus="'+esc(c.id)+'">إيقاف</button> ')+
      '<button class="btn sm ghost" data-les="'+esc(c.id)+'">الدروس</button> <button class="btn sm ghost" data-cedit="'+esc(c.id)+'">تعديل</button> <button class="btn sm danger" data-cdel="'+esc(c.id)+'">حذف</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">📚</div><p>لا كورسات بعد.</p></div>')+'</div>';
  view.querySelectorAll('[data-pub]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/admin/courses/'+b.getAttribute('data-pub')+'/status','POST',{status:'published'}); if(res.data.ok){ toast('تم النشر'); VIEWS.courses(view); } else toast(res.data.error,false); }; });
  view.querySelectorAll('[data-sus]').forEach(function(b){ b.onclick=function(){ confirmAction('إيقاف نشر الكورس؟', async function(){ var res=await api('/api/admin/courses/'+b.getAttribute('data-sus')+'/status','POST',{status:'suspended'}); if(res.data.ok){ toast('تم الإيقاف'); VIEWS.courses(view); } else toast(res.data.error,false); }); }; });
  view.querySelector('#newCourse').onclick=function(){ openNewCourse(null); };
  view.querySelectorAll('[data-cedit]').forEach(function(b){ b.onclick=async function(){
    var id=b.getAttribute('data-cedit');
    var rr=await api('/api/admin/courses/'+encodeURIComponent(id)+'/edit');
    if(!rr.data.ok){ toast(rr.data.error,false); return; }
    openNewCourse(rr.data.course);
  }; });
  view.querySelectorAll('[data-cdel]').forEach(function(b){ b.onclick=function(){
    confirmAction('حذف الكورس وكل دروسه وامتحاناته واشتراكاته؟ لا يمكن الرجوع.', async function(){
      var res=await api('/api/admin/courses/'+encodeURIComponent(b.getAttribute('data-cdel')),'DELETE',{});
      if(!res.data.ok){ toast(res.data.error,false); return; }
      toast('تم حذف الكورس'); VIEWS.courses(view);
    });
  }; });
  view.querySelectorAll('[data-les]').forEach(function(b){ b.onclick=function(){ openLessons(b.getAttribute('data-les')); }; });
  async function openLessons(courseId){
    var d=await api('/api/admin/courses/'+courseId+'/lessons');
    if(!d.data.ok){ toast(d.data.error,false); return; }
    var lessons=d.data.lessons||[];
    var rows=lessons.map(function(l){ return '<div class="lesson-item"><b style="flex:1">'+esc(l.title)+'</b>'+statusPill(l.status)+'</div>'; }).join('')||'<p class="muted">لا دروس بعد.</p>';
    modal('دروس الكورس', rows+
      '<form id="nlF" style="margin-top:.8rem;border-top:1px solid #eee;padding-top:.8rem">'+
      '<label>عنوان الدرس</label><input name="title" required>'+
      '<label>وصف الدرس</label><input name="description">'+
      '<label>رابط الفيديو (يوتيوب أو فيميو أو MP4)</label><input name="url" placeholder="https://www.youtube.com/watch?v=...">'+
      '<label>الحالة</label><select name="status"><option value="published">منشور</option><option value="draft">مسودة</option></select>'+
      '<div class="row"><button class="btn sm" type="submit">إضافة الدرس</button> <button class="btn sm ghost" type="button" id="nlC">إغلاق</button></div></form>',function(mm){
        mm.querySelector('#nlC').onclick=function(){ closeModal(); };
        mm.querySelector('#nlF').onsubmit=async function(e){
          e.preventDefault();
          var b=readForm(this);
          var url=b.url; delete b.url;
          var res=await api('/api/admin/courses/'+courseId+'/lessons','POST',b);
          if(!res.data.ok){ toast(res.data.error,false); return; }
          var lid=(res.data.lesson&&res.data.lesson.id)||res.data.id;
          if(url&&lid){
            var mr=await api('/api/admin/lessons/'+lid+'/media','POST',{url:url,media_type:'video'});
            if(!mr.data.ok){ toast('أُنشئ الدرس لكن الرابط لم يُربط: '+(mr.data.error||''),false); }
          }
          toast('تم إضافة الدرس'); closeModal(); openLessons(courseId); VIEWS.courses(view);
        };
      });
  }
};
VIEWS.subscriptions=async function(view){
  var st='pending';
  async function draw(){
    var r=await api('/api/admin/subscriptions?status='+st);
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var list=r.data.subscriptions||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">الاشتراكات</h3><select id="subStatus" style="margin-inline-start:auto">'+['pending','active','rejected','expired','suspended'].map(function(s){return '<option value="'+s+'"'+(st===s?' selected':'')+'>'+s+'</option>';}).join('')+'</select></div>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الكورس</th><th>المبلغ</th><th>وسيلة الدفع</th><th>المرجع</th><th>الحالة</th><th>التاريخ</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(s){
      return '<tr><td>'+esc(s.student_name)+'<div class="muted" style="font-size:.75rem">'+esc(s.student_email||'')+'</div></td><td>'+esc(s.course_title)+'</td><td>'+money(s.price_cents||s.course_price)+'</td><td>'+esc(s.method_name||'—')+'</td><td class="muted" style="font-size:.8rem">'+esc(s.reference||'—')+'</td><td>'+statusPill(s.status)+'</td><td class="muted" style="font-size:.78rem">'+esc(fmtDate(s.requested_at))+'</td><td>'+(s.status==='pending'?'<button class="btn sm" data-ok="'+esc(s.id)+'">موافقة</button> <button class="btn sm danger" data-no="'+esc(s.id)+'">رفض</button>':'—')+'</td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">💳</div><p>لا طلبات في هذه الحالة.</p></div>')+'</div>';
    view.querySelector('#subStatus').onchange=function(e){ st=e.target.value; draw(); };
    view.querySelectorAll('[data-ok]').forEach(function(b){ b.onclick=function(){ confirmAction('تفعيل الاشتراك وتسجيل العملية المالية؟', async function(){ var res=await api('/api/admin/subscriptions/'+b.getAttribute('data-ok'),'POST',{action:'approve'}); if(res.data.ok){ toast('تم التفعيل'); draw(); } else toast(res.data.error,false); }); }; });
    view.querySelectorAll('[data-no]').forEach(function(b){ b.onclick=function(){ confirmAction('رفض الطلب؟', async function(){ var res=await api('/api/admin/subscriptions/'+b.getAttribute('data-no'),'POST',{action:'reject'}); if(res.data.ok){ toast('تم الرفض'); draw(); } else toast(res.data.error,false); }); }; });
  }
  draw();
};
VIEWS.payments=async function(view){
  var r=await api('/api/admin/payments');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var t=r.data.totals||{};
  view.innerHTML='<div class="kpis"><div class="kpi"><span>إجمالي المدفوعات</span><b>'+money(t.total)+'</b></div><div class="kpi"><span>عدد العمليات</span><b>'+esc(t.c||0)+'</b></div></div>'+
  '<div class="panel" style="margin-top:1rem"><h3>المدفوعات</h3>'+(r.data.payments.length?'<div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>الطالب</th><th>الكورس</th><th>المبلغ</th><th>المرجع</th><th>الحالة</th></tr></thead><tbody>'+r.data.payments.map(function(p){
    return '<tr><td>'+esc(fmtDate(p.created_at))+'</td><td>'+esc(p.student_name)+'</td><td>'+esc(p.course_title)+'</td><td>'+money(p.amount_cents)+'</td><td class="muted" style="font-size:.8rem">'+esc(p.reference||'—')+'</td><td>'+statusPill(p.status)+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="muted">لا مدفوعات بعد.</p>')+'</div>';
};
VIEWS.finance=async function(view){
  var r=await api('/api/admin/finance');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var t=r.data.totals||{};
  view.innerHTML='<div class="kpis"><div class="kpi"><span>إجمالي الإيرادات</span><b>'+money(t.gross)+'</b></div><div class="kpi"><span>نصيب الأكاديمية</span><b>'+money(t.academy)+'</b></div><div class="kpi"><span>نصيب المدرسين</span><b>'+money(t.teachers)+'</b></div></div>'+
  '<div class="panel" style="margin-top:1rem"><h3>مستحقات المدرسين</h3>'+(r.data.teacher_dues.length?'<div class="table-wrap"><table><thead><tr><th>المدرس</th><th>مستحق</th><th>تم صرفه</th><th></th></tr></thead><tbody>'+r.data.teacher_dues.map(function(d){
    return '<tr><td>'+esc(d.full_name)+'</td><td>'+money(d.due)+'</td><td>'+money(d.paid)+'</td><td>'+(d.due>0?'<button class="btn sm" data-settle="'+esc(d.teacher_user_id)+'">تسجيل صرف</button>':'—')+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="muted">لا مستحقات.</p>')+'</div>'+
  '<div class="panel"><h3>العمليات المالية</h3>'+(r.data.transactions.length?'<div class="table-wrap"><table><thead><tr><th>التاريخ</th><th>النوع</th><th>الكورس</th><th>الإجمالي</th><th>نسبة الأكاديمية</th><th>نصيب المدرس</th></tr></thead><tbody>'+r.data.transactions.map(function(x){
    return '<tr><td>'+esc(fmtDate(x.created_at))+'</td><td>'+esc(x.tx_type)+'</td><td>'+esc(x.course_title||'—')+'</td><td>'+money(x.gross_cents)+'</td><td>'+money(x.academy_cents)+' ('+esc(x.academy_percent)+'%)</td><td>'+money(x.teacher_cents)+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="muted">لا عمليات.</p>')+'</div>';
  view.querySelectorAll('[data-settle]').forEach(function(b){ b.onclick=function(){ confirmAction('تسجيل صرف كل المستحقات لهذا المدرس؟', async function(){ var res=await api('/api/admin/finance/settle/'+b.getAttribute('data-settle'),'POST',{}); if(res.data.ok){ toast('تم التسجيل'); VIEWS.finance(view); } else toast(res.data.error,false); }); }; });
};
})();
`;
function minutesBetween(a, b) { return Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000); }

function sessionTimes(body, settings) {
  const date = str(body.session_date, 20);
  const startTime = str(body.start_time, 10);
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) fail('التاريخ غير صحيح (YYYY-MM-DD)');
  if (!startTime || !/^\d{2}:\d{2}$/.test(startTime)) fail('الوقت غير صحيح (HH:MM)');
  const minutes = parseInt(body.duration_minutes || settings.default_session_minutes || 60, 10) || 60;
  if (minutes < 15 || minutes > 480) fail('مدة الحصة يجب أن تكون بين 15 و 480 دقيقة');
  const startAt = new Date(date + 'T' + startTime + ':00+02:00').toISOString();
  const endAt = new Date(new Date(startAt).getTime() + minutes * 60000).toISOString();
  return { date, startAt, endAt, minutes };
}

async function assertNoTeacherClash(env, teacherId, startAt, endAt, excludeId) {
  if (!teacherId) return;
  const clash = await first(env, "SELECT id, title, start_at, end_at FROM sessions WHERE teacher_user_id = ? AND status != 'canceled' AND id != ? AND start_at < ? AND end_at > ? LIMIT 1", [teacherId, excludeId || '', endAt, startAt]);
  if (clash) fail('تعارض مواعيد: للمدرس حصة أخرى في نفس الوقت (' + clash.title + ' — ' + cairoDisplay(clash.start_at) + ')', 409);
}

async function adminSchedules(env) {
  const rows = await all(env, 'SELECT s.*, u.full_name AS teacher_name, c.title AS course_title, sub.name_ar AS subject_name, g.name_ar AS grade_name FROM schedules s LEFT JOIN users u ON u.id = s.teacher_user_id LEFT JOIN courses c ON c.id = s.course_id LEFT JOIN subjects sub ON sub.id = s.subject_id LEFT JOIN grades g ON g.id = s.grade_id ORDER BY s.created_at DESC LIMIT 200');
  return { ok: true, schedules: rows };
}

async function saveSchedule(env, request, auth, id, body) {
  const settings = await getSettings(env);
  const title = str(body.title, 150);
  if (!title) fail('اكتب عنوان الجدول');
  const teacherId = str(body.teacher_user_id, 40);
  if (!teacherId) fail('اختر المدرس');
  const teacher = await first(env, "SELECT u.id FROM users u JOIN roles r ON r.id = u.role_id WHERE u.id = ? AND r.role_key = 'teacher'", [teacherId]);
  if (!teacher) fail('المدرس غير موجود');
  const weekday = parseInt(body.weekday, 10);
  if (isNaN(weekday) || weekday < 0 || weekday > 6) fail('اختر يوم الأسبوع');
  const startTime = str(body.start_time, 10);
  if (!/^\d{2}:\d{2}$/.test(startTime)) fail('الوقت غير صحيح');
  const duration = parseInt(body.duration_minutes || settings.default_session_minutes || 60, 10) || 60;
  const capacity = parseInt(body.capacity || settings.default_session_capacity || 20, 10) || 20;
  if (capacity < 1 || capacity > 500) fail('السعة غير صحيحة');
  const meetingUrl = str(body.meeting_url, 500);
  if (meetingUrl && !/^https?:\/\//i.test(meetingUrl)) fail('رابط الحضور يجب أن يبدأ بـ http أو https');
  const mode = str(body.mode, 10) || 'online';
  if (!['online', 'onsite'].includes(mode)) fail('نوع الحصة غير صحيح');
  const isPaid = body.is_paid ? 1 : 0;
  const priceCents = parseInt(body.price_cents || 0, 10) || 0;
  const repeat = body.repeat_weekly ? 1 : 0;
  const ts = nowIso();
  const courseId = str(body.course_id, 40) || null;
  if (id) {
    const row = await first(env, 'SELECT * FROM schedules WHERE id = ?', [id]);
    if (!row) fail('الجدول غير موجود', 404);
    await run(env, 'UPDATE schedules SET title = ?, course_id = ?, teacher_user_id = ?, subject_id = ?, grade_id = ?, weekday = ?, start_time = ?, duration_minutes = ?, capacity = ?, meeting_url = ?, mode = ?, is_paid = ?, price_cents = ?, repeat_weekly = ?, updated_at = ? WHERE id = ?', [
      title, courseId, teacherId, str(body.subject_id, 40) || null, str(body.grade_id, 40) || null, weekday, startTime, duration, capacity, meetingUrl, mode, isPaid, priceCents, repeat, ts, id
    ]);
    await logActivity(env, request, auth.user, 'schedule.update', 'schedule', id, { title });
    return jsonResponse({ ok: true, id, message: 'تم تحديث الجدول' });
  }
  const newIdValue = newId('sch');
  await run(env, 'INSERT INTO schedules (id, title, course_id, teacher_user_id, subject_id, grade_id, weekday, start_time, duration_minutes, capacity, meeting_url, mode, is_paid, price_cents, repeat_weekly, status, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
    newIdValue, title, courseId, teacherId, str(body.subject_id, 40) || null, str(body.grade_id, 40) || null, weekday, startTime, duration, capacity, meetingUrl, mode, isPaid, priceCents, repeat, 'active', auth.user.id, ts, ts
  ]);
  await logActivity(env, request, auth.user, 'schedule.create', 'schedule', newIdValue, { title });
  return jsonResponse({ ok: true, id: newIdValue, message: 'تم إنشاء الجدول' });
}

async function generateSessions(env, request, auth, scheduleId, body) {
  const schedule = await first(env, 'SELECT * FROM schedules WHERE id = ?', [scheduleId]);
  if (!schedule) fail('الجدول غير موجود', 404);
  const weeks = Math.min(26, Math.max(1, parseInt(body.weeks || 4, 10) || 4));
  const fromDate = str(body.from_date, 20) || cairoDateKey(new Date());
  const base = new Date(fromDate + 'T00:00:00+02:00');
  if (isNaN(base.getTime())) fail('تاريخ البداية غير صحيح');
  const startWeekday = parseInt(cairoWeekday(base), 10);
  let offset = (schedule.weekday - startWeekday + 7) % 7;
  const created = [];
  for (let i = 0; i < weeks; i++) {
    const day = new Date(base.getTime() + (offset + i * 7) * 86400000);
    const date = cairoDateKey(day);
    const startAt = new Date(date + 'T' + schedule.start_time + ':00+02:00').toISOString();
    const endAt = new Date(new Date(startAt).getTime() + schedule.duration_minutes * 60000).toISOString();
    const exists = await first(env, 'SELECT id FROM sessions WHERE schedule_id = ? AND start_at = ?', [scheduleId, startAt]);
    if (exists) continue;
    await assertNoTeacherClash(env, schedule.teacher_user_id, startAt, endAt, '');
    const sid = newId('ses');
    await run(env, 'INSERT INTO sessions (id, schedule_id, course_id, teacher_user_id, title, session_date, start_at, end_at, capacity, meeting_url, mode, is_paid, price_cents, status, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
      sid, scheduleId, schedule.course_id, schedule.teacher_user_id, schedule.title, date, startAt, endAt, schedule.capacity, schedule.meeting_url, schedule.mode, schedule.is_paid, schedule.price_cents, 'scheduled', auth.user.id, nowIso(), nowIso()
    ]);
    created.push({ id: sid, date, start_at: startAt });
  }
  await logActivity(env, request, auth.user, 'schedule.generate', 'schedule', scheduleId, { weeks, created: created.length });
  return jsonResponse({ ok: true, created: created.length, sessions: created, message: 'تم إنشاء ' + arCount(created.length,'حصة') });
}

function cairoWeekday(date) {
  const name = new Intl.DateTimeFormat('en-US', { timeZone: TZ, weekday: 'short' }).format(date);
  return String(['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(name));
}

async function adminSessions(env, url) {
  const from = str(url.searchParams.get('from'), 30) || cairoDateKey(new Date());
  const to = str(url.searchParams.get('to'), 30) || cairoDateKey(new Date(Date.now() + 30 * 86400000));
  const status = str(url.searchParams.get('status'), 20);
  const params = [from + 'T00:00:00.000Z', to + 'T23:59:59.999Z'];
  let extra = '';
  if (status) { extra = ' AND s.status = ?'; params.push(status); }
  const rows = await all(env, 'SELECT s.*, u.full_name AS teacher_name, c.title AS course_title, (SELECT COUNT(*) FROM session_bookings b WHERE b.session_id = s.id AND b.status = ?) AS booked, (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status = ?) AS present FROM sessions s LEFT JOIN users u ON u.id = s.teacher_user_id LEFT JOIN courses c ON c.id = s.course_id WHERE s.start_at >= ? AND s.start_at <= ?' + extra + ' ORDER BY s.start_at', ['accepted', 'present'].concat(params));
  return { ok: true, sessions: rows, from, to };
}

async function createClassSession(env, request, auth, body) {
  const settings = await getSettings(env);
  const title = str(body.title, 150);
  if (!title) fail('اكتب عنوان الحصة');
  const teacherId = str(body.teacher_user_id, 40);
  if (!teacherId) fail('اختر المدرس');
  const times = sessionTimes(body, settings);
  await assertNoTeacherClash(env, teacherId, times.startAt, times.endAt, '');
  const capacity = parseInt(body.capacity || settings.default_session_capacity || 20, 10) || 20;
  const meetingUrl = str(body.meeting_url, 500);
  if (meetingUrl && !/^https?:\/\//i.test(meetingUrl)) fail('رابط الحضور يجب أن يبدأ بـ http أو https');
  const id = newId('ses');
  await run(env, 'INSERT INTO sessions (id, schedule_id, course_id, teacher_user_id, title, session_date, start_at, end_at, capacity, meeting_url, mode, is_paid, price_cents, status, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
    id, null, str(body.course_id, 40) || null, teacherId, title, times.date, times.startAt, times.endAt, capacity, meetingUrl, str(body.mode, 10) || 'online', body.is_paid ? 1 : 0, parseInt(body.price_cents || 0, 10) || 0, 'scheduled', auth.user.id, nowIso(), nowIso()
  ]);
  await logActivity(env, request, auth.user, 'session.create', 'session', id, { title });
  return jsonResponse({ ok: true, id, message: 'تم إنشاء الحصة' });
}

async function updateSession(env, request, auth, id, body) {
  const settings = await getSettings(env);
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [id]);
  if (!session) fail('الحصة غير موجودة', 404);
  const sets = [];
  const params = [];
  if (body.title !== undefined) { sets.push('title = ?'); params.push(str(body.title, 150)); }
  if (body.session_date !== undefined || body.start_time !== undefined) {
    const times = sessionTimes({ session_date: body.session_date || session.session_date, start_time: body.start_time || cairoTimeOf(session.start_at), duration_minutes: body.duration_minutes || minutesBetween(session.start_at, session.end_at) }, settings);
    await assertNoTeacherClash(env, session.teacher_user_id, times.startAt, times.endAt, id);
    sets.push('session_date = ?', 'start_at = ?', 'end_at = ?');
    params.push(times.date, times.startAt, times.endAt);
  }
  if (body.capacity !== undefined) { const c = parseInt(body.capacity, 10); if (isNaN(c) || c < 1) fail('السعة غير صحيحة'); sets.push('capacity = ?'); params.push(c); }
  if (body.meeting_url !== undefined) { const u = str(body.meeting_url, 500); if (u && !/^https?:\/\//i.test(u)) fail('رابط غير صحيح'); sets.push('meeting_url = ?'); params.push(u); }
  if (body.mode !== undefined) { sets.push('mode = ?'); params.push(str(body.mode, 10)); }
  if (body.teacher_user_id !== undefined) { sets.push('teacher_user_id = ?'); params.push(str(body.teacher_user_id, 40)); }
  if (!sets.length) fail('لا يوجد تغيير');
  sets.push('updated_at = ?'); params.push(nowIso()); params.push(id);
  await run(env, 'UPDATE sessions SET ' + sets.join(', ') + ' WHERE id = ?', params);
  await logActivity(env, request, auth.user, 'session.update', 'session', id, {});
  return jsonResponse({ ok: true, message: 'تم تحديث الحصة' });
}

function cairoTimeOf(iso) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(iso));
  const g = (t) => parts.find((p) => p.type === t).value;
  return g('hour') + ':' + g('minute');
}

async function setSessionStatus(env, request, auth, id, body) {
  const status = str(body.status, 20);
  if (!['scheduled', 'completed', 'canceled', 'postponed', 'missed'].includes(status)) fail('حالة غير صحيحة');
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [id]);
  if (!session) fail('الحصة غير موجودة', 404);
  await run(env, 'UPDATE sessions SET status = ?, updated_at = ? WHERE id = ?', [status, nowIso(), id]);
  if (status === 'canceled' || status === 'postponed') {
    const students = await all(env, "SELECT student_user_id FROM session_bookings WHERE session_id = ? AND status IN ('accepted','pending')", [id]);
    for (const s of students) {
      await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
        newId('ntf'), s.student_user_id, status === 'canceled' ? 'تم إلغاء حصة' : 'تم تأجيل حصة', 'الحصة «' + session.title + '» ' + (status === 'canceled' ? 'أُلغيت' : 'أُجّلت') + '.', 'session', '/student', 0, nowIso()
      ]);
    }
  }
  await logActivity(env, request, auth.user, 'session.status', 'session', id, { status });
  return jsonResponse({ ok: true, message: 'تم تحديث حالة الحصة' });
}

async function sessionRoster(env, sessionId) {
  const session = await first(env, 'SELECT s.*, u.full_name AS teacher_name FROM sessions s LEFT JOIN users u ON u.id = s.teacher_user_id WHERE s.id = ?', [sessionId]);
  if (!session) fail('الحصة غير موجودة', 404);
  const roster = await all(env, "SELECT b.id AS booking_id, b.status AS booking_status, u.id AS student_id, u.full_name, u.phone, a.status AS attendance_status, a.note FROM session_bookings b JOIN users u ON u.id = b.student_user_id LEFT JOIN attendance a ON a.session_id = b.session_id AND a.student_user_id = b.student_user_id WHERE b.session_id = ? AND b.status IN ('accepted','pending','completed') ORDER BY u.full_name", [sessionId]);
  return { session, roster };
}

async function getAttendance(env, sessionId) {
  const data = await sessionRoster(env, sessionId);
  return Object.assign({ ok: true }, data);
}

async function saveAttendance(env, request, auth, sessionId, body) {
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!session) fail('الحصة غير موجودة', 404);
  const records = Array.isArray(body.records) ? body.records : [];
  if (!records.length) fail('لا يوجد سجل لحفظه');
  const ts = nowIso();
  let saved = 0;
  for (const r of records) {
    const studentId = str(r.student_user_id, 40);
    const status = str(r.status, 20);
    if (!studentId) continue;
    if (!['present', 'absent', 'late', 'excused'].includes(status)) continue;
    const existing = await first(env, 'SELECT id FROM attendance WHERE session_id = ? AND student_user_id = ?', [sessionId, studentId]);
    if (existing) {
      await run(env, 'UPDATE attendance SET status = ?, note = ?, recorded_by = ?, recorded_at = ? WHERE id = ?', [status, str(r.note, 200), auth.user.id, ts, existing.id]);
    } else {
      await run(env, 'INSERT INTO attendance (id, session_id, student_user_id, status, note, recorded_by, recorded_at) VALUES (?,?,?,?,?,?,?)', [newId('att'), sessionId, studentId, status, str(r.note, 200), auth.user.id, ts]);
    }
    saved++;
  }
  await logActivity(env, request, auth.user, 'attendance.save', 'session', sessionId, { count: saved });
  return jsonResponse({ ok: true, saved, message: 'تم حفظ الحضور' });
}

async function adminBookings(env, url) {
  const status = str(url.searchParams.get('status'), 20) || 'pending';
  const rows = await all(env, 'SELECT b.*, u.full_name AS student_name, u.phone AS student_phone, s.title AS session_title, s.start_at, s.end_at, s.capacity, t.full_name AS teacher_name FROM session_bookings b JOIN users u ON u.id = b.student_user_id JOIN sessions s ON s.id = b.session_id LEFT JOIN users t ON t.id = s.teacher_user_id WHERE b.status = ? ORDER BY s.start_at, b.requested_at', [status]);
  return { ok: true, bookings: rows };
}

async function studentBookingClash(env, studentId, session) {
  const clash = await first(env, "SELECT b.id, s.title, s.start_at FROM session_bookings b JOIN sessions s ON s.id = b.session_id WHERE b.student_user_id = ? AND b.status IN ('accepted','pending') AND s.id != ? AND s.status != 'canceled' AND s.start_at < ? AND s.end_at > ? LIMIT 1", [studentId, session.id, session.end_at, session.start_at]);
  if (clash) fail('لديك حصة أخرى في نفس الوقت (' + clash.title + ')', 409);
}

async function reviewBooking(env, request, auth, bookingId, body) {
  const booking = await first(env, 'SELECT b.*, s.capacity, s.start_at, s.end_at, s.title, s.status AS session_status FROM session_bookings b JOIN sessions s ON s.id = b.session_id WHERE b.id = ?', [bookingId]);
  if (!booking) fail('الحجز غير موجود', 404);
  const action = str(body.action, 20);
  const ts = nowIso();
  if (action === 'reject') {
    await run(env, "UPDATE session_bookings SET status = 'rejected', decided_at = ?, decided_by = ?, note = ? WHERE id = ?", [ts, auth.user.id, str(body.note, 300), bookingId]);
    await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [newId('ntf'), booking.student_user_id, 'تم رفض طلب حجز', 'طلب حجزك في حصة «' + booking.title + '» مرفوض.' + (body.note ? ' ملاحظة: ' + str(body.note, 200) : ''), 'session', '/student', 0, ts]);
    await logActivity(env, request, auth.user, 'booking.reject', 'booking', bookingId, {});
    return jsonResponse({ ok: true, message: 'تم رفض الحجز' });
  }
  if (action !== 'accept') fail('إجراء غير معروف');
  if (booking.session_status === 'canceled') fail('الحصة ملغاة', 409);
  const accepted = await first(env, "SELECT COUNT(*) AS c FROM session_bookings WHERE session_id = ? AND status = 'accepted'", [booking.session_id]);
  if (accepted && accepted.c >= booking.capacity) fail('الحصة ممتلئة', 409);
  await studentBookingClash(env, booking.student_user_id, { id: booking.session_id, start_at: booking.start_at, end_at: booking.end_at });
  await run(env, "UPDATE session_bookings SET status = 'accepted', decided_at = ?, decided_by = ? WHERE id = ?", [ts, auth.user.id, bookingId]);
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [newId('ntf'), booking.student_user_id, 'تم تأكيد حجزك', 'تم قبول حجزك في حصة «' + booking.title + '».', 'session', '/student', 0, ts]);
  await logActivity(env, request, auth.user, 'booking.accept', 'booking', bookingId, {});
  return jsonResponse({ ok: true, message: 'تم قبول الحجز' });
}
async function teacherSchedule(env, auth) {
  const schedules = await all(env, 'SELECT * FROM schedules WHERE teacher_user_id = ? AND status = ? ORDER BY weekday, start_time', [auth.user.id, 'active']);
  const sessions = await all(env, 'SELECT s.*, (SELECT COUNT(*) FROM session_bookings b WHERE b.session_id = s.id AND b.status = ?) AS booked FROM sessions s WHERE s.teacher_user_id = ? AND s.start_at >= ? ORDER BY s.start_at LIMIT 100', ['accepted', auth.user.id, new Date(Date.now() - 7 * 86400000).toISOString()]);
  return { ok: true, schedules, sessions };
}

async function teacherAttendance(env, auth, sessionId) {
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!session) fail('الحصة غير موجودة', 404);
  if (session.teacher_user_id !== auth.user.id && auth.user.role_key !== 'admin') fail('لا تملك صلاحية على هذه الحصة', 403);
  return getAttendance(env, sessionId);
}

async function teacherSaveAttendance(env, request, auth, sessionId, body) {
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!session) fail('الحصة غير موجودة', 404);
  if (session.teacher_user_id !== auth.user.id && auth.user.role_key !== 'admin') fail('لا تملك صلاحية على هذه الحصة', 403);
  return saveAttendance(env, request, auth, sessionId, body);
}

async function teacherChangeRequest(env, request, auth, sessionId, body) {
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!session) fail('الحصة غير موجودة', 404);
  if (session.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذه الحصة', 403);
  const type = str(body.request_type, 20);
  if (!['reschedule', 'cancel'].includes(type)) fail('نوع الطلب غير صحيح');
  let proposedStart = null;
  let proposedEnd = null;
  if (type === 'reschedule') {
    const settings = await getSettings(env);
    const times = sessionTimes(body, settings);
    await assertNoTeacherClash(env, session.teacher_user_id, times.startAt, times.endAt, sessionId);
    proposedStart = times.startAt;
    proposedEnd = times.endAt;
  }
  const existing = await first(env, "SELECT id FROM session_change_requests WHERE session_id = ? AND status = 'pending'", [sessionId]);
  if (existing) fail('يوجد طلب معلق على هذه الحصة بالفعل', 409);
  await run(env, 'INSERT INTO session_change_requests (id, session_id, requested_by, request_type, proposed_start_at, proposed_end_at, reason, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
    newId('scr'), sessionId, auth.user.id, type, proposedStart, proposedEnd, str(body.reason, 500), 'pending', nowIso()
  ]);
  await logActivity(env, request, auth.user, 'session.change_request', 'session', sessionId, { type });
  return jsonResponse({ ok: true, message: 'تم إرسال الطلب إلى الكنترول' });
}

async function adminChangeRequests(env) {
  const rows = await all(env, "SELECT r.*, s.title AS session_title, s.start_at, u.full_name AS teacher_name FROM session_change_requests r JOIN sessions s ON s.id = r.session_id JOIN users u ON u.id = r.requested_by WHERE r.status = 'pending' ORDER BY r.created_at DESC LIMIT 100");
  return { ok: true, requests: rows };
}

async function decideChangeRequest(env, request, auth, id, body) {
  const reqRow = await first(env, 'SELECT * FROM session_change_requests WHERE id = ?', [id]);
  if (!reqRow) fail('الطلب غير موجود', 404);
  if (reqRow.status !== 'pending') fail('تمت مراجعة الطلب بالفعل', 409);
  const action = str(body.action, 20);
  const ts = nowIso();
  if (action === 'reject') {
    await run(env, "UPDATE session_change_requests SET status = 'rejected', reviewed_by = ?, reviewed_at = ? WHERE id = ?", [auth.user.id, ts, id]);
    return jsonResponse({ ok: true, message: 'تم رفض الطلب' });
  }
  if (action !== 'approve') fail('إجراء غير معروف');
  if (reqRow.request_type === 'cancel') {
    await run(env, "UPDATE sessions SET status = 'canceled', updated_at = ? WHERE id = ?", [ts, reqRow.session_id]);
  } else {
    await run(env, 'UPDATE sessions SET start_at = ?, end_at = ?, session_date = ?, updated_at = ? WHERE id = ?', [
      reqRow.proposed_start_at, reqRow.proposed_end_at, cairoDateKey(reqRow.proposed_start_at), ts, reqRow.session_id
    ]);
  }
  await run(env, "UPDATE session_change_requests SET status = 'approved', reviewed_by = ?, reviewed_at = ? WHERE id = ?", [auth.user.id, ts, id]);
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [reqRow.session_id]);
  const students = await all(env, "SELECT student_user_id FROM session_bookings WHERE session_id = ? AND status = 'accepted'", [reqRow.session_id]);
  for (const s of students) {
    await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
      newId('ntf'), s.student_user_id, reqRow.request_type === 'cancel' ? 'تم إلغاء حصة' : 'تم تغيير موعد حصة',
      'الحصة «' + (session ? session.title : '') + '» ' + (reqRow.request_type === 'cancel' ? 'أُلغيت' : 'أصبح موعدها ' + cairoDisplay(reqRow.proposed_start_at)) + '.',
      'session', '/student', 0, ts
    ]);
  }
  await logActivity(env, request, auth.user, 'session.change_decision', 'session', reqRow.session_id, { action });
  return jsonResponse({ ok: true, message: 'تم اعتماد التغيير' });
}

async function studentSchedule(env, auth) {
  const bookings = await all(env, 'SELECT b.id AS booking_id, b.status AS booking_status, s.id AS session_id, s.title, s.start_at, s.end_at, s.meeting_url, s.mode, s.status AS session_status, u.full_name AS teacher_name FROM session_bookings b JOIN sessions s ON s.id = b.session_id LEFT JOIN users u ON u.id = s.teacher_user_id WHERE b.student_user_id = ? AND s.start_at >= ? ORDER BY s.start_at LIMIT 100', [auth.user.id, new Date(Date.now() - 7 * 86400000).toISOString()]);
  const attendance = await all(env, 'SELECT a.status, a.session_id, s.title, s.start_at FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE a.student_user_id = ? ORDER BY s.start_at DESC LIMIT 50', [auth.user.id]);
  return { ok: true, bookings, attendance };
}

async function studentAvailableSessions(env, auth, url) {
  const courseId = str(url.searchParams.get('course_id'), 40);
  const params = [new Date().toISOString()];
  let extra = '';
  if (courseId) {
    const enrolled = await first(env, "SELECT id FROM course_enrollments WHERE student_user_id = ? AND course_id = ? AND status = 'active'", [auth.user.id, courseId]);
    if (!enrolled) fail('يجب أن يكون اشتراكك نشطًا في هذا الكورس لحجز حصصه', 403);
    extra = ' AND s.course_id = ?';
    params.push(courseId);
  }
  const rows = await all(env, "SELECT s.id, s.title, s.start_at, s.end_at, s.capacity, s.mode, s.is_paid, s.price_cents, u.full_name AS teacher_name, (SELECT COUNT(*) FROM session_bookings b WHERE b.session_id = s.id AND b.status = 'accepted') AS booked, (SELECT status FROM session_bookings b2 WHERE b2.session_id = s.id AND b2.student_user_id = ?) AS my_status FROM sessions s LEFT JOIN users u ON u.id = s.teacher_user_id WHERE s.status = 'scheduled' AND s.start_at >= ?" + extra + ' ORDER BY s.start_at LIMIT 100', [auth.user.id].concat(params));
  return { ok: true, sessions: rows.map((r) => Object.assign({}, r, { seats_left: Math.max(0, r.capacity - r.booked) })) };
}

async function bookSession(env, request, auth, sessionId) {
  const session = await first(env, 'SELECT * FROM sessions WHERE id = ?', [sessionId]);
  if (!session) fail('الحصة غير موجودة', 404);
  if (session.status !== 'scheduled') fail('هذه الحصة غير متاحة للحجز', 409);
  if (new Date(session.start_at).getTime() < Date.now()) fail('موعد الحصة مضى', 409);
  const existing = await first(env, 'SELECT * FROM session_bookings WHERE session_id = ? AND student_user_id = ?', [sessionId, auth.user.id]);
  if (existing && ['pending', 'accepted'].includes(existing.status)) fail('لديك حجز على هذه الحصة بالفعل', 409);
  await studentBookingClash(env, auth.user.id, session);
  const accepted = await first(env, "SELECT COUNT(*) AS c FROM session_bookings WHERE session_id = ? AND status = 'accepted'", [sessionId]);
  if (accepted && accepted.c >= session.capacity) fail('الحصة ممتلئة', 409);
  const ts = nowIso();
  if (existing) {
    await run(env, "UPDATE session_bookings SET status = 'pending', requested_at = ?, decided_at = NULL, decided_by = NULL WHERE id = ?", [ts, existing.id]);
  } else {
    await run(env, 'INSERT INTO session_bookings (id, session_id, student_user_id, status, requested_at) VALUES (?,?,?,?,?)', [newId('bkg'), sessionId, auth.user.id, 'pending', ts]);
  }
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), session.teacher_user_id, 'طلب حجز جديد', 'طلب طالب حجزًا في حصة «' + session.title + '».', 'session', '/teacher', 0, ts
  ]);
  await logActivity(env, request, auth.user, 'booking.request', 'session', sessionId, {});
  return jsonResponse({ ok: true, message: 'تم إرسال طلب الحجز، وسيظهر في جدولك بعد الموافقة.' });
}

async function adminPayouts(env) {
  const rows = await all(env, 'SELECT p.*, u.full_name AS teacher_name FROM teacher_payouts p JOIN users u ON u.id = p.teacher_user_id ORDER BY p.created_at DESC LIMIT 100');
  const due = await all(env, "SELECT te.teacher_user_id, u.full_name, SUM(te.amount_cents) AS due FROM teacher_earnings te JOIN users u ON u.id = te.teacher_user_id WHERE te.status = 'due' GROUP BY te.teacher_user_id");
  return { ok: true, payouts: rows, due };
}

async function createPayout(env, request, auth, body) {
  const teacherId = str(body.teacher_user_id, 40);
  if (!teacherId) fail('اختر المدرس');
  const earnings = await all(env, "SELECT id, amount_cents FROM teacher_earnings WHERE teacher_user_id = ? AND status = 'due'", [teacherId]);
  if (!earnings.length) fail('لا توجد مستحقات لهذا المدرس', 409);
  const total = earnings.reduce((a, e) => a + e.amount_cents, 0);
  const id = newId('po');
  const ts = nowIso();
  await run(env, 'INSERT INTO teacher_payouts (id, teacher_user_id, amount_cents, method, reference, note, status, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
    id, teacherId, total, str(body.method, 60), str(body.reference, 120), str(body.note, 300), 'paid', auth.user.id, ts
  ]);
  for (const e of earnings) {
    await run(env, 'INSERT INTO teacher_payout_items (id, payout_id, earning_id, amount_cents) VALUES (?,?,?,?)', [newId('poi'), id, e.id, e.amount_cents]);
    await run(env, "UPDATE teacher_earnings SET status = 'paid', paid_at = ? WHERE id = ?", [ts, e.id]);
  }
  await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
    newId('ntf'), teacherId, 'تم صرف مستحقاتك', 'تم تسجيل صرف ' + money(total) + ' من مستحقاتك.', 'finance', '/teacher', 0, ts
  ]);
  await logActivity(env, request, auth.user, 'payout.create', 'user', teacherId, { total });
  return jsonResponse({ ok: true, id, amount_cents: total, message: 'تم تسجيل صرف ' + money(total) });
}

const REPORT_DEFS = {
  students: { title: 'الطلاب', sql: "SELECT u.full_name AS 'الاسم', u.email AS 'البريد', u.phone AS 'الهاتف', sp.student_code AS 'رقم الطالب', g.name_ar AS 'الصف', sp.governorate AS 'المحافظة', u.status AS 'الحالة', u.created_at AS 'تاريخ التسجيل' FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN student_profiles sp ON sp.user_id = u.id LEFT JOIN grades g ON g.id = sp.grade_id WHERE r.role_key = 'student' ORDER BY u.created_at DESC" },
  teachers: { title: 'المدرسون', sql: "SELECT u.full_name AS 'الاسم', u.email AS 'البريد', u.phone AS 'الهاتف', tp.specialization AS 'التخصص', tp.teacher_share_percent AS 'النسبة', u.status AS 'الحالة', u.created_at AS 'تاريخ التسجيل' FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN teacher_profiles tp ON tp.user_id = u.id WHERE r.role_key = 'teacher' ORDER BY u.created_at DESC" },
  courses: { title: 'الكورسات', sql: "SELECT c.title AS 'الكورس', s.name_ar AS 'المادة', g.name_ar AS 'الصف', u.full_name AS 'المدرس', c.price_cents AS 'السعر بالقروش', c.status AS 'الحالة', (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS 'الدروس', (SELECT COUNT(*) FROM course_enrollments e WHERE e.course_id = c.id AND e.status = 'active') AS 'الطلاب' FROM courses c LEFT JOIN subjects s ON s.id = c.subject_id LEFT JOIN grades g ON g.id = c.grade_id LEFT JOIN users u ON u.id = c.teacher_user_id ORDER BY c.created_at DESC" },
  subscriptions: { title: 'الاشتراكات', sql: "SELECT e.id AS 'المعرّف', u.full_name AS 'الطالب', c.title AS 'الكورس', e.price_cents AS 'المبلغ بالقروش', e.status AS 'الحالة', e.requested_at AS 'تاريخ الطلب', e.decided_at AS 'تاريخ القرار' FROM course_enrollments e JOIN users u ON u.id = e.student_user_id JOIN courses c ON c.id = e.course_id ORDER BY e.requested_at DESC", dateCol: 'e.requested_at' },
  payments: { title: 'المدفوعات', sql: "SELECT p.created_at AS 'التاريخ', u.full_name AS 'الطالب', c.title AS 'الكورس', p.amount_cents AS 'المبلغ بالقروش', p.reference AS 'المرجع', p.status AS 'الحالة' FROM payments p JOIN users u ON u.id = p.student_user_id JOIN courses c ON c.id = p.course_id ORDER BY p.created_at DESC", dateCol: 'p.created_at' },
  earnings: { title: 'الأرباح', sql: "SELECT ft.created_at AS 'التاريخ', c.title AS 'الكورس', t.full_name AS 'المدرس', ft.gross_cents AS 'الإجمالي بالقروش', ft.academy_percent AS 'نسبة الأكاديمية', ft.teacher_percent AS 'نسبة المدرس', ft.academy_cents AS 'نصيب الأكاديمية', ft.teacher_cents AS 'نصيب المدرس' FROM financial_transactions ft LEFT JOIN courses c ON c.id = ft.course_id LEFT JOIN users t ON t.id = ft.teacher_user_id ORDER BY ft.created_at DESC", dateCol: 'ft.created_at' },
  sessions: { title: 'الحصص', sql: "SELECT s.start_at AS 'الموعد', s.title AS 'الحصة', u.full_name AS 'المدرس', s.mode AS 'النوع', s.capacity AS 'السعة', s.status AS 'الحالة', (SELECT COUNT(*) FROM session_bookings b WHERE b.session_id = s.id AND b.status = 'accepted') AS 'المحجوز' FROM sessions s LEFT JOIN users u ON u.id = s.teacher_user_id ORDER BY s.start_at DESC", dateCol: 's.start_at' },
  attendance: { title: 'الحضور والغياب', sql: "SELECT s.start_at AS 'الموعد', s.title AS 'الحصة', u.full_name AS 'الطالب', a.status AS 'الحالة', a.note AS 'ملاحظة' FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN users u ON u.id = a.student_user_id ORDER BY s.start_at DESC", dateCol: 's.start_at' },
  exams: { title: 'الامتحانات', sql: "SELECT e.title AS 'الامتحان', e.exam_type AS 'النوع', e.status AS 'الحالة', e.questions_count AS 'الأسئلة', e.total_points AS 'الدرجة', e.created_at AS 'تاريخ الإنشاء' FROM exams e ORDER BY e.created_at DESC", dateCol: 'e.created_at' },
  results: { title: 'النتائج', sql: "SELECT r.created_at AS 'التاريخ', u.full_name AS 'الطالب', e.title AS 'الامتحان', r.score AS 'الدرجة', r.max_score AS 'الدرجة النهائية', r.percentage AS 'النسبة' FROM exam_results r JOIN users u ON u.id = r.student_user_id JOIN exams e ON e.id = r.exam_id ORDER BY r.created_at DESC", dateCol: 'r.created_at' },
  ai_usage: { title: 'استخدام المساعد', sql: "SELECT ul.created_at AS 'الوقت', u.full_name AS 'المستخدم', ul.limit_key AS 'المفتاح', ul.amount AS 'العدد' FROM usage_logs ul JOIN users u ON u.id = ul.user_id ORDER BY ul.created_at DESC", dateCol: 'ul.created_at' },
  performance: { title: 'أداء الطلاب', sql: "SELECT u.full_name AS 'الطالب', COUNT(r.id) AS 'المحاولات', ROUND(COALESCE(AVG(r.percentage),0),1) AS 'متوسط النسبة', MAX(r.percentage) AS 'أفضل نتيجة', COALESCE(SUM(r.correct_count),0) AS 'إجابات صحيحة', COALESCE(SUM(r.wrong_count),0) AS 'إجابات خاطئة', MAX(r.created_at) AS 'آخر نشاط' FROM users u JOIN roles ro ON ro.id = u.role_id LEFT JOIN exam_results r ON r.student_user_id = u.id WHERE ro.role_key = 'student' GROUP BY u.id ORDER BY 3 DESC" },
  storage: { title: 'التخزين', sql: "SELECT s.storage_enabled AS 'مفعّل' FROM (SELECT 1) x LEFT JOIN (SELECT 1 AS storage_enabled) s ON 1=1" }
};

function reportRowDate(row) {
  const keys = Object.keys(row);
  for (const k of keys) {
    const v = row[k];
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v)) return v.slice(0, 10);
  }
  return null;
}
function csvCell(v) {
  const s = v === null || v === undefined ? '' : String(v);
  return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

async function adminReport(env, url, type) {
  const def = REPORT_DEFS[type];
  if (!def) fail('تقرير غير معروف', 404);
  let rows;
  if (type === 'storage') {
    const s = await getSettings(env);
    rows = [{ 'التخزين': s.storage_enabled === '1' ? 'مفعّل' : 'غير مفعّل', 'الخدمة': s.storage_provider || '—' }];
  } else {
    rows = await all(env, def.sql);
  }
  const from = (url.searchParams.get('from') || '').trim();
  const to = (url.searchParams.get('to') || '').trim();
  const q = (url.searchParams.get('q') || '').trim().toLowerCase();
  if (from || to) {
    rows = rows.filter((r) => {
      const d = reportRowDate(r);
      if (!d) return true;
      if (from && d < from) return false;
      if (to && d > to) return false;
      return true;
    });
  }
  if (q) {
    rows = rows.filter((r) => Object.keys(r).some((k) => String(r[k] === null || r[k] === undefined ? '' : r[k]).toLowerCase().indexOf(q) >= 0));
  }
  return { ok: true, title: def.title, type, rows, count: rows.length, filters: { from, to, q } };
}

function reportCsv(title, rows) {
  if (!rows.length) return '\uFEFF' + title + '\r\nلا توجد بيانات\r\n';
  const headers = Object.keys(rows[0]);
  const lines = [headers.map(csvCell).join(',')];
  rows.forEach((r) => lines.push(headers.map((h) => csvCell(r[h])).join(',')));
  return '\uFEFF' + lines.join('\r\n');
}
const PHASE3_ROUTES = [
  ['GET', '/api/admin/schedules', 'schedules.view', (c) => adminSchedules(c.env).then(jsonResponse)],
  ['POST', '/api/admin/schedules', 'schedules.manage', (c) => saveSchedule(c.env, c.request, c.auth, null, c.body)],
  ['PATCH', '/api/admin/schedules/:id', 'schedules.manage', (c) => saveSchedule(c.env, c.request, c.auth, c.params.id, c.body)],
  ['POST', '/api/admin/schedules/:id/generate', 'schedules.manage', (c) => generateSessions(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/sessions', 'schedules.view', (c) => adminSessions(c.env, c.url).then(jsonResponse)],
  ['POST', '/api/admin/sessions', 'schedules.manage', (c) => createClassSession(c.env, c.request, c.auth, c.body)],
  ['PATCH', '/api/admin/sessions/:id', 'schedules.manage', (c) => updateSession(c.env, c.request, c.auth, c.params.id, c.body)],
  ['POST', '/api/admin/sessions/:id/status', 'schedules.manage', (c) => setSessionStatus(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/sessions/:id/attendance', 'attendance.manage', (c) => getAttendance(c.env, c.params.id).then(jsonResponse)],
  ['POST', '/api/admin/sessions/:id/attendance', 'attendance.manage', (c) => saveAttendance(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/bookings', 'schedules.view', (c) => adminBookings(c.env, c.url).then(jsonResponse)],
  ['POST', '/api/admin/bookings/:id', 'schedules.manage', (c) => reviewBooking(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/change-requests', 'schedules.view', (c) => adminChangeRequests(c.env).then(jsonResponse)],
  ['POST', '/api/admin/change-requests/:id', 'schedules.manage', (c) => decideChangeRequest(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/admin/payouts', 'finance.view', (c) => adminPayouts(c.env).then(jsonResponse)],
  ['POST', '/api/admin/payouts', 'finance.view', (c) => createPayout(c.env, c.request, c.auth, c.body)],
  ['GET', '/api/admin/reports/:type', 'reports.view', async (c) => {
    const data = await adminReport(c.env, c.url, c.params.type);
    if (c.url.searchParams.get('format') === 'csv') {
      const csv = reportCsv(data.title, data.rows);
      return new Response(csv, { status: 200, headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="report-' + data.type + '.csv"' } });
    }
    return jsonResponse(data);
  }],
  ['GET', '/api/teacher/schedule', 'teacher', (c) => teacherSchedule(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/teacher/sessions/:id/attendance', 'teacher', (c) => teacherAttendance(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/teacher/sessions/:id/attendance', 'teacher', (c) => teacherSaveAttendance(c.env, c.request, c.auth, c.params.id, c.body)],
  ['POST', '/api/teacher/sessions/:id/change-request', 'teacher', (c) => teacherChangeRequest(c.env, c.request, c.auth, c.params.id, c.body)],
  ['GET', '/api/student/schedule', 'student', (c) => studentSchedule(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/student/sessions/available', 'student', (c) => studentAvailableSessions(c.env, c.auth, c.url).then(jsonResponse)],
  ['POST', '/api/student/sessions/:id/book', 'student', (c) => bookSession(c.env, c.request, c.auth, c.params.id)]
];
const ADMIN_JS_PART4 = `
(function(){
var H=window.__ACAD_ADMIN__; var arCount=H.arCount; var api=H.api, esc=H.esc, toast=H.toast, modal=H.modal, closeModal=H.closeModal, formHtml=H.formHtml, readForm=H.readForm, confirmAction=H.confirmAction, statusPill=H.statusPill, fmtDate=H.fmtDate, money=H.money, has=H.has, VIEWS=H.VIEWS;
var DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
var META=null;
async function meta(){ if(META) return META; var d=await api('/api/admin/roles'); var b=await api('/api/public/bootstrap'); var u=await api('/api/admin/users?role=teacher&per_page=50'); META={subjects:b.data.subjects||[],grades:b.data.grades||[],teachers:(u.data.users||[])}; return META; }
function teacherOptions(list,val){ return (list||[]).map(function(t){return '<option value="'+esc(t.id)+'"'+(val===t.id?' selected':'')+'>'+esc(t.full_name)+'</option>';}).join(''); }
function opt(list,val,label){ return (list||[]).map(function(x){return '<option value="'+esc(x.id)+'"'+(val===x.id?' selected':'')+'>'+esc(x[label||'name_ar'])+'</option>';}).join(''); }

VIEWS.schedules=async function(view){
  var m=await meta();
  var r=await api('/api/admin/schedules');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var list=r.data.schedules||[];
  view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">الجداول</h3><button class="btn sm soft" id="addSch" style="margin-inline-start:auto">+ جدول أسبوعي</button></div>'+
  (list.length?'<div class="table-wrap"><table><thead><tr><th>العنوان</th><th>المدرس</th><th>اليوم</th><th>الوقت</th><th>المدة</th><th>السعة</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(s){
    return '<tr><td>'+esc(s.title)+'</td><td>'+esc(s.teacher_name||'—')+'</td><td>'+esc(DAYS[s.weekday]||'—')+'</td><td>'+esc(s.start_time)+'</td><td>'+esc(s.duration_minutes)+' د</td><td>'+esc(s.capacity)+'</td><td>'+statusPill(s.status==='active'?'active':s.status)+'</td><td><button class="btn sm" data-gen="'+esc(s.id)+'">توليد حصص</button> <button class="btn sm ghost" data-ed="'+esc(s.id)+'">تعديل</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا جداول بعد. أنشئ جدولًا أسبوعيًا ثم ولّد الحصص.</p></div>')+'</div>';
  function form(s){
    var fields=[
      {name:'title',label:'عنوان الجدول',required:true},
      {name:'teacher_user_id',label:'المدرس',type:'select',options:m.teachers.map(function(t){return {value:t.id,label:t.full_name};}),required:true},
      {name:'course_id',label:'الكورس (اختياري)',type:'select',options:[{value:'',label:'بدون'}],empty:''},
      {name:'subject_id',label:'المادة',type:'select',options:m.subjects.map(function(x){return {value:x.id,label:x.name_ar};}),empty:'بدون'},
      {name:'grade_id',label:'الصف',type:'select',options:m.grades.map(function(x){return {value:x.id,label:x.name_ar};}),empty:'بدون'},
      {name:'weekday',label:'اليوم',type:'select',options:DAYS.map(function(d,i){return {value:String(i),label:d};}),required:true},
      {name:'start_time',label:'الوقت (HH:MM)',required:true,placeholder:'18:00'},
      {name:'duration_minutes',label:'المدة بالدقائق'},
      {name:'capacity',label:'السعة'},
      {name:'meeting_url',label:'رابط الحضور'},
      {name:'mode',label:'النوع',type:'select',options:[{value:'online',label:'أونلاين'},{value:'onsite',label:'حضوري'}]}
    ];
    modal(s?'تعديل جدول':'جدول أسبوعي', formHtml(fields,s)+'<div id="mMsg" style="margin-top:.5rem"></div><div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إلغاء</button><button class="btn" id="save">حفظ</button></div>', function(root){
      root.querySelector('#save').onclick=async function(){
        var body=readForm(root,fields);
        var res=s?await api('/api/admin/schedules/'+s.id,'PATCH',body):await api('/api/admin/schedules','POST',body);
        if(res.data.ok){ toast('تم الحفظ'); closeModal(); VIEWS.schedules(view); } else { var x=root.querySelector('#mMsg'); x.className='alert err'; x.textContent=res.data.error; }
      };
    });
  }
  view.querySelector('#addSch').onclick=function(){ form(null); };
  view.querySelectorAll('[data-ed]').forEach(function(b){ b.onclick=function(){ form(list.filter(function(x){return x.id===b.getAttribute('data-ed');})[0]); }; });
  view.querySelectorAll('[data-gen]').forEach(function(b){ b.onclick=function(){
    modal('توليد حصص', '<div class="field"><label>عدد الأسابيع</label><input name="weeks" type="number" value="4"></div><div class="field" style="margin-top:.5rem"><label>من تاريخ</label><input name="from_date" type="date"></div><div id="mMsg" style="margin-top:.5rem"></div><div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إلغاء</button><button class="btn" id="gen">توليد</button></div>', function(root){
      root.querySelector('#gen').onclick=async function(){
        var body={weeks:root.querySelector('[name=weeks]').value,from_date:root.querySelector('[name=from_date]').value};
        var res=await api('/api/admin/schedules/'+b.getAttribute('data-gen')+'/generate','POST',body);
        if(res.data.ok){ toast(res.data.message); closeModal(); } else { var x=root.querySelector('#mMsg'); x.className='alert err'; x.textContent=res.data.error; }
      };
    });
  }; });
};

VIEWS.sessions=async function(view){
  var m=await meta();
  var state={from:'',to:'',status:''};
  async function draw(){
    var q='?from='+state.from+'&to='+state.to+(state.status?'&status='+state.status:'');
    var r=await api('/api/admin/sessions'+q);
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var list=r.data.sessions||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">الحصص</h3>'+
      '<input type="date" id="fFrom" value="'+esc(state.from)+'"><input type="date" id="fTo" value="'+esc(state.to)+'">'+
      '<select id="fStatus"><option value="">كل الحالات</option>'+[['scheduled','مجدولة'],['completed','مكتملة'],['canceled','ملغاة'],['postponed','مؤجلة'],['missed','لم تُنفّذ']].map(function(s){return '<option value="'+s[0]+'"'+(state.status===s[0]?' selected':'')+'>'+esc(s[1])+'</option>';}).join('')+'</select>'+
      '<button class="btn sm" id="fGo">عرض</button><button class="btn sm soft" id="addSes" style="margin-inline-start:auto">+ حصة</button></div>'+
      (list.length?'<div class="table-wrap"><table><thead><tr><th>الموعد</th><th>الحصة</th><th class="hide-sm">المدرس</th><th class="hide-sm">المحجوز/السعة</th><th class="hide-sm">الحضور</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(s){
        return '<tr><td class="nowrap">'+esc(fmtDate(s.start_at))+'</td><td>'+esc(s.title)+'</td><td class="hide-sm">'+esc(s.teacher_name||'—')+'</td><td class="hide-sm">'+esc(s.booked)+' / '+esc(s.capacity)+'</td><td class="hide-sm">'+esc(s.present||0)+'</td><td>'+statusPill(s.status)+'</td><td><button class="btn sm ghost" data-att="'+esc(s.id)+'">الحضور</button> <button class="btn sm ghost" data-st="'+esc(s.id)+'">الحالة</button></td></tr>';
      }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا حصص في هذه الفترة.</p></div>')+'</div>';
    view.querySelector('#fGo').onclick=function(){ state.from=view.querySelector('#fFrom').value; state.to=view.querySelector('#fTo').value; state.status=view.querySelector('#fStatus').value; draw(); };
    view.querySelector('#addSes').onclick=function(){
      var fields=[{name:'title',label:'عنوان الحصة',required:true},{name:'teacher_user_id',label:'المدرس',type:'select',options:m.teachers.map(function(t){return {value:t.id,label:t.full_name};}),required:true},
        {name:'session_date',label:'التاريخ',type:'date',required:true},{name:'start_time',label:'الوقت (HH:MM)',required:true,placeholder:'18:00'},
        {name:'duration_minutes',label:'المدة بالدقائق'},{name:'capacity',label:'السعة'},{name:'meeting_url',label:'رابط الحضور'},
        {name:'mode',label:'النوع',type:'select',options:[{value:'online',label:'أونلاين'},{value:'onsite',label:'حضوري'}]}];
      modal('حصة جديدة', formHtml(fields)+'<div id="mMsg" style="margin-top:.5rem"></div><div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إلغاء</button><button class="btn" id="save">حفظ</button></div>', function(root){
        root.querySelector('#save').onclick=async function(){
          var res=await api('/api/admin/sessions','POST',readForm(root,fields));
          if(res.data.ok){ toast('تم إنشاء الحصة'); closeModal(); draw(); } else { var x=root.querySelector('#mMsg'); x.className='alert err'; x.textContent=res.data.error; }
        };
      });
    };
    view.querySelectorAll('[data-st]').forEach(function(b){ b.onclick=function(){
      var id=b.getAttribute('data-st');
      modal('حالة الحصة','<div class="field"><label>الحالة</label><select id="stSel">'+['scheduled','completed','canceled','postponed','missed'].map(function(s){return '<option value="'+s+'">'+esc(s)+'</option>';}).join('')+'</select></div><p class="hint">الحصة لا تُعتبر مكتملة تلقائيًا؛ اختر «مكتملة» بعد تنفيذها.</p><div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إلغاء</button><button class="btn" id="save">حفظ</button></div>', function(root){
        root.querySelector('#save').onclick=async function(){ var res=await api('/api/admin/sessions/'+id+'/status','POST',{status:root.querySelector('#stSel').value}); if(res.data.ok){ toast('تم'); closeModal(); draw(); } else toast(res.data.error,false); };
      });
    }; });
    view.querySelectorAll('[data-att]').forEach(function(b){ b.onclick=async function(){
      var d=await api('/api/admin/sessions/'+b.getAttribute('data-att')+'/attendance');
      if(!d.data.ok){ toast(d.data.error,false); return; }
      var roster=d.data.roster||[];
      var html=roster.length?roster.map(function(s){
        return '<div class="lesson-item"><b style="flex:1">'+esc(s.full_name)+'</b><select data-stu="'+esc(s.student_id)+'"><option value="">—</option>'+['present','absent','late','excused'].map(function(x){return '<option value="'+x+'"'+(s.attendance_status===x?' selected':'')+'>'+esc(x)+'</option>';}).join('')+'</select></div>';
      }).join(''):'<p class="muted">لا طلاب محجوزين في هذه الحصة.</p>';
      modal('الحضور والغياب', html+'<div class="modal-actions"><button class="btn ghost" onclick="window.__ACAD_ADMIN__.closeModal()">إغلاق</button><button class="btn" id="saveAtt">حفظ</button></div>', function(root){
        root.querySelector('#saveAtt').onclick=async function(){
          var records=[]; root.querySelectorAll('[data-stu]').forEach(function(el){ if(el.value) records.push({student_user_id:el.getAttribute('data-stu'),status:el.value}); });
          var res=await api('/api/admin/sessions/'+b.getAttribute('data-att')+'/attendance','POST',{records:records});
          if(res.data.ok){ toast('تم حفظ الحضور'); closeModal(); draw(); } else toast(res.data.error,false);
        };
      });
    }; });
  }
  draw();
};

VIEWS.bookings=async function(view){
  var r=await api('/api/admin/bookings?status=pending');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var list=r.data.bookings||[];
  view.innerHTML='<div class="panel"><h3>طلبات حجز الحصص</h3>'+(list.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الحصة</th><th>الموعد</th><th>المدرس</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(b){
    return '<tr><td>'+esc(b.student_name)+'<div class="muted" style="font-size:.75rem">'+esc(b.student_phone||'')+'</div></td><td>'+esc(b.session_title)+'</td><td>'+esc(fmtDate(b.start_at))+'</td><td>'+esc(b.teacher_name||'—')+'</td><td><button class="btn sm" data-ok="'+esc(b.id)+'">قبول</button> <button class="btn sm danger" data-no="'+esc(b.id)+'">رفض</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا طلبات حجز معلقة.</p></div>')+'</div>';
  view.querySelectorAll('[data-ok]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/admin/bookings/'+b.getAttribute('data-ok'),'POST',{action:'accept'}); if(res.data.ok){ toast('تم القبول'); VIEWS.bookings(view); } else toast(res.data.error,false); }; });
  view.querySelectorAll('[data-no]').forEach(function(b){ b.onclick=function(){ confirmAction('رفض الحجز؟', async function(){ var res=await api('/api/admin/bookings/'+b.getAttribute('data-no'),'POST',{action:'reject'}); if(res.data.ok){ toast('تم الرفض'); VIEWS.bookings(view); } else toast(res.data.error,false); }); }; });
};

VIEWS['change-requests']=async function(view){
  var r=await api('/api/admin/change-requests');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var list=r.data.requests||[];
  view.innerHTML='<div class="panel"><h3>طلبات تعديل الحصص من المدرسين</h3>'+(list.length?'<div class="table-wrap"><table><thead><tr><th>المدرس</th><th>الحصة</th><th>الموعد الحالي</th><th>النوع</th><th>الموعد المقترح</th><th>السبب</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(x){
    return '<tr><td>'+esc(x.teacher_name)+'</td><td>'+esc(x.session_title)+'</td><td>'+esc(fmtDate(x.start_at))+'</td><td>'+esc(x.request_type==='reschedule'?'تأجيل لموعد آخر':(x.request_type==='cancel'?'إلغاء الحصة':x.request_type))+'</td><td>'+esc(x.proposed_start_at?fmtDate(x.proposed_start_at):'—')+'</td><td class="muted" style="font-size:.8rem">'+esc(x.reason||'')+'</td><td><button class="btn sm" data-ok="'+esc(x.id)+'">اعتماد</button> <button class="btn sm danger" data-no="'+esc(x.id)+'">رفض</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><p>لا طلبات تعديل.</p></div>')+'</div>';
  view.querySelectorAll('[data-ok]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/admin/change-requests/'+b.getAttribute('data-ok'),'POST',{action:'approve'}); if(res.data.ok){ toast('تم الاعتماد'); VIEWS['change-requests'](view); } else toast(res.data.error,false); }; });
  view.querySelectorAll('[data-no]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/admin/change-requests/'+b.getAttribute('data-no'),'POST',{action:'reject'}); if(res.data.ok){ toast('تم الرفض'); VIEWS['change-requests'](view); } else toast(res.data.error,false); }; });
};

var REPORTS=[['students','الطلاب'],['performance','أداء الطلاب'],['teachers','المدرسون'],['courses','الكورسات'],['subscriptions','الاشتراكات'],['payments','المدفوعات'],['earnings','الأرباح'],['sessions','الحصص'],['attendance','الحضور والغياب'],['exams','الامتحانات'],['results','النتائج'],['ai_usage','استخدام المساعد'],['storage','التخزين']];
var REPF={from:'',to:'',q:''};
VIEWS.reports=async function(view,args){
  var type=(args&&args[0])||'students';
  var ENUM={scheduled:'مجدولة',completed:'مكتملة',canceled:'ملغاة',postponed:'مؤجلة',missed:'لم تُنفّذ',active:'نشط',pending:'معلّق',approved:'مقبول',rejected:'مرفوض',published:'منشور',draft:'مسودة',online:'أونلاين',onsite:'حضوري',present:'حاضر',absent:'غائب',late:'متأخر',excused:'بعذر',paid:'مدفوع',due:'مستحق',confirmed:'مؤكد'};
  function cellVal(v){ if(v===null||v===undefined||v==='') return '—'; var t=String(v); if(/^\d{4}-\d{2}-\d{2}T/.test(t)) return fmtDate(t); if(ENUM[t]) return ENUM[t]; return t; }
  function qs(){
    var p=[];
    if(REPF.from) p.push('from='+encodeURIComponent(REPF.from));
    if(REPF.to) p.push('to='+encodeURIComponent(REPF.to));
    if(REPF.q) p.push('q='+encodeURIComponent(REPF.q));
    return p.length?'?'+p.join('&'):'';
  }
  async function draw(){
    var r=await api('/api/admin/reports/'+type+qs());
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error||'تعذر تحميل التقرير')+'</div></div>'; return; }
    var rows=r.data.rows||[];
    var head=rows.length?'<tr>'+Object.keys(rows[0]).map(function(h){return '<th>'+esc(h)+'</th>';}).join('')+'</tr>':'';
    var body=rows.length?rows.slice(0,100).map(function(row){return '<tr>'+Object.keys(rows[0]).map(function(h){return '<td>'+esc(cellVal(row[h]))+'</td>';}).join('')+'</tr>';}).join(''):'<tr><td class="muted" style="text-align:center;padding:1.2rem">لا بيانات في هذا التقرير بعد</td></tr>';
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">مركز التقارير</h3><a class="btn sm soft" style="margin-inline-start:auto" href="/api/admin/reports/'+esc(type)+qs()+(qs()?'&':'?')+'format=csv" target="_blank" rel="noopener">تنزيل CSV</a></div>'+
    '<div class="chips" style="margin-bottom:.7rem">'+REPORTS.map(function(x){return '<button class="btn sm '+(x[0]===type?'':'ghost')+'" data-rep="'+x[0]+'">'+esc(x[1])+'</button>';}).join('')+'</div>'+
    '<div class="toolbar"><input id="rfFrom" type="date" value="'+esc(REPF.from)+'" title="من تاريخ"><input id="rfTo" type="date" value="'+esc(REPF.to)+'" title="إلى تاريخ"><input id="rfQ" placeholder="بحث داخل التقرير" value="'+esc(REPF.q)+'"><button class="btn sm" id="rfApply">تطبيق</button><button class="btn sm ghost" id="rfClear">مسح</button></div>'+
    '<p class="hint">'+arCount(r.data.count||0,'سجل')+' — تُعرض أول 100 في الصفحة، وملف CSV يحتوي كل الصفوف بعد الفلاتر.</p>'+
    '<div class="table-wrap"><table><thead>'+head+'</thead><tbody>'+body+'</tbody></table></div></div>';
    view.querySelectorAll('[data-rep]').forEach(function(b){ b.onclick=function(){ location.hash='#/reports/'+b.getAttribute('data-rep'); }; });
    view.querySelector('#rfApply').onclick=function(){
      REPF.from=view.querySelector('#rfFrom').value||'';
      REPF.to=view.querySelector('#rfTo').value||'';
      REPF.q=view.querySelector('#rfQ').value||'';
      draw();
    };
    view.querySelector('#rfClear').onclick=function(){ REPF={from:'',to:'',q:''}; draw(); };
  }
  await draw();
};
})();
`;
const PANEL_JS_4 = `
(function(){
var H=window.__PANEL_HELPERS__, api=H.api, esc=H.esc, toast=H.toast, money=H.money, dt=H.dt, pill=H.pill, modal=H.modal, close=H.close, arCount=H.arCount, VIEWS=H.VIEWS, $=H.$;
var P=window.__PANEL__;
var DAYS=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];

VIEWS.schedule=async function(v){
  if(P.role==='teacher'){
    var d=await api('/api/teacher/schedule');
    if(!d.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(d.error)+'</div></div>'; return; }
    v.innerHTML='<div class="panel"><h3>جدولي الأسبوعي</h3>'+((d.schedules||[]).length?(d.schedules||[]).map(function(s){
      return '<div class="lesson-item"><b style="flex:1">'+esc(s.title)+'</b><span class="pill mut">'+esc(DAYS[s.weekday]||'')+' '+esc(s.start_time)+'</span><span class="muted" style="font-size:.8rem">'+arCount(s.duration_minutes,'دقيقة')+'</span></div>';
    }).join(''):'<p class="muted">لا جدول أسبوعي بعد. يُنشئه الكنترول.</p>')+'</div>'+
    '<div class="panel"><h3>حصصي القادمة</h3>'+((d.sessions||[]).length?'<div class="table-wrap"><table><thead><tr><th>الموعد</th><th>الحصة</th><th>المحجوز</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+(d.sessions||[]).map(function(s){
      return '<tr><td>'+esc(dt(s.start_at))+'</td><td>'+esc(s.title)+'</td><td>'+esc(s.booked)+' / '+esc(s.capacity)+'</td><td>'+pill(s.status)+'</td><td><button class="btn sm ghost" data-att="'+esc(s.id)+'">الحضور</button> <button class="btn sm ghost" data-chg="'+esc(s.id)+'">طلب تعديل</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<p class="muted">لا حصص قادمة.</p>')+'</div>';
    v.querySelectorAll('[data-att]').forEach(function(b){ b.onclick=async function(){
      var r=await api('/api/teacher/sessions/'+b.getAttribute('data-att')+'/attendance');
      if(!r.ok){ toast(r.error,false); return; }
      var roster=r.roster||[];
      var html=roster.length?roster.map(function(s){ return '<div class="lesson-item"><b style="flex:1">'+esc(s.full_name)+'</b><select data-stu="'+esc(s.student_id)+'"><option value="">—</option>'+['present','absent','late','excused'].map(function(x){return '<option value="'+x+'"'+(s.attendance_status===x?' selected':'')+'>'+esc(x)+'</option>';}).join('')+'</select></div>'; }).join(''):'<p class="muted">لا طلاب محجوزين.</p>';
      modal('الحضور والغياب', html+'<div class="modal-actions"><button class="btn ghost" id="c">إغلاق</button><button class="btn" id="s">حفظ</button></div>', function(root){
        root.querySelector('#c').onclick=close;
        root.querySelector('#s').onclick=async function(){
          var records=[]; root.querySelectorAll('[data-stu]').forEach(function(el){ if(el.value) records.push({student_user_id:el.getAttribute('data-stu'),status:el.value}); });
          var res=await api('/api/teacher/sessions/'+b.getAttribute('data-att')+'/attendance','POST',{records:records});
          if(res.ok){ toast('تم حفظ الحضور'); close(); } else toast(res.error,false);
        };
      });
    }; });
    v.querySelectorAll('[data-chg]').forEach(function(b){ b.onclick=function(){
      var html='<div class="field"><label>نوع الطلب</label><select id="tp"><option value="reschedule">تأجيل لموعد آخر</option><option value="cancel">إلغاء الحصة</option></select></div>'+
      '<div class="field" style="margin-top:.5rem"><label>التاريخ المقترح</label><input type="date" id="dt2"></div>'+
      '<div class="field" style="margin-top:.5rem"><label>الوقت المقترح</label><input id="tm" placeholder="18:00"></div>'+
      '<div class="field" style="margin-top:.5rem"><label>السبب</label><input id="rs"></div>'+
      '<p class="hint">يُرسل الطلب للكنترول للموافقة، ولا يتغير الموعد قبل الاعتماد.</p>'+
      '<div class="modal-actions"><button class="btn ghost" id="c">إلغاء</button><button class="btn" id="s">إرسال</button></div>';
      modal('طلب تعديل موعد', html, function(root){
        root.querySelector('#c').onclick=close;
        root.querySelector('#s').onclick=async function(){
          var body={request_type:root.querySelector('#tp').value,reason:root.querySelector('#rs').value};
          if(body.request_type==='reschedule'){ body.session_date=root.querySelector('#dt2').value; body.start_time=root.querySelector('#tm').value; }
          var res=await api('/api/teacher/sessions/'+b.getAttribute('data-chg')+'/change-request','POST',body);
          if(res.ok){ toast(res.message); close(); } else toast(res.error,false);
        };
      });
    }; });
    return;
  }
  var d2=await api('/api/student/schedule');
  if(!d2.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(d2.error)+'</div></div>'; return; }
  var avail=await api('/api/student/sessions/available');
  v.innerHTML='<div class="panel"><h3>حصصي</h3>'+((d2.bookings||[]).length?'<div class="table-wrap"><table><thead><tr><th>الموعد</th><th>الحصة</th><th class="hide-sm">المدرس</th><th>حالتي</th><th>الحصة</th><th></th></tr></thead><tbody>'+(d2.bookings||[]).map(function(b){
    return '<tr><td>'+esc(dt(b.start_at))+'</td><td>'+esc(b.title)+'</td><td class="hide-sm">'+esc(b.teacher_name||'—')+'</td><td>'+pill(b.booking_status)+'</td><td>'+pill(b.session_status)+'</td><td>'+(b.booking_status==='accepted'&&b.meeting_url?'<a class="btn sm" href="'+esc(b.meeting_url)+'" target="_blank" rel="noopener">دخول</a>':'')+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="muted">لا حصص محجوزة.</p>')+'</div>'+
  '<div class="panel"><h3>مواعيد متاحة للحجز</h3>'+((avail.sessions||[]).length?'<div class="table-wrap"><table><thead><tr><th>الموعد</th><th>الحصة</th><th class="hide-sm">المدرس</th><th>المقاعد</th><th></th></tr></thead><tbody>'+(avail.sessions||[]).map(function(s){
    return '<tr><td>'+esc(dt(s.start_at))+'</td><td>'+esc(s.title)+'</td><td class="hide-sm">'+esc(s.teacher_name||'—')+'</td><td>'+esc(s.seats_left)+'</td><td>'+(s.my_status?pill(s.my_status):(s.seats_left>0?'<button class="btn sm" data-book="'+esc(s.id)+'">حجز</button>':'<span class="pill err">ممتلئة</span>'))+'</td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="muted">لا مواعيد متاحة الآن.</p>')+'</div>'+
  '<div class="panel"><h3>سجل الحضور</h3>'+((d2.attendance||[]).length?(d2.attendance||[]).map(function(a){ return '<div class="lesson-item"><span style="flex:1">'+esc(a.title)+'</span><span class="muted" style="font-size:.8rem">'+esc(dt(a.start_at))+'</span>'+pill(a.status)+'</div>'; }).join(''):'<p class="muted">لا سجل حضور بعد.</p>')+'</div>';
  v.querySelectorAll('[data-book]').forEach(function(b){ b.onclick=async function(){
    var res=await api('/api/student/sessions/'+b.getAttribute('data-book')+'/book','POST',{});
    if(res.ok){ toast(res.message); VIEWS.schedule(v); } else toast(res.error,false);
  }; });
};
})();
`;
const Q_TYPES = ['single_choice','multi_choice','true_false','fill_blank','short_text','essay','matching','ordering','image_question','image_choice'];
const AUTO_TYPES = ['single_choice','multi_choice','true_false','fill_blank','short_text'];

function normAnswer(v){ return String(v==null?'':v).trim().toLowerCase().replace(/\s+/g,' '); }

async function adminQuestions(env, url){
  const q = url.searchParams;
  const where = []; const params = [];
  if (q.get('subject_id')) { where.push('q.subject_id = ?'); params.push(q.get('subject_id')); }
  if (q.get('grade_id')) { where.push('q.grade_id = ?'); params.push(q.get('grade_id')); }
  if (q.get('type')) { where.push('q.question_type = ?'); params.push(q.get('type')); }
  if (q.get('difficulty')) { where.push('q.difficulty = ?'); params.push(q.get('difficulty')); }
  if (q.get('status')) { where.push('q.status = ?'); params.push(q.get('status')); }
  const search = str(q.get('q'), 120);
  if (search) { where.push('(q.question_text LIKE ? OR q.keywords LIKE ?)'); params.push('%'+search+'%','%'+search+'%'); }
  const wsql = where.length ? ' WHERE '+where.join(' AND ') : '';
  const rows = await all(env, 'SELECT q.*, s.name_ar AS subject_name, g.name_ar AS grade_name, (SELECT COUNT(*) FROM question_options o WHERE o.question_id = q.id) AS options_count FROM question_bank q LEFT JOIN subjects s ON s.id = q.subject_id LEFT JOIN grades g ON g.id = q.grade_id'+wsql+' ORDER BY q.created_at DESC LIMIT 300', params);
  return { ok: true, questions: rows, count: rows.length };
}

async function adminQuestionGet(env, id){
  const q = await first(env, 'SELECT * FROM question_bank WHERE id = ?', [id]);
  if (!q) fail('السؤال غير موجود', 404);
  const options = await all(env, 'SELECT * FROM question_options WHERE question_id = ? ORDER BY sort_order', [id]);
  return { ok: true, question: q, options };
}

async function saveQuestion(env, request, auth, id, body){
  const b = body || {};
  const type = Q_TYPES.includes(b.question_type) ? b.question_type : 'single_choice';
  const text = str(b.question_text, 4000);
  if (!text) fail('نص السؤال مطلوب');
  const difficulty = ['easy','medium','hard'].includes(b.difficulty) ? b.difficulty : 'medium';
  const points = Number(b.points) > 0 ? Number(b.points) : 1;
  const options = Array.isArray(b.options) ? b.options : [];
  const status = ['active','archived'].includes(b.status) ? b.status : 'active';
  let correct = str(b.correct_answer, 2000);
  if (type === 'single_choice' || type === 'multi_choice' || type === 'image_choice') {
    const correctIdx = options.map((o, i) => (o && (o.is_correct === true || o.is_correct === 1 || o.is_correct === '1')) ? i : -1).filter((i) => i >= 0);
    if (!options.length) fail('أضف اختيارات للسؤال');
    if (!correctIdx.length) fail('حدد الاختيار الصحيح');
    correct = correctIdx.join(',');
  }
  if (type === 'true_false') {
    correct = (String(b.correct_answer) === 'true' || String(b.correct_answer) === '1') ? 'true' : 'false';
  }
  if (b.subject_id) { const sj = await first(env, 'SELECT id FROM subjects WHERE id = ?', [b.subject_id]); if (!sj) fail('المادة غير موجودة', 400); }
  if (b.grade_id) { const gr = await first(env, 'SELECT id FROM grades WHERE id = ?', [b.grade_id]); if (!gr) fail('الصف غير موجود', 400); }
  const now = nowIso();
  let qid = id;
  if (qid) {
    const exists = await first(env, 'SELECT id FROM question_bank WHERE id = ?', [qid]);
    if (!exists) fail('السؤال غير موجود', 404);
    await run(env, 'UPDATE question_bank SET subject_id=?, grade_id=?, unit=?, lesson=?, question_type=?, difficulty=?, question_text=?, question_image_url=?, correct_answer=?, explanation=?, points=?, keywords=?, status=?, updated_at=? WHERE id=?', [
      b.subject_id||null, b.grade_id||null, str(b.unit,120)||null, str(b.lesson,160)||null, type, difficulty, text, str(b.question_image_url,600)||null, correct, str(b.explanation,2000)||null, points, str(b.keywords,300)||null, status, now, qid]);
    await run(env, 'DELETE FROM question_options WHERE question_id = ?', [qid]);
  } else {
    qid = newId('q');
    await run(env, 'INSERT INTO question_bank (id, subject_id, grade_id, unit, lesson, question_type, difficulty, question_text, question_image_url, correct_answer, explanation, points, keywords, status, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
      qid, b.subject_id||null, b.grade_id||null, str(b.unit,120)||null, str(b.lesson,160)||null, type, difficulty, text, str(b.question_image_url,600)||null, correct, str(b.explanation,2000)||null, points, str(b.keywords,300)||null, status, auth.user.id, now, now]);
  }
  if (['single_choice','multi_choice','image_choice','true_false'].includes(type)) {
    const list = type === 'true_false' ? [{ option_text: 'صح', is_correct: correct === 'true' ? 1 : 0 }, { option_text: 'خطأ', is_correct: correct === 'false' ? 1 : 0 }] : options;
    for (let i = 0; i < list.length; i++) {
      const o = list[i] || {};
      const otext = str(o.option_text, 1000);
      if (!otext && !o.option_image_url) continue;
      const isc = (o.is_correct === true || o.is_correct === 1 || o.is_correct === '1' || (type === 'true_false' && o.is_correct === 1)) ? 1 : 0;
      await run(env, 'INSERT INTO question_options (id, question_id, option_text, option_image_url, is_correct, sort_order) VALUES (?,?,?,?,?,?)', [newId('qo'), qid, otext||null, str(o.option_image_url,600)||null, isc, i]);
    }
  }
  await logActivity(env, request, auth, id ? 'question.update' : 'question.create', 'question', qid, { type });
  return { ok: true, id: qid, message: 'تم حفظ السؤال' };
}

async function deleteQuestion(env, request, auth, id){
  const used = await first(env, 'SELECT COUNT(*) AS c FROM exam_questions WHERE question_id = ?', [id]);
  if (used && used.c > 0) fail('السؤال مستخدم في امتحان. أرشفه بدل حذفه', 409);
  await run(env, 'DELETE FROM question_bank WHERE id = ?', [id]);
  await logActivity(env, request, auth, 'question.delete', 'question', id, {});
  return { ok: true, message: 'تم حذف السؤال' };
}

async function adminExams(env, auth, url){
  const q = url.searchParams;
  const where = []; const params = [];
  const isTeacher = auth.user.role_key === 'teacher';
  if (isTeacher) { where.push('e.teacher_user_id = ?'); params.push(auth.user.id); }
  if (q.get('status')) { where.push('e.status = ?'); params.push(q.get('status')); }
  if (q.get('course_id')) { where.push('e.course_id = ?'); params.push(q.get('course_id')); }
  if (q.get('type')) { where.push('e.exam_type = ?'); params.push(q.get('type')); }
  const wsql = where.length ? ' WHERE '+where.join(' AND ') : '';
  const rows = await all(env, 'SELECT e.*, c.title AS course_title, u.full_name AS teacher_name, s.name_ar AS subject_name, g.name_ar AS grade_name, (SELECT COUNT(*) FROM exam_questions q2 WHERE q2.exam_id = e.id) AS questions_count_now, (SELECT COUNT(*) FROM exam_attempts a WHERE a.exam_id = e.id) AS attempts_count FROM exams e LEFT JOIN courses c ON c.id = e.course_id LEFT JOIN users u ON u.id = e.teacher_user_id LEFT JOIN subjects s ON s.id = e.subject_id LEFT JOIN grades g ON g.id = e.grade_id'+wsql+' ORDER BY e.created_at DESC LIMIT 300', params);
  return { ok: true, exams: rows };
}

async function examDetail(env, auth, id){
  const e = await first(env, 'SELECT * FROM exams WHERE id = ?', [id]);
  if (!e) fail('الامتحان غير موجود', 404);
  if (auth.user.role_key === 'teacher' && e.teacher_user_id !== auth.user.id) fail('هذا الامتحان لمدرس آخر', 403);
  const questions = await all(env, 'SELECT eq.id AS link_id, eq.sort_order, eq.points, q.id, q.question_type, q.difficulty, q.question_text, q.correct_answer, q.explanation FROM exam_questions eq JOIN question_bank q ON q.id = eq.question_id WHERE eq.exam_id = ? ORDER BY eq.sort_order, q.created_at', [id]);
  return { ok: true, exam: e, questions };
}

async function saveExam(env, request, auth, id, body){
  const b = body || {};
  const title = str(b.title, 200);
  if (!title) fail('عنوان الامتحان مطلوب');
  const types = ['comprehensive','lesson','unit','quiz','mock','placement','practice'];
  const examType = types.includes(b.exam_type) ? b.exam_type : 'quiz';
  const status = ['draft','active','closed','archived'].includes(b.status) ? b.status : 'draft';
  const vis = ['immediately','after_submit','after_end','after_review'].includes(b.results_visibility) ? b.results_visibility : 'after_submit';
  const show = ['per_question','after_exam','after_end','after_review','never'].includes(b.show_answers_policy) ? b.show_answers_policy : 'after_exam';
  if (b.subject_id) { const sj = await first(env, 'SELECT id FROM subjects WHERE id = ?', [b.subject_id]); if (!sj) fail('المادة غير موجودة', 400); }
  if (b.course_id) { const cc = await first(env, 'SELECT id FROM courses WHERE id = ?', [b.course_id]); if (!cc) fail('الكورس غير موجود', 400); }
  const now = nowIso();
  const courseId = b.course_id || null;
  let teacherId = b.teacher_user_id || null;
  if (!teacherId && courseId) {
    const c = await first(env, 'SELECT teacher_user_id FROM courses WHERE id = ?', [courseId]);
    teacherId = c ? c.teacher_user_id : null;
  }
  if (auth.user.role_key === 'teacher') teacherId = auth.user.id;
  const duration = Math.max(1, Number(b.duration_minutes) || 30);
  const attempts = Math.max(1, Number(b.max_attempts) || 1);
  const subjectId = b.subject_id || null;
  const gradeId = b.grade_id || null;
  if (id) {
    const cur = await first(env, 'SELECT * FROM exams WHERE id = ?', [id]);
    if (!cur) fail('الامتحان غير موجود', 404);
    if (auth.user.role_key === 'teacher' && cur.teacher_user_id !== auth.user.id) fail('هذا الامتحان لمدرس آخر', 403);
    await run(env, 'UPDATE exams SET title=?, exam_type=?, subject_id=?, grade_id=?, course_id=?, teacher_user_id=?, description=?, duration_minutes=?, starts_at=?, ends_at=?, max_attempts=?, status=?, results_visibility=?, show_answers_policy=?, updated_at=? WHERE id=?', [
      title, examType, subjectId, gradeId, courseId, teacherId, str(b.description,2000)||null, duration, b.starts_at||null, b.ends_at||null, attempts, status, vis, show, now, id]);
    await recalcExamTotals(env, id);
    await logActivity(env, request, auth, 'exam.update', 'exam', id, {});
    return { ok: true, id, message: 'تم حفظ الامتحان' };
  }
  const eid = newId('exm');
  await run(env, 'INSERT INTO exams (id, title, exam_type, subject_id, grade_id, course_id, teacher_user_id, description, questions_count, total_points, duration_minutes, starts_at, ends_at, max_attempts, status, results_visibility, show_answers_policy, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,0,0,?,?,?,?,?,?,?,?,?,?)', [
    eid, title, examType, subjectId, gradeId, courseId, teacherId, str(b.description,2000)||null, duration, b.starts_at||null, b.ends_at||null, attempts, status, vis, show, auth.user.id, now, now]);
  await logActivity(env, request, auth, 'exam.create', 'exam', eid, {});
  return { ok: true, id: eid, message: 'تم إنشاء الامتحان' };
}

async function recalcExamTotals(env, examId){
  const r = await first(env, 'SELECT COUNT(*) AS c, COALESCE(SUM(points),0) AS total FROM exam_questions WHERE exam_id = ?', [examId]);
  await run(env, 'UPDATE exams SET questions_count = ?, total_points = ?, updated_at = ? WHERE id = ?', [r ? r.c : 0, r ? r.total : 0, nowIso(), examId]);
}

async function addExamQuestions(env, request, auth, examId, body){
  const e = await first(env, 'SELECT * FROM exams WHERE id = ?', [examId]);
  if (!e) fail('الامتحان غير موجود', 404);
  if (auth.user.role_key === 'teacher' && e.teacher_user_id !== auth.user.id) fail('هذا الامتحان لمدرس آخر', 403);
  const ids = Array.isArray(body.question_ids) ? body.question_ids : [];
  if (!ids.length) fail('اختر أسئلة أولاً');
  const cur = await first(env, 'SELECT COALESCE(MAX(sort_order),0) AS m FROM exam_questions WHERE exam_id = ?', [examId]);
  let order = cur ? cur.m : 0;
  let added = 0;
  for (const qid of ids) {
    const q = await first(env, 'SELECT id, points FROM question_bank WHERE id = ?', [qid]);
    if (!q) continue;
    const dup = await first(env, 'SELECT id FROM exam_questions WHERE exam_id = ? AND question_id = ?', [examId, qid]);
    if (dup) continue;
    order += 1;
    await run(env, 'INSERT INTO exam_questions (id, exam_id, question_id, sort_order, points) VALUES (?,?,?,?,?)', [newId('exq'), examId, qid, order, q.points || 1]);
    added += 1;
  }
  await recalcExamTotals(env, examId);
  await logActivity(env, request, auth, 'exam.add_questions', 'exam', examId, { added });
  return { ok: true, added, message: 'تمت إضافة '+arCount(added,'سؤال') };
}

async function removeExamQuestion(env, request, auth, examId, linkId){
  const e = await first(env, 'SELECT * FROM exams WHERE id = ?', [examId]);
  if (!e) fail('الامتحان غير موجود', 404);
  if (auth.user.role_key === 'teacher' && e.teacher_user_id !== auth.user.id) fail('هذا الامتحان لمدرس آخر', 403);
  await run(env, 'DELETE FROM exam_questions WHERE id = ? AND exam_id = ?', [linkId, examId]);
  await recalcExamTotals(env, examId);
  return { ok: true, message: 'تم حذف السؤال من الامتحان' };
}

async function setExamStatus(env, request, auth, examId, body){
  const e = await first(env, 'SELECT * FROM exams WHERE id = ?', [examId]);
  if (!e) fail('الامتحان غير موجود', 404);
  if (auth.user.role_key === 'teacher' && e.teacher_user_id !== auth.user.id) fail('هذا الامتحان لمدرس آخر', 403);
  const st = body.status;
  if (!['draft','active','closed','archived'].includes(st)) fail('حالة غير صحيحة');
  if (st === 'active') {
    const c = await first(env, 'SELECT COUNT(*) AS c FROM exam_questions WHERE exam_id = ?', [examId]);
    if (!c || c.c < 1) fail('لا يمكن تفعيل امتحان بدون أسئلة');
  }
  await run(env, 'UPDATE exams SET status = ?, updated_at = ? WHERE id = ?', [st, nowIso(), examId]);
  await logActivity(env, request, auth, 'exam.status', 'exam', examId, { status: st });
  return { ok: true, message: 'تم تحديث حالة الامتحان' };
}

async function studentExams(env, auth){
  const rows = await all(env, 'SELECT e.*, c.title AS course_title, u.full_name AS teacher_name, s.name_ar AS subject_name, (SELECT COUNT(*) FROM exam_questions q WHERE q.exam_id = e.id) AS qcount, (SELECT COUNT(*) FROM exam_attempts a WHERE a.exam_id = e.id AND a.student_user_id = ?) AS my_attempts, (SELECT a.id FROM exam_attempts a WHERE a.exam_id = e.id AND a.student_user_id = ? AND a.status = ? ORDER BY a.started_at DESC LIMIT 1) AS open_attempt FROM exams e LEFT JOIN courses c ON c.id = e.course_id LEFT JOIN users u ON u.id = e.teacher_user_id LEFT JOIN subjects s ON s.id = e.subject_id WHERE e.status = ? ORDER BY e.created_at DESC LIMIT 100', [auth.user.id, auth.user.id, 'in_progress', 'active']);
  const list = [];
  for (const e of rows) {
    if (!(await studentCanSeeExam(env, auth.user.id, e))) continue;
    let allowed = true;
    if (e.course_id) {
      const en = await first(env, 'SELECT status FROM course_enrollments WHERE course_id = ? AND student_user_id = ?', [e.course_id, auth.user.id]);
      allowed = !!en && en.status === 'active';
    }
    const result = await first(env, 'SELECT * FROM exam_results WHERE exam_id = ? AND student_user_id = ? AND published_at IS NOT NULL ORDER BY created_at DESC LIMIT 1', [e.id, auth.user.id]);
    list.push(Object.assign({}, e, { allowed, result: result || null }));
  }
  return { ok: true, exams: list };
}

async function startAttempt(env, request, auth, examId){
  const e = await first(env, 'SELECT * FROM exams WHERE id = ?', [examId]);
  if (!e) fail('الامتحان غير موجود', 404);
  if (e.status !== 'active') fail('الامتحان غير متاح الآن', 409);
  const now = Date.now();
  if (e.starts_at && new Date(e.starts_at).getTime() > now) fail('لم يبدأ وقت الامتحان بعد', 409);
  if (e.ends_at && new Date(e.ends_at).getTime() < now) fail('انتهى وقت الامتحان', 409);
  if (!(await studentCanSeeExam(env, auth.user.id, e))) fail('هذا الامتحان غير موجه لك', 403);
  if (e.course_id) {
    const en = await first(env, 'SELECT status FROM course_enrollments WHERE course_id = ? AND student_user_id = ?', [e.course_id, auth.user.id]);
    if (!en || en.status !== 'active') fail('يجب أن يكون اشتراكك نشطًا في كورس الامتحان', 403);
  }
  let att = await first(env, 'SELECT * FROM exam_attempts WHERE exam_id = ? AND student_user_id = ? AND status = ? ORDER BY started_at DESC LIMIT 1', [examId, auth.user.id, 'in_progress']);
  if (!att) {
    const used = await first(env, 'SELECT COUNT(*) AS c FROM exam_attempts WHERE exam_id = ? AND student_user_id = ?', [examId, auth.user.id]);
    if (used && used.c >= e.max_attempts) fail('استهلكت عدد المحاولات المسموح', 409);
    const totals = await first(env, 'SELECT COALESCE(SUM(points),0) AS total FROM exam_questions WHERE exam_id = ?', [examId]);
    const aid = newId('att');
    await run(env, 'INSERT INTO exam_attempts (id, exam_id, student_user_id, attempt_no, status, started_at, max_score) VALUES (?,?,?,?,?,?,?)', [aid, examId, auth.user.id, (used ? used.c : 0) + 1, 'in_progress', nowIso(), totals ? totals.total : 0]);
    att = await first(env, 'SELECT * FROM exam_attempts WHERE id = ?', [aid]);
  }
  const questions = await all(env, 'SELECT q.id, q.question_type, q.question_text, q.question_image_url, q.points AS q_points, eq.points, eq.sort_order FROM exam_questions eq JOIN question_bank q ON q.id = eq.question_id WHERE eq.exam_id = ? ORDER BY eq.sort_order', [examId]);
  const out = [];
  for (const q of questions) {
    const opts = await all(env, 'SELECT id, option_text, option_image_url, sort_order FROM question_options WHERE question_id = ? ORDER BY sort_order', [q.id]);
    out.push({ id: q.id, question_type: q.question_type, question_text: q.question_text, question_image_url: q.question_image_url, points: q.points, options: opts });
  }
  const saved = await all(env, 'SELECT question_id, answer_text, selected_option_ids FROM exam_answers WHERE attempt_id = ?', [att.id]);
  return { ok: true, attempt: att, exam: { id: e.id, title: e.title, duration_minutes: e.duration_minutes, total_points: e.total_points }, questions: out, saved };
}

async function gradeAnswer(env, q, ans){
  const type = q.question_type;
  const sel = String(ans.selected_option_ids || '').split(',').map((s) => s.trim()).filter(Boolean);
  const correctOpts = await all(env, 'SELECT id FROM question_options WHERE question_id = ? AND is_correct = 1 ORDER BY sort_order', [q.id]);
  const correctIds = correctOpts.map((o) => o.id);
  if (type === 'single_choice' || type === 'image_choice') {
    const ok = sel.length === 1 && correctIds.includes(sel[0]);
    return { correct: ok ? 1 : 0, points: ok ? Number(q.points) : 0, manual: 0 };
  }
  if (type === 'multi_choice') {
    const a = sel.slice().sort().join(',');
    const b = correctIds.slice().sort().join(',');
    const ok = a === b && correctIds.length > 0;
    return { correct: ok ? 1 : 0, points: ok ? Number(q.points) : 0, manual: 0 };
  }
  if (type === 'true_false') {
    const expected = String(q.correct_answer || '').toLowerCase() === 'true';
    const given = String(ans.answer_text || '').toLowerCase() === 'true' || sel[0] === correctIds[0];
    const ok = given === expected && String(ans.answer_text || '').length > 0;
    return { correct: ok ? 1 : 0, points: ok ? Number(q.points) : 0, manual: 0 };
  }
  if (type === 'fill_blank' || type === 'short_text') {
    const given = normAnswer(ans.answer_text);
    const expectedList = String(q.correct_answer || '').split('|').map(normAnswer).filter(Boolean);
    const ok = given.length > 0 && expectedList.includes(given);
    return { correct: ok ? 1 : 0, points: ok ? Number(q.points) : 0, manual: 0 };
  }
  return { correct: null, points: 0, manual: 1 };
}

async function submitAttempt(env, request, auth, attemptId, body){
  const att = await first(env, 'SELECT * FROM exam_attempts WHERE id = ?', [attemptId]);
  if (!att) fail('المحاولة غير موجودة', 404);
  if (att.student_user_id !== auth.user.id) fail('هذه المحاولة لطالب آخر', 403);
  if (att.status !== 'in_progress') fail('تم تسليم هذه المحاولة بالفعل', 409);
  const exam = await first(env, 'SELECT * FROM exams WHERE id = ?', [att.exam_id]);
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const qs = await all(env, 'SELECT q.*, eq.points FROM exam_questions eq JOIN question_bank q ON q.id = eq.question_id WHERE eq.exam_id = ?', [att.exam_id]);
  const byId = {}; qs.forEach((q) => { byId[q.id] = q; });
  const now = nowIso();
  let autoPoints = 0; let correctCount = 0; let wrongCount = 0; let manualCount = 0;
  for (const a of answers) {
    const q = byId[a.question_id];
    if (!q) continue;
    const g = await gradeAnswer(env, q, a);
    const selIds = Array.isArray(a.selected_option_ids) ? a.selected_option_ids.join(',') : String(a.selected_option_ids || '');
    await run(env, 'INSERT INTO exam_answers (id, attempt_id, question_id, answer_text, selected_option_ids, is_correct, points_awarded, needs_manual_grade, answered_at) VALUES (?,?,?,?,?,?,?,?,?)', [newId('ans'), attemptId, q.id, str(a.answer_text, 4000)||null, selIds||null, g.correct, g.points, g.manual, now]);
    if (g.manual) manualCount += 1;
    else { autoPoints += g.points; if (g.correct) correctCount += 1; else wrongCount += 1; }
  }
  for (const q of qs) {
    if (answers.some((a) => a.question_id === q.id)) continue;
    await run(env, 'INSERT INTO exam_answers (id, attempt_id, question_id, answer_text, selected_option_ids, is_correct, points_awarded, needs_manual_grade, answered_at) VALUES (?,?,?,?,?,?,?,?,?)', [newId('ans'), attemptId, q.id, null, null, 0, 0, 0, now]);
    wrongCount += 1;
  }
  const status = manualCount > 0 ? 'submitted' : 'graded';
  await run(env, 'UPDATE exam_attempts SET status = ?, submitted_at = ?, score = ?, graded_at = ? WHERE id = ?', [status, now, autoPoints, manualCount > 0 ? null : now, attemptId]);
  const result = await finalizeAttempt(env, attemptId, exam, manualCount > 0);
  if (manualCount === 0) { try { await skillResultsForAttempt(env, attemptId); await refreshRecommendations(env, auth.user.id); } catch (e) { /* analytics must not block submit */ } }
  await logActivity(env, request, auth, 'exam.submit', 'attempt', attemptId, { score: autoPoints, manual: manualCount });
  return { ok: true, attempt_id: attemptId, needs_manual: manualCount > 0, result: result, message: manualCount > 0 ? 'تم التسليم وسيُراجع يدويًا' : 'تم التسليم وتصحيحه' };
}

async function finalizeAttempt(env, attemptId, exam, pendingManual){
  const att = await first(env, 'SELECT * FROM exam_attempts WHERE id = ?', [attemptId]);
  const answers = await all(env, 'SELECT * FROM exam_answers WHERE attempt_id = ?', [attemptId]);
  let score = 0; let correct = 0; let wrong = 0;
  answers.forEach((a) => { score += Number(a.points_awarded || 0); if (a.is_correct === 1) correct += 1; else if (a.is_correct === 0) wrong += 1; });
  const max = Number(att.max_score || 0) || 0;
  const pct = max > 0 ? Math.round((score / max) * 1000) / 10 : 0;
  const ex = exam || await first(env, 'SELECT * FROM exams WHERE id = ?', [att.exam_id]);
  let publish = !pendingManual;
  if (ex && ex.results_visibility === 'after_end' && ex.ends_at && new Date(ex.ends_at).getTime() > Date.now()) publish = false;
  if (ex && ex.results_visibility === 'after_review') publish = !pendingManual;
  const now = nowIso();
  await run(env, 'UPDATE exam_attempts SET score = ?, max_score = ? WHERE id = ?', [score, max, attemptId]);
  const existing = await first(env, 'SELECT id FROM exam_results WHERE attempt_id = ?', [attemptId]);
  const publishedAt = publish ? now : null;
  if (existing) {
    await run(env, 'UPDATE exam_results SET score = ?, max_score = ?, percentage = ?, correct_count = ?, wrong_count = ?, published_at = ? WHERE attempt_id = ?', [score, max, pct, correct, wrong, publishedAt, attemptId]);
  } else {
    await run(env, 'INSERT INTO exam_results (id, attempt_id, exam_id, student_user_id, score, max_score, percentage, correct_count, wrong_count, published_at, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [newId('res'), attemptId, att.exam_id, att.student_user_id, score, max, pct, correct, wrong, publishedAt, now]);
  }
  return { score, max_score: max, percentage: pct, correct_count: correct, wrong_count: wrong, published: publish };
}

async function attemptsList(env, auth, url){
  const q = url.searchParams;
  const where = []; const params = [];
  if (auth.user.role_key === 'teacher') { where.push('e.teacher_user_id = ?'); params.push(auth.user.id); }
  if (q.get('exam_id')) { where.push('a.exam_id = ?'); params.push(q.get('exam_id')); }
  if (q.get('status')) { where.push('a.status = ?'); params.push(q.get('status')); }
  if (q.get('student_id')) { where.push('a.student_user_id = ?'); params.push(q.get('student_id')); }
  const wsql = where.length ? ' WHERE '+where.join(' AND ') : '';
  const rows = await all(env, 'SELECT a.*, e.title AS exam_title, u.full_name AS student_name, (SELECT COUNT(*) FROM exam_answers an WHERE an.attempt_id = a.id AND an.needs_manual_grade = 1) AS manual_pending FROM exam_attempts a JOIN exams e ON e.id = a.exam_id JOIN users u ON u.id = a.student_user_id'+wsql+' ORDER BY a.started_at DESC LIMIT 200', params);
  return { ok: true, attempts: rows };
}

async function attemptDetail(env, auth, id){
  const a = await first(env, 'SELECT a.*, e.title AS exam_title, e.show_answers_policy, e.teacher_user_id, u.full_name AS student_name FROM exam_attempts a JOIN exams e ON e.id = a.exam_id JOIN users u ON u.id = a.student_user_id WHERE a.id = ?', [id]);
  if (!a) fail('المحاولة غير موجودة', 404);
  const isOwner = a.student_user_id === auth.user.id;
  const isStaff = auth.user.role_key === 'admin' || (auth.user.role_key === 'teacher' && a.teacher_user_id === auth.user.id);
  if (!isOwner && !isStaff) fail('لا تملك صلاحية على هذه المحاولة', 403);
  const answers = await all(env, 'SELECT an.*, q.question_text, q.question_type, q.correct_answer, q.explanation, q.points AS q_points, eq.points FROM exam_answers an JOIN question_bank q ON q.id = an.question_id LEFT JOIN exam_questions eq ON eq.exam_id = ? AND eq.question_id = an.question_id WHERE an.attempt_id = ? ORDER BY an.answered_at', [a.exam_id, id]);
  const reveal = a.status === 'graded' && a.show_answers_policy !== 'never';
  for (const an of answers) {
    an.options = await all(env, 'SELECT id, option_text, is_correct FROM question_options WHERE question_id = ? ORDER BY sort_order', [an.question_id]);
    if (isOwner && !isStaff && !reveal) { an.correct_answer = null; an.explanation = null; an.options.forEach((o) => { delete o.is_correct; }); }
  }
  return { ok: true, attempt: a, answers, can_grade: isStaff };
}

async function gradeAttempt(env, request, auth, attemptId, body){
  const att = await first(env, 'SELECT a.*, e.teacher_user_id FROM exam_attempts a JOIN exams e ON e.id = a.exam_id WHERE a.id = ?', [attemptId]);
  if (!att) fail('المحاولة غير موجودة', 404);
  if (auth.user.role_key === 'teacher' && att.teacher_user_id !== auth.user.id) fail('هذه المحاولة لمدرس آخر', 403);
  const marks = Array.isArray(body.marks) ? body.marks : [];
  if (!marks.length) fail('لا توجد درجات للحفظ');
  for (const m of marks) {
    const ans = await first(env, 'SELECT * FROM exam_answers WHERE id = ? AND attempt_id = ?', [m.answer_id, attemptId]);
    if (!ans) continue;
    const pts = Math.max(0, Number(m.points_awarded) || 0);
    const ok = pts > 0 ? 1 : 0;
    await run(env, 'UPDATE exam_answers SET points_awarded = ?, is_correct = ?, needs_manual_grade = 0, feedback = ? WHERE id = ?', [pts, ok, str(m.feedback, 1000)||null, ans.id]);
  }
  const left = await first(env, 'SELECT COUNT(*) AS c FROM exam_answers WHERE attempt_id = ? AND needs_manual_grade = 1', [attemptId]);
  const pending = left && left.c > 0;
  if (!pending) await run(env, 'UPDATE exam_attempts SET status = ?, graded_by = ?, graded_at = ? WHERE id = ?', ['graded', auth.user.id, nowIso(), attemptId]);
  const exam = await first(env, 'SELECT * FROM exams WHERE id = ?', [att.exam_id]);
  const result = await finalizeAttempt(env, attemptId, exam, pending);
  if (!pending) { try { await skillResultsForAttempt(env, attemptId); await refreshRecommendations(env, att.student_user_id); } catch (e) { /* analytics must not block grading */ } }
  await logActivity(env, request, auth, 'exam.grade', 'attempt', attemptId, { pending });
  return { ok: true, result, message: pending ? 'تم حفظ التصحيح، بقيت أسئلة أخرى' : 'تم اعتماد نتيجة المحاولة' };
}

async function studentResults(env, auth){
  const rows = await all(env, 'SELECT r.*, e.title AS exam_title, e.exam_type, s.name_ar AS subject_name FROM exam_results r JOIN exams e ON e.id = r.exam_id LEFT JOIN subjects s ON s.id = e.subject_id WHERE r.student_user_id = ? AND r.published_at IS NOT NULL ORDER BY r.created_at DESC LIMIT 100', [auth.user.id]);
  const pending = await all(env, 'SELECT a.id, a.status, a.started_at, e.title AS exam_title FROM exam_attempts a JOIN exams e ON e.id = a.exam_id WHERE a.student_user_id = ? AND a.status IN (?,?) ORDER BY a.started_at DESC LIMIT 50', [auth.user.id, 'submitted', 'in_progress']);
  const avg = rows.length ? Math.round(rows.reduce((s, r) => s + Number(r.percentage || 0), 0) / rows.length * 10) / 10 : 0;
  return { ok: true, results: rows, pending, average: avg };
}

async function examAnalytics(env, auth){
  const isTeacher = auth.user.role_key === 'teacher';
  const teacherFilter = isTeacher ? ' AND e.teacher_user_id = ?' : '';
  const tp = isTeacher ? [auth.user.id] : [];
  const overall = await first(env, 'SELECT COUNT(DISTINCT e.id) AS exams, COUNT(a.id) AS attempts, COALESCE(AVG(r.percentage),0) AS avg_pct, COALESCE(SUM(CASE WHEN r.percentage >= 50 THEN 1 ELSE 0 END),0) AS passed FROM exams e LEFT JOIN exam_attempts a ON a.exam_id = e.id LEFT JOIN exam_results r ON r.attempt_id = a.id WHERE 1=1'+teacherFilter, tp);
  const perExam = await all(env, 'SELECT e.id, e.title, COUNT(a.id) AS attempts, COALESCE(AVG(r.percentage),0) AS avg_pct, COALESCE(SUM(CASE WHEN r.percentage >= 50 THEN 1 ELSE 0 END),0) AS passed FROM exams e LEFT JOIN exam_attempts a ON a.exam_id = e.id LEFT JOIN exam_results r ON r.attempt_id = a.id WHERE e.status <> ?'+teacherFilter+' GROUP BY e.id ORDER BY attempts DESC LIMIT 50', ['archived'].concat(tp));
  const weak = await all(env, 'SELECT q.unit AS topic, q.lesson, COUNT(*) AS wrong_count FROM exam_answers an JOIN question_bank q ON q.id = an.question_id JOIN exam_attempts a ON a.id = an.attempt_id JOIN exams e ON e.id = a.exam_id WHERE an.is_correct = 0 AND q.unit IS NOT NULL'+teacherFilter+' GROUP BY q.unit, q.lesson ORDER BY wrong_count DESC LIMIT 10', tp);
  const students = await all(env, 'SELECT u.id, u.full_name, COUNT(r.id) AS exams_taken, COALESCE(AVG(r.percentage),0) AS avg_pct, MAX(r.percentage) AS best FROM exam_results r JOIN users u ON u.id = r.student_user_id JOIN exams e ON e.id = r.exam_id WHERE r.published_at IS NOT NULL'+teacherFilter+' GROUP BY u.id ORDER BY avg_pct DESC LIMIT 50', tp);
  return { ok: true, overall: overall || {}, per_exam: perExam, weak_topics: weak, students };
}

async function adminStudyPlans(env, auth, url){
  const where = []; const params = [];
  if (url.searchParams.get('status')) { where.push('p.status = ?'); params.push(url.searchParams.get('status')); }
  const wsql = where.length ? ' WHERE '+where.join(' AND ') : '';
  const rows = await all(env, 'SELECT p.*, s.name_ar AS subject_name, g.name_ar AS grade_name, (SELECT COUNT(*) FROM study_plan_items i WHERE i.plan_id = p.id) AS items_count FROM study_plans p LEFT JOIN subjects s ON s.id = p.subject_id LEFT JOIN grades g ON g.id = p.grade_id'+wsql+' ORDER BY p.created_at DESC LIMIT 200', params);
  return { ok: true, plans: rows };
}

async function studyPlanDetail(env, id){
  const p = await first(env, 'SELECT p.*, s.name_ar AS subject_name, g.name_ar AS grade_name FROM study_plans p LEFT JOIN subjects s ON s.id = p.subject_id LEFT JOIN grades g ON g.id = p.grade_id WHERE p.id = ?', [id]);
  if (!p) fail('الخطة غير موجودة', 404);
  const items = await all(env, 'SELECT * FROM study_plan_items WHERE plan_id = ? ORDER BY sort_order, created_at', [id]);
  return { ok: true, plan: p, items };
}

async function saveStudyPlan(env, request, auth, id, body){
  const b = body || {};
  const name = str(b.name, 200);
  if (!name) fail('اسم الخطة مطلوب');
  const status = ['draft','published','archived'].includes(b.status) ? b.status : 'draft';
  const now = nowIso();
  let pid = id;
  if (pid) {
    const cur = await first(env, 'SELECT id FROM study_plans WHERE id = ?', [pid]);
    if (!cur) fail('الخطة غير موجودة', 404);
    await run(env, 'UPDATE study_plans SET name=?, grade_id=?, subject_id=?, course_id=?, start_date=?, end_date=?, study_time=?, goal=?, status=?, updated_at=? WHERE id=?', [name, b.grade_id||null, b.subject_id||null, b.course_id||null, b.start_date||null, b.end_date||null, str(b.study_time,60)||null, str(b.goal,1000)||null, status, now, pid]);
    await run(env, 'DELETE FROM study_plan_items WHERE plan_id = ?', [pid]);
  } else {
    pid = newId('plan');
    await run(env, 'INSERT INTO study_plans (id, name, grade_id, subject_id, course_id, start_date, end_date, study_time, goal, status, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)', [pid, name, b.grade_id||null, b.subject_id||null, b.course_id||null, b.start_date||null, b.end_date||null, str(b.study_time,60)||null, str(b.goal,1000)||null, status, auth.user.id, now, now]);
  }
  const items = Array.isArray(b.items) ? b.items : [];
  let order = 0;
  for (const it of items) {
    const title = str(it.title, 200);
    if (!title) continue;
    order += 1;
    const itype = ['lesson','practice','exam','review','fix_errors','general_review'].includes(it.item_type) ? it.item_type : 'lesson';
    await run(env, 'INSERT INTO study_plan_items (id, plan_id, day_label, item_type, title, lesson_id, exam_id, notes, sort_order, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [newId('pli'), pid, str(it.day_label,40)||null, itype, title, it.lesson_id||null, it.exam_id||null, str(it.notes,500)||null, order, now]);
  }
  await logActivity(env, request, auth, id ? 'plan.update' : 'plan.create', 'study_plan', pid, { items: order });
  return { ok: true, id: pid, message: 'تم حفظ خطة المذاكرة' };
}

async function deleteStudyPlan(env, request, auth, id){
  await run(env, 'DELETE FROM study_plans WHERE id = ?', [id]);
  await logActivity(env, request, auth, 'plan.delete', 'study_plan', id, {});
  return { ok: true, message: 'تم حذف الخطة' };
}

async function studentStudyPlans(env, auth){
  const prof = await first(env, 'SELECT grade_id FROM student_profiles WHERE user_id = ?', [auth.user.id]);
  const gradeId = prof ? prof.grade_id : null;
  const rows = await all(env, 'SELECT p.*, s.name_ar AS subject_name FROM study_plans p LEFT JOIN subjects s ON s.id = p.subject_id WHERE p.status = ? AND (p.grade_id IS NULL OR p.grade_id = ?) ORDER BY p.created_at DESC LIMIT 20', ['published', gradeId]);
  const out = [];
  for (const p of rows) {
    const items = await all(env, 'SELECT i.*, COALESCE(pr.status, ?) AS my_status FROM study_plan_items i LEFT JOIN student_study_progress pr ON pr.plan_item_id = i.id AND pr.student_user_id = ? WHERE i.plan_id = ? ORDER BY i.sort_order, i.created_at', ['pending', auth.user.id, p.id]);
    const done = items.filter((i) => i.my_status === 'done').length;
    out.push(Object.assign({}, p, { items, done, total: items.length, percent: items.length ? Math.round(done / items.length * 100) : 0 }));
  }
  return { ok: true, plans: out };
}

async function togglePlanItem(env, request, auth, itemId){
  const item = await first(env, 'SELECT * FROM study_plan_items WHERE id = ?', [itemId]);
  if (!item) fail('البند غير موجود', 404);
  const cur = await first(env, 'SELECT * FROM student_study_progress WHERE plan_item_id = ? AND student_user_id = ?', [itemId, auth.user.id]);
  const now = nowIso();
  if (cur && cur.status === 'done') {
    await run(env, 'UPDATE student_study_progress SET status = ?, completed_at = NULL WHERE id = ?', ['pending', cur.id]);
    return { ok: true, status: 'pending', message: 'أُعيد البند لقائمة الانتظار' };
  }
  if (cur) await run(env, 'UPDATE student_study_progress SET status = ?, completed_at = ? WHERE id = ?', ['done', now, cur.id]);
  else await run(env, 'INSERT INTO student_study_progress (id, plan_id, plan_item_id, student_user_id, status, completed_at) VALUES (?,?,?,?,?,?)', [newId('spp'), item.plan_id, itemId, auth.user.id, 'done', now]);
  return { ok: true, status: 'done', message: 'تم إتمام البند' };
}

async function adminPlacements(env, url){
  const rows = await all(env, 'SELECT p.*, g.name_ar AS grade_name, s.name_ar AS subject_name, e.title AS exam_title, e.status AS exam_status, (SELECT COUNT(*) FROM student_skill_results r WHERE r.placement_test_id = p.id) AS results_count FROM placement_tests p LEFT JOIN grades g ON g.id = p.grade_id LEFT JOIN subjects s ON s.id = p.subject_id LEFT JOIN exams e ON e.id = p.exam_id ORDER BY p.created_at DESC LIMIT 200');
  return { ok: true, placements: rows };
}

async function savePlacement(env, request, auth, id, body){
  const b = body || {};
  const title = str(b.title, 200);
  if (!title) fail('عنوان الاختبار مطلوب');
  const status = ['draft','active','archived'].includes(b.status) ? b.status : 'draft';
  if (id) {
    await run(env, 'UPDATE placement_tests SET title=?, grade_id=?, subject_id=?, skill=?, unit=?, topic=?, exam_id=?, status=? WHERE id=?', [title, b.grade_id||null, b.subject_id||null, str(b.skill,120)||null, str(b.unit,120)||null, str(b.topic,160)||null, b.exam_id||null, status, id]);
    return { ok: true, id, message: 'تم حفظ اختبار تحديد المستوى' };
  }
  const pid = newId('plc');
  await run(env, 'INSERT INTO placement_tests (id, title, grade_id, subject_id, skill, unit, topic, exam_id, status, created_by, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)', [pid, title, b.grade_id||null, b.subject_id||null, str(b.skill,120)||null, str(b.unit,120)||null, str(b.topic,160)||null, b.exam_id||null, status, auth.user.id, nowIso()]);
  await logActivity(env, request, auth, 'placement.create', 'placement', pid, {});
  return { ok: true, id: pid, message: 'تم إنشاء اختبار تحديد المستوى' };
}

async function studentPlacements(env, auth){
  const rows = await all(env, 'SELECT p.*, s.name_ar AS subject_name, e.id AS exam_id, e.title AS exam_title FROM placement_tests p LEFT JOIN subjects s ON s.id = p.subject_id LEFT JOIN exams e ON e.id = p.exam_id WHERE p.status = ? ORDER BY p.created_at DESC LIMIT 50', ['active']);
  const out = [];
  for (const p of rows) {
    const res = await first(env, 'SELECT * FROM student_skill_results WHERE placement_test_id = ? AND student_user_id = ? ORDER BY created_at DESC LIMIT 1', [p.id, auth.user.id]);
    out.push(Object.assign({}, p, { my_result: res || null }));
  }
  return { ok: true, placements: out };
}

async function studentSkills(env, auth){
  const rows = await all(env, 'SELECT r.*, s.name_ar AS subject_name FROM student_skill_results r LEFT JOIN subjects s ON s.id = r.subject_id WHERE r.student_user_id = ? ORDER BY r.created_at DESC LIMIT 50', [auth.user.id]);
  return { ok: true, skills: rows };
}

async function studentRecommendations(env, auth){
  const recs = await all(env, 'SELECT r.*, s.name_ar AS subject_name FROM learning_recommendations r LEFT JOIN subjects s ON s.id = r.subject_id WHERE r.student_user_id = ? AND r.status = ? ORDER BY r.created_at DESC LIMIT 30', [auth.user.id, 'open']);
  const reviews = await all(env, 'SELECT * FROM review_schedules WHERE student_user_id = ? AND status = ? ORDER BY due_at LIMIT 30', [auth.user.id, 'pending']);
  return { ok: true, recommendations: recs, reviews };
}

async function refreshRecommendations(env, studentId){
  const weak = await all(env, 'SELECT q.subject_id, q.unit, q.lesson, COUNT(*) AS c FROM exam_answers an JOIN question_bank q ON q.id = an.question_id JOIN exam_attempts a ON a.id = an.attempt_id WHERE a.student_user_id = ? AND an.is_correct = 0 AND (q.unit IS NOT NULL OR q.lesson IS NOT NULL) GROUP BY q.subject_id, q.unit, q.lesson ORDER BY c DESC LIMIT 5', [studentId]);
  const days = Number((await first(env, 'SELECT value FROM academy_settings WHERE key = ?', ['review_interval_days']) || {}).value || 3);
  let created = 0;
  for (const w of weak) {
    const topic = w.lesson || w.unit;
    const exists = await first(env, 'SELECT id FROM review_schedules WHERE student_user_id = ? AND topic = ? AND status = ?', [studentId, topic, 'pending']);
    if (!exists) {
      await run(env, 'INSERT INTO review_schedules (id, student_user_id, subject_id, topic, due_at, interval_days, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)', [newId('rev'), studentId, w.subject_id || null, topic, new Date(Date.now() + days * 86400000).toISOString(), days, 'pending', nowIso(), nowIso()]);
      created += 1;
    }
    const recExists = await first(env, 'SELECT id FROM learning_recommendations WHERE student_user_id = ? AND reason LIKE ? AND status = ?', [studentId, '%'+topic+'%', 'open']);
    if (!recExists) {
      await run(env, 'INSERT INTO learning_recommendations (id, student_user_id, source, subject_id, reason, status, created_at) VALUES (?,?,?,?,?,?,?)', [newId('rec'), studentId, 'review_engine', w.subject_id || null, 'راجع '+topic+' لأنك أخطأت في '+arCount(w.c,'سؤال')+' فيها', 'open', nowIso()]);
    }
  }
  return created;
}

async function closeRecommendation(env, auth, id){
  await run(env, 'UPDATE learning_recommendations SET status = ? WHERE id = ? AND student_user_id = ?', ['done', id, auth.user.id]);
  return { ok: true, message: 'تم إغلاق التوصية' };
}

async function completeReview(env, auth, id){
  await run(env, 'UPDATE review_schedules SET status = ?, updated_at = ? WHERE id = ? AND student_user_id = ?', ['done', nowIso(), id, auth.user.id]);
  return { ok: true, message: 'تم تسجيل المراجعة' };
}

async function skillResultsForAttempt(env, attemptId){
  const att = await first(env, 'SELECT a.*, e.exam_type, e.subject_id FROM exam_attempts a JOIN exams e ON e.id = a.exam_id WHERE a.id = ?', [attemptId]);
  if (!att) return 0;
  const placement = await first(env, 'SELECT * FROM placement_tests WHERE exam_id = ?', [att.exam_id]);
  if (att.exam_type !== 'placement' && !placement) return 0;
  const rows = await all(env, 'SELECT q.unit, q.lesson, q.points AS q_points, eq.points, an.points_awarded, an.is_correct FROM exam_answers an JOIN question_bank q ON q.id = an.question_id LEFT JOIN exam_questions eq ON eq.exam_id = ? AND eq.question_id = an.question_id WHERE an.attempt_id = ?', [att.exam_id, attemptId]);
  const bySkill = {};
  rows.forEach((r) => {
    const skill = r.lesson || r.unit || 'عام';
    if (!bySkill[skill]) bySkill[skill] = { score: 0, max: 0, weak: [] };
    bySkill[skill].score += Number(r.points_awarded || 0);
    bySkill[skill].max += Number(r.points || r.q_points || 0);
    if (r.is_correct === 0) bySkill[skill].weak.push(r.lesson || r.unit || 'عام');
  });
  let n = 0;
  for (const skill of Object.keys(bySkill)) {
    const v = bySkill[skill];
    const weakTxt = v.weak.length ? v.weak.slice(0, 5).join('، ') : null;
    await run(env, 'INSERT INTO student_skill_results (id, student_user_id, placement_test_id, subject_id, skill, score, max_score, strength_points, weakness_points, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [newId('skr'), att.student_user_id, placement ? placement.id : null, (placement ? placement.subject_id : att.subject_id) || null, skill, v.score, v.max, null, weakTxt, nowIso()]);
    n += 1;
  }
  return n;
}
const PHASE4_ROUTES = [
  ['GET', '/api/admin/questions', 'questions.manage', (c) => adminQuestions(c.env, c.url).then(jsonResponse)],
  ['GET', '/api/admin/questions/:id', 'questions.manage', (c) => adminQuestionGet(c.env, c.params.id).then(jsonResponse)],
  ['POST', '/api/admin/questions', 'questions.manage', (c) => saveQuestion(c.env, c.request, c.auth, null, c.body).then(jsonResponse)],
  ['PATCH', '/api/admin/questions/:id', 'questions.manage', (c) => saveQuestion(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['DELETE', '/api/admin/questions/:id', 'questions.manage', (c) => deleteQuestion(c.env, c.request, c.auth, c.params.id).then(jsonResponse)],
  ['GET', '/api/admin/exams', 'exams.view', (c) => adminExams(c.env, c.auth, c.url).then(jsonResponse)],
  ['GET', '/api/admin/exams/:id', 'exams.view', (c) => examDetail(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/admin/exams', 'exams.manage', (c) => saveExam(c.env, c.request, c.auth, null, c.body).then(jsonResponse)],
  ['PATCH', '/api/admin/exams/:id', 'exams.manage', (c) => saveExam(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['POST', '/api/admin/exams/:id/status', 'exams.manage', (c) => setExamStatus(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['POST', '/api/admin/exams/:id/questions', 'exams.manage', (c) => addExamQuestions(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['DELETE', '/api/admin/exams/:id/questions/:linkId', 'exams.manage', (c) => removeExamQuestion(c.env, c.request, c.auth, c.params.id, c.params.linkId).then(jsonResponse)],
  ['GET', '/api/admin/attempts', 'exams.view', (c) => attemptsList(c.env, c.auth, c.url).then(jsonResponse)],
  ['GET', '/api/admin/attempts/:id', 'exams.view', (c) => attemptDetail(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/admin/attempts/:id/grade', 'exams.manage', (c) => gradeAttempt(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/admin/analytics/exams', 'analytics.view', (c) => examAnalytics(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/admin/study-plans', 'plans.manage', (c) => adminStudyPlans(c.env, c.auth, c.url).then(jsonResponse)],
  ['GET', '/api/admin/study-plans/:id', 'plans.manage', (c) => studyPlanDetail(c.env, c.params.id).then(jsonResponse)],
  ['POST', '/api/admin/study-plans', 'plans.manage', (c) => saveStudyPlan(c.env, c.request, c.auth, null, c.body).then(jsonResponse)],
  ['PATCH', '/api/admin/study-plans/:id', 'plans.manage', (c) => saveStudyPlan(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['DELETE', '/api/admin/study-plans/:id', 'plans.manage', (c) => deleteStudyPlan(c.env, c.request, c.auth, c.params.id).then(jsonResponse)],
  ['GET', '/api/admin/placements', 'exams.view', (c) => adminPlacements(c.env, c.url).then(jsonResponse)],
  ['POST', '/api/admin/placements', 'exams.manage', (c) => savePlacement(c.env, c.request, c.auth, null, c.body).then(jsonResponse)],
  ['PATCH', '/api/admin/placements/:id', 'exams.manage', (c) => savePlacement(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/teacher/questions', 'teacher', (c) => adminQuestions(c.env, c.url).then(jsonResponse)],
  ['POST', '/api/teacher/questions', 'teacher', (c) => saveQuestion(c.env, c.request, c.auth, null, c.body).then(jsonResponse)],
  ['PATCH', '/api/teacher/questions/:id', 'teacher', (c) => saveQuestion(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/teacher/exams', 'teacher', (c) => adminExams(c.env, c.auth, c.url).then(jsonResponse)],
  ['GET', '/api/teacher/exams/:id', 'teacher', (c) => examDetail(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/teacher/exams', 'teacher', (c) => saveExam(c.env, c.request, c.auth, null, c.body).then(jsonResponse)],
  ['PATCH', '/api/teacher/exams/:id', 'teacher', (c) => saveExam(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['POST', '/api/teacher/exams/:id/status', 'teacher', (c) => setExamStatus(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['POST', '/api/teacher/exams/:id/questions', 'teacher', (c) => addExamQuestions(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/teacher/attempts', 'teacher', (c) => attemptsList(c.env, c.auth, c.url).then(jsonResponse)],
  ['GET', '/api/teacher/attempts/:id', 'teacher', (c) => attemptDetail(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/teacher/attempts/:id/grade', 'teacher', (c) => gradeAttempt(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/teacher/analytics', 'teacher', (c) => examAnalytics(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/teacher/study-plans', 'teacher', (c) => adminStudyPlans(c.env, c.auth, c.url).then(jsonResponse)],
  ['GET', '/api/student/exams', 'student', (c) => studentExams(c.env, c.auth).then(jsonResponse)],
  ['POST', '/api/student/exams/:id/start', 'student', (c) => startAttempt(c.env, c.request, c.auth, c.params.id).then(jsonResponse)],
  ['GET', '/api/student/attempts/:id', 'student', (c) => attemptDetail(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/student/attempts/:id/submit', 'student', (c) => submitAttempt(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/student/results', 'student', (c) => studentResults(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/student/study-plans', 'student', (c) => studentStudyPlans(c.env, c.auth).then(jsonResponse)],
  ['POST', '/api/student/study-plans/items/:id/toggle', 'student', (c) => togglePlanItem(c.env, c.request, c.auth, c.params.id).then(jsonResponse)],
  ['GET', '/api/student/placements', 'student', (c) => studentPlacements(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/student/skills', 'student', (c) => studentSkills(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/student/recommendations', 'student', (c) => studentRecommendations(c.env, c.auth).then(jsonResponse)],
  ['POST', '/api/student/recommendations/:id/done', 'student', (c) => closeRecommendation(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/student/reviews/:id/done', 'student', (c) => completeReview(c.env, c.auth, c.params.id).then(jsonResponse)]
];
const ADMIN_JS_PART5 = `
(function(){
var H=window.__ACAD_ADMIN__; var api=H.api, esc=H.esc, toast=H.toast, modal=H.modal, closeModal=H.closeModal, formHtml=H.formHtml, readForm=H.readForm, confirmAction=H.confirmAction, statusPill=H.statusPill, fmtDate=H.fmtDate, money=H.money, has=H.has, arCount=H.arCount, VIEWS=H.VIEWS;
var NL=String.fromCharCode(10);
var QTYPES={single_choice:'اختيار واحد',multi_choice:'اختيارات متعددة',true_false:'صح / خطأ',fill_blank:'إكمال فراغ',short_text:'إجابة قصيرة',essay:'مقالي',matching:'مطابقة',ordering:'ترتيب',image_question:'سؤال بصورة',image_choice:'اختيار بصورة'};
var QDIFF={easy:'سهل',medium:'متوسط',hard:'صعب'};
var ETYPES={comprehensive:'شامل',lesson:'درس',unit:'وحدة',quiz:'اختبار قصير',mock:'محاكاة',placement:'تحديد مستوى',practice:'تدريب'};
var ESTATUS={draft:'مسودة',active:'مفعّل',closed:'مغلق',archived:'مؤرشف'};
var ATSTATUS={in_progress:'جارٍ',submitted:'بانتظار التصحيح',graded:'مصححة',expired:'منتهية'};
var LISTS={};
async function meta(){
  if(LISTS.subjects) return LISTS;
  var r=await api('/api/public/bootstrap');
  LISTS.subjects=(r.data&&r.data.subjects)||[]; LISTS.grades=(r.data&&r.data.grades)||[];
  return LISTS;
}
function opts(list,val,empty){
  return (empty?'<option value="">'+esc(empty)+'</option>':'')+(list||[]).map(function(o){ return '<option value="'+esc(o.id)+'"'+(String(val||'')===String(o.id)?' selected':'')+'>'+esc(o.name_ar)+'</option>'; }).join('');
}
function mapOpts(map,val,empty){
  return (empty?'<option value="">'+esc(empty)+'</option>':'')+Object.keys(map).map(function(k){ return '<option value="'+esc(k)+'"'+(String(val||'')===k?' selected':'')+'>'+esc(map[k])+'</option>'; }).join('');
}
VIEWS.questions=async function(view,args){
  var m=await meta(); var st={subject:'',grade:'',type:'',difficulty:'',q:''};
  async function draw(){
    var qs=[]; if(st.subject) qs.push('subject_id='+encodeURIComponent(st.subject)); if(st.grade) qs.push('grade_id='+encodeURIComponent(st.grade)); if(st.type) qs.push('type='+encodeURIComponent(st.type)); if(st.difficulty) qs.push('difficulty='+encodeURIComponent(st.difficulty)); if(st.q) qs.push('q='+encodeURIComponent(st.q));
    var r=await api('/api/admin/questions'+(qs.length?'?'+qs.join('&'):''));
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var list=r.data.questions||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">بنك الأسئلة</h3><button class="btn" id="qAdd">سؤال جديد</button></div>'+
    '<div class="toolbar"><select id="fSub">'+opts(m.subjects,st.subject,'كل المواد')+'</select><select id="fGr">'+opts(m.grades,st.grade,'كل الصفوف')+'</select><select id="fTy">'+mapOpts(QTYPES,st.type,'كل الأنواع')+'</select><select id="fDi">'+mapOpts(QDIFF,st.difficulty,'كل المستويات')+'</select><input id="fQ" placeholder="بحث في النص أو الكلمات" value="'+esc(st.q)+'"></div>'+
    '<p class="hint">'+arCount(r.data.count||0,'سؤال')+'</p>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>السؤال</th><th>النوع</th><th>المستوى</th><th class="hide-sm">المادة / الصف</th><th>النقاط</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(q){
      return '<tr><td>'+esc(q.question_text||'')+(q.options_count?'<div class="muted" style="font-size:.75rem">'+esc(q.options_count)+' اختيار</div>':'')+'</td><td>'+esc(QTYPES[q.question_type]||q.question_type)+'</td><td>'+esc(QDIFF[q.difficulty]||q.difficulty)+'</td><td class="hide-sm">'+esc(q.subject_name||'—')+' — '+esc(q.grade_name||'—')+'</td><td>'+esc(q.points)+'</td><td><button class="btn sm ghost" data-edit="'+esc(q.id)+'">تعديل</button> <button class="btn sm danger" data-del="'+esc(q.id)+'">حذف</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">📝</div><p>لا أسئلة بعد. ابدأ بإضافة سؤال.</p></div>')+'</div>';
    view.querySelector('#fSub').onchange=function(){ st.subject=this.value; draw(); };
    view.querySelector('#fGr').onchange=function(){ st.grade=this.value; draw(); };
    view.querySelector('#fTy').onchange=function(){ st.type=this.value; draw(); };
    view.querySelector('#fDi').onchange=function(){ st.difficulty=this.value; draw(); };
    view.querySelector('#fQ').onchange=function(){ st.q=this.value; draw(); };
    view.querySelector('#qAdd').onclick=function(){ editQuestion(null,m); };
    view.querySelectorAll('[data-edit]').forEach(function(b){ b.onclick=function(){ editQuestion(b.getAttribute('data-edit'),m); }; });
    view.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ confirmAction('حذف السؤال نهائيًا؟',async function(){ var res=await api('/api/admin/questions/'+b.getAttribute('data-del'),'DELETE'); if(res.data.ok){ toast('تم الحذف'); draw(); } else toast(res.data.error,false); }); }; });
  }
  await draw();
};
async function editQuestion(id,m){
  var q={question_type:'single_choice',difficulty:'medium',points:1,status:'active'}, optionsText='';
  if(id){
    var r=await api('/api/admin/questions/'+id);
    if(!r.data.ok){ toast(r.data.error,false); return; }
    q=r.data.question;
    optionsText=(r.data.options||[]).map(function(o){ return (o.is_correct?'*':'')+(o.option_text||''); }).join(NL);
  }
  var body='<div class="form-grid">'+
  '<div class="field full"><label>نص السؤال *</label><textarea name="question_text" required>'+esc(q.question_text||'')+'</textarea></div>'+
  '<div class="field"><label>النوع</label><select name="question_type">'+mapOpts(QTYPES,q.question_type)+'</select></div>'+
  '<div class="field"><label>المستوى</label><select name="difficulty">'+mapOpts(QDIFF,q.difficulty)+'</select></div>'+
  '<div class="field"><label>المادة</label><select name="subject_id">'+opts(m.subjects,q.subject_id,'بدون مادة')+'</select></div>'+
  '<div class="field"><label>الصف</label><select name="grade_id">'+opts(m.grades,q.grade_id,'بدون صف')+'</select></div>'+
  '<div class="field"><label>الوحدة</label><input name="unit" value="'+esc(q.unit||'')+'"></div>'+
  '<div class="field"><label>الدرس</label><input name="lesson" value="'+esc(q.lesson||'')+'"></div>'+
  '<div class="field"><label>النقاط</label><input name="points" type="number" step="0.5" min="0.5" value="'+esc(q.points||1)+'"></div>'+
  '<div class="field"><label>رابط صورة السؤال</label><input name="question_image_url" value="'+esc(q.question_image_url||'')+'" placeholder="https://"></div>'+
  '<div class="field full"><label>الاختيارات (كل اختيار في سطر، وضع * قبل الصحيح)</label><textarea name="optionsText" placeholder="اختيار أول'+NL+'*اختيار صحيح">'+esc(optionsText)+'</textarea><span class="hint">لسؤال صح/خطأ لا تحتاج كتابة اختيارات.</span></div>'+
  '<div class="field full"><label>الإجابة الصحيحة (لإكمال الفراغ أو الإجابة القصيرة، افصل البدائل بـ |)</label><input name="correct_answer" value="'+esc(q.correct_answer||'')+'"></div>'+
  '<div class="field full"><label>التفسير بعد التصحيح</label><textarea name="explanation">'+esc(q.explanation||'')+'</textarea></div>'+
  '<div class="field full"><label>كلمات مفتاحية للبحث</label><input name="keywords" value="'+esc(q.keywords||'')+'"></div>'+
  '</div><div class="modal-actions"><button class="btn ghost" id="qCancel">إلغاء</button><button class="btn" id="qSave">حفظ السؤال</button></div>';
  modal(id?'تعديل سؤال':'سؤال جديد',body,function(root){
    root.querySelector('#qCancel').onclick=closeModal;
    root.querySelector('#qSave').onclick=async function(){
      var v={}; root.querySelectorAll('[name]').forEach(function(el){ v[el.name]=el.value; });
      var lines=String(v.optionsText||'').split(NL).map(function(s){ return s.trim(); }).filter(function(s){ return s.length>0; });
      v.options=lines.map(function(line){ var c=line.charAt(0)==='*'; return { option_text:c?line.slice(1).trim():line, is_correct:c?1:0 }; });
      delete v.optionsText;
      var res=id?await api('/api/admin/questions/'+id,'PATCH',v):await api('/api/admin/questions','POST',v);
      if(res.data.ok){ toast(res.data.message||'تم الحفظ'); closeModal(); H.render(); } else toast(res.data.error,false);
    };
  });
}
VIEWS.exams=async function(view,args){
  var m=await meta(); var st={status:'',type:''};
  async function draw(){
    var qs=[]; if(st.status) qs.push('status='+st.status); if(st.type) qs.push('type='+st.type);
    var r=await api('/api/admin/exams'+(qs.length?'?'+qs.join('&'):''));
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var list=r.data.exams||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">الامتحانات</h3><button class="btn" id="exAdd">امتحان جديد</button></div>'+
    '<div class="toolbar"><select id="fSt">'+mapOpts(ESTATUS,st.status,'كل الحالات')+'</select><select id="fTy">'+mapOpts(ETYPES,st.type,'كل الأنواع')+'</select></div>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>الامتحان</th><th>النوع</th><th class="hide-sm">المدرس</th><th>الأسئلة</th><th>المحاولات</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(e){
      return '<tr><td>'+esc(e.title)+'<div class="muted" style="font-size:.75rem">'+esc(e.course_title||e.subject_name||'—')+'</div></td><td>'+esc(ETYPES[e.exam_type]||e.exam_type)+'</td><td class="hide-sm">'+esc(e.teacher_name||'—')+'</td><td>'+arCount(e.questions_count_now||0,'سؤال')+' — '+arCount(e.total_points||0,'نقطة')+'</td><td>'+esc(e.attempts_count||0)+'</td><td>'+statusPill(e.status)+'</td><td><button class="btn sm ghost" data-qs="'+esc(e.id)+'">الأسئلة</button> <button class="btn sm ghost" data-edit="'+esc(e.id)+'">تعديل</button> '+(e.status==='active'?'<button class="btn sm ghost" data-close="'+esc(e.id)+'">إغلاق</button>':'<button class="btn sm" data-act="'+esc(e.id)+'">تفعيل</button>')+' <button class="btn sm ghost" data-res="'+esc(e.id)+'">النتائج</button> <button class="btn sm ghost" data-aud="'+esc(e.id)+'">الجمهور</button> <button class="btn sm danger" data-delex="'+esc(e.id)+'">حذف</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">🗂️</div><p>لا امتحانات بعد.</p></div>')+'</div>';
    view.querySelector('#fSt').onchange=function(){ st.status=this.value; draw(); };
    view.querySelector('#fTy').onchange=function(){ st.type=this.value; draw(); };
    view.querySelector('#exAdd').onclick=function(){ editExam(null,m); };
    view.querySelectorAll('[data-edit]').forEach(function(b){ b.onclick=function(){ editExam(b.getAttribute('data-edit'),m); }; });
    view.querySelectorAll('[data-qs]').forEach(function(b){ b.onclick=function(){ examQuestions(b.getAttribute('data-qs'),m); }; });
    view.querySelectorAll('[data-act]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/admin/exams/'+b.getAttribute('data-act')+'/status','POST',{status:'active'}); if(res.data.ok){ toast('تم التفعيل'); draw(); } else toast(res.data.error,false); }; });
    view.querySelectorAll('[data-close]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/admin/exams/'+b.getAttribute('data-close')+'/status','POST',{status:'closed'}); if(res.data.ok){ toast('تم الإغلاق'); draw(); } else toast(res.data.error,false); }; });
    view.querySelectorAll('[data-aud]').forEach(function(b){ b.onclick=function(){ openAudience(b.getAttribute('data-aud')); }; });
      function openAudience(examId){
    (async function(){
      var r=await api('/api/admin/exams/'+encodeURIComponent(examId)+'/audience');
      if(!r.data.ok){ toast(r.data.error,false); return; }
      var boot=await api('/api/public/bootstrap');
      var grades=(boot.data&&boot.data.grades)||[];
      var cs=await api('/api/admin/courses'); var courses=(cs.data&&cs.data.courses)||[];
      var ts=await api('/api/admin/users?role=teacher&limit=100'); var teachers=(ts.data&&ts.data.users)||[];
      var ss=await api('/api/admin/users?role=student&limit=200'); var students=(ss.data&&ss.data.users)||[];
      var cur=(r.data.assignments||[]).map(function(a){ return {target_type:a.target_type,target_id:a.target_id}; });
      function nameOf(t,id){
        if(t==='all') return 'كل الطلاب';
        if(t==='grade'){ var g=grades.filter(function(x){return x.id===id;})[0]; return 'صف: '+(g?g.name_ar:id); }
        if(t==='course'){ var c=courses.filter(function(x){return x.id===id;})[0]; return 'كورس: '+(c?c.title:id); }
        if(t==='teacher'){ var u=teachers.filter(function(x){return x.id===id;})[0]; return 'مدرس: '+(u?u.full_name:id); }
        var st=students.filter(function(x){return x.id===id;})[0]; return 'طالب: '+(st?st.full_name:id);
      }
      function opts(list,label){ return (list||[]).map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o[label]||'')+'</option>'; }).join(''); }
      function draw(m){
        m.innerHTML='<p class="hint">لن يظهر الامتحان لأي طالب إلا إذا أُضيف هنا. بدون جمهور يبقى مخفيًا تمامًا.</p>'+
        '<div class="chips">'+(cur.length?cur.map(function(a,i){ return '<span class="pill">'+esc(nameOf(a.target_type,a.target_id))+' <button class="btn sm ghost" data-del="'+i+'">×</button></span>'; }).join(''):'<span class="pill mut">لا جمهور محدد</span>')+'</div>'+
        '<label>صف</label><div class="row"><select id="aGrade">'+opts(grades,'name_ar')+'</select><button class="btn sm" data-add="grade">إضافة</button></div>'+
        '<label>كورس</label><div class="row"><select id="aCourse">'+opts(courses,'title')+'</select><button class="btn sm" data-add="course">إضافة</button></div>'+
        '<label>مدرس (كل طلاب كورساته)</label><div class="row"><select id="aTeacher">'+opts(teachers,'full_name')+'</select><button class="btn sm" data-add="teacher">إضافة</button></div>'+
        '<label>طالب بعينه</label><div class="row"><select id="aStudent">'+opts(students,'full_name')+'</select><button class="btn sm" data-add="student">إضافة</button></div>'+
        '<div class="row"><button class="btn" id="aAll">كل الطلاب</button><button class="btn" id="aSave">حفظ الجمهور</button><button class="btn ghost" id="aClose">إغلاق</button></div>';
        m.querySelector('#aClose').onclick=function(){ closeModal(); };
        m.querySelector('#aAll').onclick=function(){ cur=[{target_type:'all',target_id:null}]; draw(m); };
        m.querySelectorAll('[data-add]').forEach(function(b){ b.onclick=function(){
          var t=b.getAttribute('data-add'); var sel={grade:'#aGrade',course:'#aCourse',teacher:'#aTeacher',student:'#aStudent'}[t];
          var v=m.querySelector(sel).value; if(!v) return;
          if(t!=='all'&&cur.some(function(x){return x.target_type===t&&x.target_id===v;})) return;
          cur.push({target_type:t,target_id:v}); draw(m);
        }; });
        m.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ cur.splice(Number(b.getAttribute('data-del')),1); draw(m); }; });
        m.querySelector('#aSave').onclick=async function(){
          var res=await api('/api/admin/exams/'+encodeURIComponent(examId)+'/audience','POST',{assignments:cur});
          if(!res.data.ok){ toast(res.data.error,false); return; }
          toast('حُفظ الجمهور — سيظهر لـ '+arCount(res.data.students||0,'طالب'),true); closeModal(); draw();
        };
      }
      modal('جمهور الامتحان','<div id="audBody"></div>',function(m){ draw(m.querySelector('#audBody')); });
    })();
  }
view.querySelectorAll('[data-res]').forEach(function(b){ b.onclick=function(){ location.hash='#/grading/'+b.getAttribute('data-res'); }; });
  }
  await draw();
};
async function editExam(id,m){
  var e={exam_type:'quiz',status:'draft',duration_minutes:30,max_attempts:1,results_visibility:'after_submit',show_answers_policy:'after_exam'};
  if(id){ var r=await api('/api/admin/exams/'+id); if(!r.data.ok){ toast(r.data.error,false); return; } e=r.data.exam; }
  var body='<div class="form-grid">'+
  '<div class="field full"><label>عنوان الامتحان *</label><input name="title" value="'+esc(e.title||'')+'" required></div>'+
  '<div class="field"><label>النوع</label><select name="exam_type">'+mapOpts(ETYPES,e.exam_type)+'</select></div>'+
  '<div class="field"><label>الحالة</label><select name="status">'+mapOpts(ESTATUS,e.status)+'</select></div>'+
  '<div class="field"><label>المادة</label><select name="subject_id">'+opts(m.subjects,e.subject_id,'بدون مادة')+'</select></div>'+
  '<div class="field"><label>الصف</label><select name="grade_id">'+opts(m.grades,e.grade_id,'بدون صف')+'</select></div>'+
  '<div class="field"><label>المدة (دقائق)</label><input name="duration_minutes" type="number" min="1" value="'+esc(e.duration_minutes||30)+'"></div>'+
  '<div class="field"><label>عدد المحاولات</label><input name="max_attempts" type="number" min="1" value="'+esc(e.max_attempts||1)+'"></div>'+
  '<div class="field"><label>يبدأ في</label><input name="starts_at" type="datetime-local" value="'+esc((e.starts_at||'').slice(0,16))+'"></div>'+
  '<div class="field"><label>ينتهي في</label><input name="ends_at" type="datetime-local" value="'+esc((e.ends_at||'').slice(0,16))+'"></div>'+
  '<div class="field"><label>إظهار النتيجة</label><select name="results_visibility"><option value="after_submit"'+(e.results_visibility==='after_submit'?' selected':'')+'>بعد التسليم</option><option value="immediately"'+(e.results_visibility==='immediately'?' selected':'')+'>فورًا</option><option value="after_end"'+(e.results_visibility==='after_end'?' selected':'')+'>بعد انتهاء الوقت</option><option value="after_review"'+(e.results_visibility==='after_review'?' selected':'')+'>بعد مراجعة المدرس</option></select></div>'+
  '<div class="field"><label>إظهار الإجابات الصحيحة</label><select name="show_answers_policy"><option value="after_exam"'+(e.show_answers_policy==='after_exam'?' selected':'')+'>بعد الامتحان</option><option value="per_question"'+(e.show_answers_policy==='per_question'?' selected':'')+'>بعد كل سؤال</option><option value="after_end"'+(e.show_answers_policy==='after_end'?' selected':'')+'>بعد انتهاء الوقت</option><option value="after_review"'+(e.show_answers_policy==='after_review'?' selected':'')+'>بعد المراجعة</option><option value="never"'+(e.show_answers_policy==='never'?' selected':'')+'>أبدًا</option></select></div>'+
  '<div class="field full"><label>الوصف</label><textarea name="description">'+esc(e.description||'')+'</textarea></div>'+
  '</div><div class="modal-actions"><button class="btn ghost" id="eCancel">إلغاء</button><button class="btn" id="eSave">حفظ</button></div>';
  modal(id?'تعديل امتحان':'امتحان جديد',body,function(root){
    root.querySelector('#eCancel').onclick=closeModal;
    root.querySelector('#eSave').onclick=async function(){
      var v={}; root.querySelectorAll('[name]').forEach(function(el){ v[el.name]=el.value; });
      if(v.starts_at) v.starts_at=new Date(v.starts_at).toISOString();
      if(v.ends_at) v.ends_at=new Date(v.ends_at).toISOString();
      var res=id?await api('/api/admin/exams/'+id,'PATCH',v):await api('/api/admin/exams','POST',v);
      if(res.data.ok){ toast(res.data.message||'تم الحفظ'); closeModal(); H.render(); } else toast(res.data.error,false);
    };
  });
  view.querySelectorAll('[data-delex]').forEach(function(b){ b.onclick=function(){
    confirmAction('حذف الامتحان وكل محاولاته ونتائجه وتوجيهاته؟', async function(){
      var res=await api('/api/admin/exams/'+encodeURIComponent(b.getAttribute('data-delex')),'DELETE',{});
      if(!res.data.ok){ toast(res.data.error,false); return; }
      toast('تم حذف الامتحان'); VIEWS.exams(view);
    });
  }; });
}
async function examQuestions(examId,m){
  var cur=await api('/api/admin/exams/'+examId);
  if(!cur.data.ok){ toast(cur.data.error,false); return; }
  var chosen={}; (cur.data.questions||[]).forEach(function(q){ chosen[q.id]=q; });
  var bank=await api('/api/admin/questions');
  var all=(bank.data.questions||[]);
  var rows=all.map(function(q){
    return '<label class="lesson-item" style="cursor:pointer"><input type="checkbox" data-pick="'+esc(q.id)+'"'+(chosen[q.id]?' checked':'')+' style="width:auto"> <span style="flex:1">'+esc(q.question_text||'')+'</span><span class="muted" style="font-size:.75rem">'+esc(QTYPES[q.question_type]||'')+' • '+esc(q.points)+'</span></label>';
  }).join('')||'<p class="muted">بنك الأسئلة فاضي.</p>';
  var body='<p class="hint">اختر الأسئلة التي تدخل الامتحان. النقاط الافتراضية لكل سؤال كما في البنك.</p><div style="max-height:50vh;overflow:auto">'+rows+'</div><div class="modal-actions"><button class="btn ghost" id="xClose">إغلاق</button><button class="btn" id="xSave">حفظ الاختيار</button></div>';
  modal('أسئلة الامتحان',body,function(root){
    root.querySelector('#xClose').onclick=closeModal;
    root.querySelector('#xSave').onclick=async function(){
      var picked=[]; root.querySelectorAll('[data-pick]').forEach(function(el){ if(el.checked) picked.push(el.getAttribute('data-pick')); });
      if(picked.length){
        var res=await api('/api/admin/exams/'+examId+'/questions','POST',{question_ids:picked});
        if(!res.data.ok){ toast(res.data.error,false); return; }
      }
      toast('تم تحديث أسئلة الامتحان'); closeModal(); H.render();
    };
  });
}
VIEWS.grading=async function(view,args){
  var st={status:'',exam:args&&args[0]?args[0]:''};
  async function draw(){
    var qs=[]; if(st.status) qs.push('status='+st.status); if(st.exam) qs.push('exam_id='+st.exam);
    var r=await api('/api/admin/attempts'+(qs.length?'?'+qs.join('&'):''));
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var list=r.data.attempts||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">التصحيح والنتائج</h3><select id="gSt" style="margin-inline-start:auto">'+mapOpts(ATSTATUS,st.status,'كل المحاولات')+'</select></div>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الامتحان</th><th class="hide-sm">التسليم</th><th>الدرجة</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(a){
      var pct=a.max_score>0?Math.round(Number(a.score||0)/Number(a.max_score)*100):0;
      return '<tr><td>'+esc(a.student_name)+'</td><td>'+esc(a.exam_title)+'</td><td class="hide-sm">'+esc(fmtDate(a.submitted_at||a.started_at))+'</td><td>'+esc(a.score||0)+' من '+esc(a.max_score||0)+(a.status==='graded'?' <span class="muted">('+pct+'%)</span>':'')+'</td><td>'+statusPill(a.status)+'</td><td><button class="btn sm '+(a.manual_pending?'':'ghost')+'" data-open="'+esc(a.id)+'">'+(a.manual_pending?'تصحيح':'مراجعة')+'</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">✅</div><p>لا محاولات بعد.</p></div>')+'</div>';
    view.querySelector('#gSt').onchange=function(){ st.status=this.value; draw(); };
    view.querySelectorAll('[data-open]').forEach(function(b){ b.onclick=function(){ openAttempt(b.getAttribute('data-open'),draw); }; });
  }
  await draw();
};
async function openAttempt(id,after){
  var r=await api('/api/admin/attempts/'+id);
  if(!r.data.ok){ toast(r.data.error,false); return; }
  var a=r.data.attempt, answers=r.data.answers||[];
  var rows=answers.map(function(an){
    var mine=(an.selected_option_ids||'').split(',');
    var optHtml=(an.options||[]).map(function(o){
      var sel=mine.indexOf(o.id)>=0;
      var cls=o.is_correct?'color:#15803d;font-weight:700':(sel?'color:#B91C1C':'');
      return '<div style="'+cls+'">'+(sel?'◉ ':'○ ')+esc(o.option_text||'')+(o.is_correct?' ✓':'')+'</div>';
    }).join('');
    var manual=an.needs_manual_grade===1;
    return '<div class="lesson-item" style="display:block"><div style="font-weight:700;margin-bottom:.3rem">'+esc(an.question_text||'')+'</div>'+
    (optHtml?'<div style="margin-bottom:.3rem">'+optHtml+'</div>':'')+
    (an.answer_text?'<div class="muted">إجابة الطالب: '+esc(an.answer_text)+'</div>':'')+
    (an.explanation?'<div class="hint">التفسير: '+esc(an.explanation)+'</div>':'')+
    '<div style="display:flex;gap:.5rem;align-items:center;margin-top:.4rem"><span class="pill '+(an.is_correct===1?'ok':(an.is_correct===0?'err':'warn'))+'">'+esc(an.points_awarded||0)+' من '+esc(an.points||an.q_points||0)+'</span>'+
    (manual?'<input type="number" step="0.25" min="0" data-marks="'+esc(an.id)+'" value="'+esc(an.points_awarded||0)+'" style="width:90px"><input data-fb="'+esc(an.id)+'" placeholder="ملاحظة للطالب" style="flex:1"></div>':'</div>')+'</div>';
  }).join('')||'<p class="muted">لا إجابات.</p>';
  var body='<p class="hint">'+esc(a.student_name)+' — '+esc(a.exam_title)+' — الحالة: '+esc(ATSTATUS[a.status]||a.status)+'</p>'+rows+
  (r.data.can_grade?'<div class="modal-actions"><button class="btn ghost" id="aClose">إغلاق</button><button class="btn" id="aSave">حفظ التصحيح</button></div>':'<div class="modal-actions"><button class="btn ghost" id="aClose">إغلاق</button></div>');
  modal('مراجعة محاولة',body,function(root){
    root.querySelector('#aClose').onclick=closeModal;
    var save=root.querySelector('#aSave');
    if(save) save.onclick=async function(){
      var marks=[]; root.querySelectorAll('[data-marks]').forEach(function(el){ var id=el.getAttribute('data-marks'); var fb=root.querySelector('[data-fb="'+id+'"]'); marks.push({answer_id:id,points_awarded:Number(el.value)||0,feedback:fb?fb.value:''}); });
      if(!marks.length){ toast('لا أسئلة تحتاج تصحيحًا يدويًا',false); return; }
      var res=await api('/api/admin/attempts/'+a.id+'/grade','POST',{marks:marks});
      if(res.data.ok){ toast(res.data.message||'تم الحفظ'); closeModal(); if(after) after(); } else toast(res.data.error,false);
    };
  });
}
VIEWS['study-plans']=async function(view){
  var m=await meta();
  async function draw(){
    var r=await api('/api/admin/study-plans');
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var list=r.data.plans||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">خطط المذاكرة</h3><button class="btn" id="plAdd">خطة جديدة</button></div>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>الخطة</th><th class="hide-sm">الصف / المادة</th><th>البنود</th><th class="hide-sm">الفترة</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(p){
      return '<tr><td>'+esc(p.name)+'</td><td class="hide-sm">'+esc(p.grade_name||'—')+' — '+esc(p.subject_name||'—')+'</td><td>'+esc(p.items_count||0)+'</td><td class="hide-sm">'+esc((p.start_date||'—'))+' → '+esc((p.end_date||'—'))+'</td><td>'+statusPill(p.status)+'</td><td><button class="btn sm ghost" data-edit="'+esc(p.id)+'">تعديل</button> <button class="btn sm danger" data-del="'+esc(p.id)+'">حذف</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">🗓️</div><p>لا خطط بعد.</p></div>')+'</div>';
    view.querySelector('#plAdd').onclick=function(){ editPlan(null,m); };
    view.querySelectorAll('[data-edit]').forEach(function(b){ b.onclick=function(){ editPlan(b.getAttribute('data-edit'),m); }; });
    view.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ confirmAction('حذف الخطة وبنودها؟',async function(){ var res=await api('/api/admin/study-plans/'+b.getAttribute('data-del'),'DELETE'); if(res.data.ok){ toast('تم الحذف'); draw(); } else toast(res.data.error,false); }); }; });
  }
  await draw();
};
async function editPlan(id,m){
  var p={status:'draft'}, items=[];
  if(id){ var r=await api('/api/admin/study-plans/'+id); if(!r.data.ok){ toast(r.data.error,false); return; } p=r.data.plan; items=r.data.items||[]; }
  function itemRow(it){
    it=it||{};
    return '<div class="plan-item form-grid" style="margin-bottom:.4rem"><div class="field"><label>اليوم</label><input name="day_label" value="'+esc(it.day_label||'')+'" placeholder="السبت"></div><div class="field"><label>النوع</label><select name="item_type">'+mapOpts({lesson:'درس',practice:'تدريب',exam:'امتحان',review:'مراجعة',fix_errors:'إصلاح أخطاء',general_review:'مراجعة عامة'},it.item_type||'lesson')+'</select></div><div class="field full"><label>العنوان</label><input name="title" value="'+esc(it.title||'')+'"></div><div class="field full"><label>ملاحظات</label><input name="notes" value="'+esc(it.notes||'')+'"></div></div>';
  }
  var body='<div class="form-grid"><div class="field full"><label>اسم الخطة *</label><input id="plName" value="'+esc(p.name||'')+'"></div>'+
  '<div class="field"><label>الصف</label><select id="plGrade">'+opts(m.grades,p.grade_id,'كل الصفوف')+'</select></div>'+
  '<div class="field"><label>المادة</label><select id="plSubject">'+opts(m.subjects,p.subject_id,'كل المواد')+'</select></div>'+
  '<div class="field"><label>من</label><input id="plStart" type="date" value="'+esc(p.start_date||'')+'"></div>'+
  '<div class="field"><label>إلى</label><input id="plEnd" type="date" value="'+esc(p.end_date||'')+'"></div>'+
  '<div class="field"><label>وقت المذاكرة</label><input id="plTime" value="'+esc(p.study_time||'')+'" placeholder="٦ مساءً"></div>'+
  '<div class="field"><label>الحالة</label><select id="plStatus">'+mapOpts({draft:'مسودة',published:'منشورة',archived:'مؤرشفة'},p.status)+'</select></div>'+
  '<div class="field full"><label>الهدف</label><textarea id="plGoal">'+esc(p.goal||'')+'</textarea></div></div>'+
  '<h4 style="margin:.8rem 0 .4rem">بنود الخطة</h4><div id="plItems">'+items.map(itemRow).join('')+'</div>'+
  '<button class="btn ghost sm" id="plAddItem">+ بند</button>'+
  '<div class="modal-actions"><button class="btn ghost" id="plCancel">إلغاء</button><button class="btn" id="plSave">حفظ الخطة</button></div>';
  modal(id?'تعديل خطة':'خطة مذاكرة جديدة',body,function(root){
    root.querySelector('#plCancel').onclick=closeModal;
    root.querySelector('#plAddItem').onclick=function(){ var d=document.createElement('div'); d.innerHTML=itemRow({}); root.querySelector('#plItems').appendChild(d.firstElementChild); };
    root.querySelector('#plSave').onclick=async function(){
      var list=[]; root.querySelectorAll('.plan-item').forEach(function(row){
        var o={}; row.querySelectorAll('[name]').forEach(function(el){ o[el.name]=el.value; });
        if(o.title) list.push(o);
      });
      var payload={name:root.querySelector('#plName').value,grade_id:root.querySelector('#plGrade').value,subject_id:root.querySelector('#plSubject').value,start_date:root.querySelector('#plStart').value,end_date:root.querySelector('#plEnd').value,study_time:root.querySelector('#plTime').value,goal:root.querySelector('#plGoal').value,status:root.querySelector('#plStatus').value,items:list};
      var res=id?await api('/api/admin/study-plans/'+id,'PATCH',payload):await api('/api/admin/study-plans','POST',payload);
      if(res.data.ok){ toast(res.data.message||'تم الحفظ'); closeModal(); H.render(); } else toast(res.data.error,false);
    };
  });
}
VIEWS.placements=async function(view){
  var m=await meta();
  async function draw(){
    var r=await api('/api/admin/placements');
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
    var list=r.data.placements||[];
    var exams=await api('/api/admin/exams?type=placement');
    var examOpts=(exams.data.exams||[]).map(function(e){ return {id:e.id,name_ar:e.title}; });
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">اختبارات تحديد المستوى</h3><button class="btn" id="pcAdd">اختبار جديد</button></div><p class="hint">اختبار تحديد المستوى يعتمد على امتحان من نوع «تحديد مستوى»، والنتائج تظهر كمهارات في ملف الطالب.</p>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>الاختبار</th><th class="hide-sm">المادة</th><th>الامتحان</th><th>النتائج</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(p){
      return '<tr><td>'+esc(p.title)+'</td><td class="hide-sm">'+esc(p.subject_name||'—')+'</td><td>'+esc(p.exam_title||'—')+'</td><td>'+esc(p.results_count||0)+'</td><td>'+statusPill(p.status)+'</td><td><button class="btn sm ghost" data-edit="'+esc(p.id)+'">تعديل</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">🎯</div><p>لا اختبارات بعد.</p></div>')+'</div>';
    view.querySelector('#pcAdd').onclick=function(){ editPlacement(null,m,examOpts); };
    view.querySelectorAll('[data-edit]').forEach(function(b){ b.onclick=function(){ var p=list.filter(function(x){return x.id===b.getAttribute('data-edit');})[0]; editPlacement(p,m,examOpts); }; });
  }
  await draw();
};
function editPlacement(p,m,examOpts){
  p=p||{status:'draft'};
  var body='<div class="form-grid"><div class="field full"><label>عنوان الاختبار *</label><input id="pcTitle" value="'+esc(p.title||'')+'"></div>'+
  '<div class="field"><label>الصف</label><select id="pcGrade">'+opts(m.grades,p.grade_id,'كل الصفوف')+'</select></div>'+
  '<div class="field"><label>المادة</label><select id="pcSubject">'+opts(m.subjects,p.subject_id,'كل المواد')+'</select></div>'+
  '<div class="field"><label>المهارة</label><input id="pcSkill" value="'+esc(p.skill||'')+'"></div>'+
  '<div class="field"><label>الوحدة</label><input id="pcUnit" value="'+esc(p.unit||'')+'"></div>'+
  '<div class="field full"><label>الامتحان المرتبط</label><select id="pcExam">'+opts(examOpts,p.exam_id,'بدون امتحان')+'</select></div>'+
  '<div class="field"><label>الحالة</label><select id="pcStatus">'+mapOpts({draft:'مسودة',active:'مفعّل',archived:'مؤرشف'},p.status)+'</select></div></div>'+
  '<div class="modal-actions"><button class="btn ghost" id="pcCancel">إلغاء</button><button class="btn" id="pcSave">حفظ</button></div>';
  modal(p.id?'تعديل اختبار':'اختبار تحديد مستوى',body,function(root){
    root.querySelector('#pcCancel').onclick=closeModal;
    root.querySelector('#pcSave').onclick=async function(){
      var payload={title:root.querySelector('#pcTitle').value,grade_id:root.querySelector('#pcGrade').value,subject_id:root.querySelector('#pcSubject').value,skill:root.querySelector('#pcSkill').value,unit:root.querySelector('#pcUnit').value,exam_id:root.querySelector('#pcExam').value,status:root.querySelector('#pcStatus').value};
      var res=p.id?await api('/api/admin/placements/'+p.id,'PATCH',payload):await api('/api/admin/placements','POST',payload);
      if(res.data.ok){ toast(res.data.message||'تم الحفظ'); closeModal(); H.render(); } else toast(res.data.error,false);
    };
  });
}
VIEWS.analytics=async function(view){
  var r=await api('/api/admin/analytics/exams');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error)+'</div></div>'; return; }
  var o=r.data.overall||{}, per=r.data.per_exam||[], weak=r.data.weak_topics||[], studs=r.data.students||[];
  view.innerHTML='<div class="kpis"><div class="kpi"><span>الامتحانات</span><b>'+esc(o.exams||0)+'</b></div><div class="kpi"><span>المحاولات</span><b>'+esc(o.attempts||0)+'</b></div><div class="kpi"><span>متوسط النسبة</span><b>'+esc(Math.round(Number(o.avg_pct||0)))+'%</b></div><div class="kpi"><span>ناجحون</span><b>'+esc(o.passed||0)+'</b></div></div>'+
  '<div class="panel"><h3>أداء الامتحانات</h3>'+(per.length?'<div class="table-wrap"><table><thead><tr><th>الامتحان</th><th>المحاولات</th><th>متوسط النسبة</th><th>الناجحون</th></tr></thead><tbody>'+per.map(function(x){ return '<tr><td>'+esc(x.title)+'</td><td>'+esc(x.attempts||0)+'</td><td>'+esc(Math.round(Number(x.avg_pct||0)))+'%</td><td>'+arCount(x.passed||0,'ناجح')+'</td></tr>'; }).join('')+'</tbody></table></div>':'<p class="muted">لا بيانات بعد.</p>')+'</div>'+
  '<div class="panel"><h3>أصعب الموضوعات</h3>'+(weak.length?'<div class="table-wrap"><table><thead><tr><th>الوحدة</th><th>الدرس</th><th>عدد الأخطاء</th></tr></thead><tbody>'+weak.map(function(w){ return '<tr><td>'+esc(w.topic||'—')+'</td><td>'+esc(w.lesson||'—')+'</td><td>'+esc(w.wrong_count)+'</td></tr>'; }).join('')+'</tbody></table></div>':'<p class="muted">لا أخطاء مسجلة بعد.</p>')+'</div>'+
  '<div class="panel"><h3>أداء الطلاب</h3>'+(studs.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الامتحانات</th><th>المتوسط</th><th>الأفضل</th></tr></thead><tbody>'+studs.map(function(s){ return '<tr><td>'+esc(s.full_name)+'</td><td>'+esc(s.exams_taken)+'</td><td>'+esc(Math.round(Number(s.avg_pct||0)))+'%</td><td>'+esc(Math.round(Number(s.best||0)))+'%</td></tr>'; }).join('')+'</tbody></table></div>':'<p class="muted">لا نتائج منشورة بعد.</p>')+'</div>';
};
})();
`;
const PANEL_JS_5 = `
(function(){
var H=window.__PANEL_HELPERS__; var P=window.__PANEL__||{role:'student'};
var api=H.api, esc=H.esc, toast=H.toast, dt=H.dt, pill=H.pill, modal=H.modal, close=H.close, arCount=H.arCount, VIEWS=H.VIEWS;
var NL=String.fromCharCode(10);
var QTYPES={single_choice:'اختيار واحد',multi_choice:'اختيارات متعددة',true_false:'صح / خطأ',fill_blank:'إكمال فراغ',short_text:'إجابة قصيرة',essay:'مقالي',matching:'مطابقة',ordering:'ترتيب',image_question:'سؤال بصورة',image_choice:'اختيار بصورة'};
var ETYPES={comprehensive:'شامل',lesson:'درس',unit:'وحدة',quiz:'اختبار قصير',mock:'محاكاة',placement:'تحديد مستوى',practice:'تدريب'};
var ESTATUS={draft:'مسودة',active:'مفعّل',closed:'مغلق',archived:'مؤرشف'};
var ATSTATUS={in_progress:'جارٍ',submitted:'بانتظار التصحيح',graded:'مصححة',expired:'منتهية'};
function mapOpts(map,val,empty){ return (empty?'<option value="">'+esc(empty)+'</option>':'')+Object.keys(map).map(function(k){ return '<option value="'+esc(k)+'"'+(String(val||'')===k?' selected':'')+'>'+esc(map[k])+'</option>'; }).join(''); }
VIEWS['question-bank']=async function(v){
  var r=await api('/api/teacher/questions');
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>'; return; }
  var list=r.questions||[];
  v.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">بنك الأسئلة</h3><button class="btn" id="tqAdd">سؤال جديد</button></div>'+
  (list.length?'<div class="table-wrap"><table><thead><tr><th>السؤال</th><th>النوع</th><th class="hide-sm">المستوى</th><th>النقاط</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(q){
    return '<tr><td>'+esc(q.question_text||'')+'</td><td>'+esc(QTYPES[q.question_type]||q.question_type)+'</td><td class="hide-sm">'+esc(({easy:'سهل',medium:'متوسط',hard:'صعب'})[q.difficulty]||q.difficulty)+'</td><td>'+esc(q.points)+'</td><td><button class="btn sm ghost" data-edit="'+esc(q.id)+'">تعديل</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">📝</div><p>لا أسئلة بعد.</p></div>')+'</div>';
  v.querySelector('#tqAdd').onclick=function(){ tqEdit(null); };
  v.querySelectorAll('[data-edit]').forEach(function(b){ b.onclick=function(){ tqEdit(b.getAttribute('data-edit')); }; });
};
async function tqEdit(id){
  var q={question_type:'single_choice',difficulty:'medium',points:1}, optText='';
  if(id){ var r=await api('/api/teacher/questions'); var one=(r.questions||[]).filter(function(x){return x.id===id;})[0]; if(one) q=one; }
  var body='<div class="form-grid"><div class="field full"><label>نص السؤال *</label><textarea id="tqText">'+esc(q.question_text||'')+'</textarea></div>'+
  '<div class="field"><label>النوع</label><select id="tqType">'+mapOpts(QTYPES,q.question_type)+'</select></div>'+
  '<div class="field"><label>المستوى</label><select id="tqDiff">'+mapOpts({easy:'سهل',medium:'متوسط',hard:'صعب'},q.difficulty)+'</select></div>'+
  '<div class="field"><label>النقاط</label><input id="tqPoints" type="number" step="0.5" value="'+esc(q.points||1)+'"></div>'+
  '<div class="field"><label>الوحدة</label><input id="tqUnit" value="'+esc(q.unit||'')+'"></div>'+
  '<div class="field"><label>الدرس</label><input id="tqLesson" value="'+esc(q.lesson||'')+'"></div>'+
  '<div class="field full"><label>الاختيارات (سطر لكل اختيار، * قبل الصحيح)</label><textarea id="tqOpts">'+esc(optText)+'</textarea></div>'+
  '<div class="field full"><label>الإجابة الصحيحة (للفراغ/القصيرة، بدائل بـ |)</label><input id="tqCorrect" value="'+esc(q.correct_answer||'')+'"></div>'+
  '<div class="field full"><label>التفسير</label><textarea id="tqExp">'+esc(q.explanation||'')+'</textarea></div></div>'+
  '<div class="modal-actions"><button class="btn ghost" id="tqCancel">إلغاء</button><button class="btn" id="tqSave">حفظ</button></div>';
  modal(id?'تعديل سؤال':'سؤال جديد',body,function(root){
    root.querySelector('#tqCancel').onclick=close;
    root.querySelector('#tqSave').onclick=async function(){
      var lines=String(root.querySelector('#tqOpts').value||'').split(NL).map(function(s){return s.trim();}).filter(function(s){return s.length;});
      var payload={question_text:root.querySelector('#tqText').value,question_type:root.querySelector('#tqType').value,difficulty:root.querySelector('#tqDiff').value,points:root.querySelector('#tqPoints').value,unit:root.querySelector('#tqUnit').value,lesson:root.querySelector('#tqLesson').value,correct_answer:root.querySelector('#tqCorrect').value,explanation:root.querySelector('#tqExp').value,
        options:lines.map(function(l){ var c=l.charAt(0)==='*'; return {option_text:c?l.slice(1).trim():l,is_correct:c?1:0}; })};
      var res=id?await api('/api/teacher/questions/'+id,'PATCH',payload):await api('/api/teacher/questions','POST',payload);
      if(res.ok){ toast(res.message||'تم الحفظ'); close(); H.render(); } else toast(res.error,false);
    };
  });
}
function teacherAudience(examId){
  (async function(){
    var r=await api('/api/teacher/exams/'+encodeURIComponent(examId)+'/audience');
    if(!r.ok){ toast(r.error||'تعذر التحميل',false); return; }
    var cs=await api('/api/teacher/courses'); var courses=(cs&&cs.courses)||[];
    var st=await api('/api/teacher/students'); var students=(st&&st.students)||[];
    var cur=((r.assignments)||[]).map(function(a){ return {target_type:a.target_type,target_id:a.target_id}; });
    function nameOf(t,id){
      if(t==='all') return 'كل طلابي';
      if(t==='course'){ var c=courses.filter(function(x){return x.id===id;})[0]; return 'كورس: '+(c?c.title:id); }
      var s2=students.filter(function(x){return x.id===id;})[0]; return 'طالب: '+(s2?(s2.full_name||s2.name):id);
    }
    function opts(list,label){ return (list||[]).map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o[label]||o.full_name||'')+'</option>'; }).join(''); }
    function draw(m){
      m.innerHTML='<p class="hint">لن يظهر الامتحان لأي طالب إلا إذا أُضيف هنا.</p>'+
      '<div class="chips">'+(cur.length?cur.map(function(a,i){ return '<span class="pill">'+esc(nameOf(a.target_type,a.target_id))+' <button class="btn sm ghost" data-del="'+i+'">×</button></span>'; }).join(''):'<span class="pill mut">لا جمهور محدد</span>')+'</div>'+
      '<label>كورس</label><div class="row"><select id="taCourse">'+opts(courses,'title')+'</select><button class="btn sm" data-add="course">إضافة</button></div>'+
      '<label>طالب</label><div class="row"><select id="taStudent">'+opts(students,'full_name')+'</select><button class="btn sm" data-add="student">إضافة</button></div>'+
      '<div class="row"><button class="btn" id="taAll">كل طلابي</button><button class="btn" id="taSave">حفظ</button><button class="btn ghost" id="taClose">إغلاق</button></div>';
      m.querySelector('#taClose').onclick=function(){ close(); };
      m.querySelector('#taAll').onclick=function(){ cur=[{target_type:'teacher',target_id:P.user.id}]; draw(m); };
      m.querySelectorAll('[data-add]').forEach(function(b){ b.onclick=function(){
        var t=b.getAttribute('data-add'); var sel=t==='course'?'#taCourse':'#taStudent';
        var val=m.querySelector(sel).value; if(!val) return;
        cur.push({target_type:t,target_id:val}); draw(m);
      }; });
      m.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ cur.splice(Number(b.getAttribute('data-del')),1); draw(m); }; });
      m.querySelector('#taSave').onclick=async function(){
        var res=await api('/api/teacher/exams/'+encodeURIComponent(examId)+'/audience','POST',{assignments:cur});
        if(!res.ok){ toast(res.error||'تعذر الحفظ',false); return; }
        toast('حُفظ الجمهور — سيظهر لـ '+arCount(res.students||0,'طالب'),true); close(); VIEWS.exams(v);
      };
    }
    modal('جمهور الامتحان','<div id="taBody"></div>',function(m){ draw(m.querySelector('#taBody')); });
  })();
}
VIEWS.exams=async function(v,args){
  if(P.role==='student') return studentExams(v,args);
  var r=await api('/api/teacher/exams');
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>'; return; }
  var list=r.exams||[];
  v.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">امتحاناتي</h3><button class="btn" id="teAdd">امتحان جديد</button></div>'+
  (list.length?'<div class="table-wrap"><table><thead><tr><th>الامتحان</th><th>النوع</th><th>الأسئلة</th><th>المحاولات</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(e){
    return '<tr><td>'+esc(e.title)+'</td><td>'+esc(ETYPES[e.exam_type]||e.exam_type)+'</td><td>'+esc(e.questions_count_now||0)+'</td><td>'+esc(e.attempts_count||0)+'</td><td>'+pill(e.status)+'</td><td><button class="btn sm ghost" data-qs="'+esc(e.id)+'">الأسئلة</button> '+(e.status==='active'?'<button class="btn sm ghost" data-close="'+esc(e.id)+'">إغلاق</button>':'<button class="btn sm" data-act="'+esc(e.id)+'">تفعيل</button>')+' <button class="btn sm ghost" data-aud="'+esc(e.id)+'">الجمهور</button> <button class="btn sm danger" data-dele="'+esc(e.id)+'">حذف</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">🗂️</div><p>لا امتحانات بعد.</p></div>')+'</div>';
  v.querySelector('#teAdd').onclick=function(){ teExam(); };
  v.querySelectorAll('[data-dele]').forEach(function(b){ b.onclick=function(){
    confirmAction('حذف الامتحان وكل محاولاته ونتائجه؟', async function(){
      var res=await api('/api/teacher/exams/'+encodeURIComponent(b.getAttribute('data-dele')),'DELETE',{});
      if(!res.ok){ toast(res.error||'تعذر الحذف',false); return; }
      toast('تم حذف الامتحان'); VIEWS.exams(v);
    });
  }; });
  v.querySelectorAll('[data-aud]').forEach(function(b){ b.onclick=function(){ teacherAudience(b.getAttribute('data-aud')); }; });
  v.querySelectorAll('[data-qs]').forEach(function(b){ b.onclick=function(){ teExamQuestions(b.getAttribute('data-qs')); }; });
  v.querySelectorAll('[data-act]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/teacher/exams/'+b.getAttribute('data-act')+'/status','POST',{status:'active'}); if(res.ok){ toast('تم التفعيل'); H.render(); } else toast(res.error,false); }; });
  v.querySelectorAll('[data-close]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/teacher/exams/'+b.getAttribute('data-close')+'/status','POST',{status:'closed'}); if(res.ok){ toast('تم الإغلاق'); H.render(); } else toast(res.error,false); }; });
};
function teExam(){
  var body='<div class="form-grid"><div class="field full"><label>عنوان الامتحان *</label><input id="teTitle"></div>'+
  '<div class="field"><label>النوع</label><select id="teType">'+mapOpts(ETYPES,'quiz')+'</select></div>'+
  '<div class="field"><label>المدة (دقائق)</label><input id="teDur" type="number" min="1" value="30"></div>'+
  '<div class="field"><label>المحاولات</label><input id="teAtt" type="number" min="1" value="1"></div>'+
  '<div class="field"><label>إظهار النتيجة</label><select id="teVis"><option value="after_submit">بعد التسليم</option><option value="after_review">بعد المراجعة</option><option value="after_end">بعد انتهاء الوقت</option></select></div>'+
  '<div class="field full"><label>الوصف</label><textarea id="teDesc"></textarea></div></div>'+
  '<div class="modal-actions"><button class="btn ghost" id="teCancel">إلغاء</button><button class="btn" id="teSave">حفظ</button></div>';
  modal('امتحان جديد',body,function(root){
    root.querySelector('#teCancel').onclick=close;
    root.querySelector('#teSave').onclick=async function(){
      var res=await api('/api/teacher/exams','POST',{title:root.querySelector('#teTitle').value,exam_type:root.querySelector('#teType').value,duration_minutes:root.querySelector('#teDur').value,max_attempts:root.querySelector('#teAtt').value,results_visibility:root.querySelector('#teVis').value,description:root.querySelector('#teDesc').value,status:'draft'});
      if(res.ok){ toast(res.message||'تم الحفظ'); close(); H.render(); } else toast(res.error,false);
    };
  });
}
async function teExamQuestions(examId){
  var cur=await api('/api/teacher/exams/'+examId);
  if(!cur.ok){ toast(cur.error,false); return; }
  var chosen={}; (cur.questions||[]).forEach(function(q){ chosen[q.id]=1; });
  var bank=await api('/api/teacher/questions');
  var rows=(bank.questions||[]).map(function(q){ return '<label class="lesson-item" style="cursor:pointer"><input type="checkbox" data-pick="'+esc(q.id)+'"'+(chosen[q.id]?' checked':'')+' style="width:auto"> <span style="flex:1">'+esc(q.question_text||'')+'</span></label>'; }).join('')||'<p class="muted">بنك الأسئلة فاضي.</p>';
  modal('أسئلة الامتحان','<div style="max-height:50vh;overflow:auto">'+rows+'</div><div class="modal-actions"><button class="btn ghost" id="teQc">إغلاق</button><button class="btn" id="teQs">حفظ</button></div>',function(root){
    root.querySelector('#teQc').onclick=close;
    root.querySelector('#teQs').onclick=async function(){
      var picked=[]; root.querySelectorAll('[data-pick]').forEach(function(el){ if(el.checked) picked.push(el.getAttribute('data-pick')); });
      if(!picked.length){ toast('اختر سؤالًا واحدًا على الأقل',false); return; }
      var res=await api('/api/teacher/exams/'+examId+'/questions','POST',{question_ids:picked});
      if(res.ok){ toast('تم تحديث الأسئلة'); close(); H.render(); } else toast(res.error,false);
    };
  });
}
VIEWS.grading=async function(v){
  var r=await api('/api/teacher/attempts');
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>'; return; }
  var list=r.attempts||[];
  v.innerHTML='<div class="panel"><h3>التصحيح</h3>'+
  (list.length?'<div class="table-wrap"><table><thead><tr><th>الطالب</th><th>الامتحان</th><th class="hide-sm">التسليم</th><th>الدرجة</th><th>الحالة</th><th></th></tr></thead><tbody>'+list.map(function(a){
    return '<tr><td>'+esc(a.student_name)+'</td><td>'+esc(a.exam_title)+'</td><td class="hide-sm">'+esc(dt(a.submitted_at||a.started_at))+'</td><td>'+esc(a.score||0)+' من '+esc(a.max_score||0)+'</td><td>'+pill(a.status)+'</td><td><button class="btn sm '+(a.manual_pending?'':'ghost')+'" data-open="'+esc(a.id)+'">'+(a.manual_pending?'تصحيح':'مراجعة')+'</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="muted">لا محاولات بعد.</p>')+'</div>';
  v.querySelectorAll('[data-open]').forEach(function(b){ b.onclick=function(){ teOpenAttempt(b.getAttribute('data-open')); }; });
};
async function teOpenAttempt(id){
  var r=await api('/api/teacher/attempts/'+id);
  if(!r.ok){ toast(r.error,false); return; }
  var a=r.attempt, answers=r.answers||[];
  var rows=answers.map(function(an){
    var mine=String(an.selected_option_ids||'').split(',');
    var optHtml=(an.options||[]).map(function(o){ var sel=mine.indexOf(o.id)>=0; var c=o.is_correct?'color:#15803d;font-weight:700':(sel?'color:#B91C1C':''); return '<div style="'+c+'">'+(sel?'◉ ':'○ ')+esc(o.option_text||'')+'</div>'; }).join('');
    var manual=an.needs_manual_grade===1;
    return '<div class="lesson-item" style="display:block"><div style="font-weight:700">'+esc(an.question_text||'')+'</div>'+(optHtml?'<div>'+optHtml+'</div>':'')+(an.answer_text?'<div class="muted">إجابة الطالب: '+esc(an.answer_text)+'</div>':'')+
    '<div style="display:flex;gap:.5rem;align-items:center;margin-top:.4rem"><span class="pill '+(an.is_correct===1?'ok':(an.is_correct===0?'err':'warn'))+'">'+esc(an.points_awarded||0)+' من '+esc(an.points||0)+'</span>'+(manual?'<input type="number" step="0.25" min="0" data-marks="'+esc(an.id)+'" value="'+esc(an.points_awarded||0)+'" style="width:90px"><input data-fb="'+esc(an.id)+'" placeholder="ملاحظة" style="flex:1">':'')+'</div></div>';
  }).join('');
  modal('مراجعة محاولة',rows+'<div class="modal-actions"><button class="btn ghost" id="taClose">إغلاق</button>'+(r.can_grade?'<button class="btn" id="taSave">حفظ التصحيح</button>':'')+'</div>',function(root){
    root.querySelector('#taClose').onclick=close;
    var sv=root.querySelector('#taSave');
    if(sv) sv.onclick=async function(){
      var marks=[]; root.querySelectorAll('[data-marks]').forEach(function(el){ var id=el.getAttribute('data-marks'); var fb=root.querySelector('[data-fb="'+id+'"]'); marks.push({answer_id:id,points_awarded:Number(el.value)||0,feedback:fb?fb.value:''}); });
      if(!marks.length){ toast('لا أسئلة تحتاج تصحيحًا',false); return; }
      var res=await api('/api/teacher/attempts/'+a.id+'/grade','POST',{marks:marks});
      if(res.ok){ toast(res.message||'تم الحفظ'); close(); H.render(); } else toast(res.error,false);
    };
  });
}
async function studentExams(v,args){
  if(args&&args[0]==='take'&&args[1]) return examRunner(v,args[1]);
  var r=await api('/api/student/exams');
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>'; return; }
  var list=r.exams||[];
  v.innerHTML='<div class="panel"><h3>امتحاناتي</h3>'+
  (list.length?list.map(function(e){
    var res=e.result;
    var badge=res?'<span class="pill ok">'+esc(Math.round(Number(res.percentage||0)))+'%</span>':'';
    var btn=e.open_attempt?'<button class="btn sm" data-take="'+esc(e.id)+'">أكمل الامتحان</button>':(e.allowed?'<button class="btn sm" data-take="'+esc(e.id)+'">ابدأ</button>':'<span class="pill mut">يحتاج اشتراك</span>');
    return '<div class="lesson-item" style="display:block"><div style="display:flex;gap:.5rem;align-items:center"><b style="flex:1">'+esc(e.title)+'</b>'+badge+'</div><div class="muted" style="font-size:.8rem;margin:.3rem 0">'+esc(ETYPES[e.exam_type]||e.exam_type)+' • '+arCount(e.qcount||0,'سؤال')+' • '+arCount(e.duration_minutes,'دقيقة')+' • محاولاتك: '+esc(e.my_attempts||0)+' من '+esc(e.max_attempts)+'</div><div>'+btn+'</div></div>';
  }).join(''):'<div class="empty"><div class="ic">📝</div><p>لا امتحانات متاحة الآن.</p></div>')+'</div>';
  v.querySelectorAll('[data-take]').forEach(function(b){ b.onclick=function(){ location.hash='#/exams/take/'+b.getAttribute('data-take'); }; });
}
async function examRunner(v,examId){
  var r=await api('/api/student/exams/'+examId+'/start','POST',{});
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div><button class="btn ghost" onclick="location.hash=\\'#/exams\\'">رجوع</button></div>'; return; }
  var att=r.attempt, qs=r.questions||[], saved={};
  (r.saved||[]).forEach(function(s){ saved[s.question_id]=s; });
  var left=Number(r.exam.duration_minutes||30)*60;
  v.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">'+esc(r.exam.title)+'</h3><span class="pill" id="clock">'+esc(r.exam.duration_minutes)+':00</span></div>'+
  '<p class="hint">المجموع '+arCount(r.exam.total_points,'نقطة')+' — لا تغلق الصفحة قبل التسليم.</p>'+
  qs.map(function(q,i){
    var sv=saved[q.id]||{};
    var mine=String(sv.selected_option_ids||'').split(',');
    var inner='';
    if(q.question_type==='single_choice'||q.question_type==='image_choice'||q.question_type==='true_false'){
      var opts=q.options&&q.options.length?q.options:[{id:'true',option_text:'صح'},{id:'false',option_text:'خطأ'}];
      inner=opts.map(function(o){ return '<label class="lesson-item" style="cursor:pointer"><input type="radio" name="q_'+esc(q.id)+'" value="'+esc(o.id)+'"'+(mine.indexOf(o.id)>=0?' checked':'')+' style="width:auto"> <span style="flex:1">'+esc(o.option_text||'')+'</span></label>'; }).join('');
    } else if(q.question_type==='multi_choice'){
      inner=(q.options||[]).map(function(o){ return '<label class="lesson-item" style="cursor:pointer"><input type="checkbox" name="q_'+esc(q.id)+'" value="'+esc(o.id)+'"'+(mine.indexOf(o.id)>=0?' checked':'')+' style="width:auto"> <span style="flex:1">'+esc(o.option_text||'')+'</span></label>'; }).join('');
    } else if(q.question_type==='essay'){
      inner='<textarea name="q_'+esc(q.id)+'" rows="5" placeholder="اكتب إجابتك">'+esc(sv.answer_text||'')+'</textarea>';
    } else {
      inner='<input name="q_'+esc(q.id)+'" value="'+esc(sv.answer_text||'')+'" placeholder="إجابتك">';
    }
    return '<div class="lesson-item" style="display:block" data-q="'+esc(q.id)+'" data-t="'+esc(q.question_type)+'"><div style="font-weight:700;margin-bottom:.4rem">'+(i+1)+'. '+esc(q.question_text||'')+' <span class="muted" style="font-size:.75rem">('+arCount(q.points,'نقطة')+')</span></div>'+(q.question_image_url?'<img src="'+esc(q.question_image_url)+'" style="max-width:100%;border-radius:12px;margin-bottom:.4rem">':'')+inner+'</div>';
  }).join('')+
  '<div class="modal-actions" style="justify-content:flex-start"><button class="btn" id="subBtn">تسليم الامتحان</button><button class="btn ghost" id="backBtn">رجوع</button></div></div>';
  var clockEl=v.querySelector('#clock');
  var timer=setInterval(function(){ left-=1; if(left<0){ clearInterval(timer); return; } var m=Math.floor(left/60), s=left%60; clockEl.textContent=m+':'+(s<10?'0':'')+s; if(left<=60) clockEl.style.background='#FEE2E2'; },1000);
  window.__examTimer=timer;
  v.querySelector('#backBtn').onclick=function(){ clearInterval(timer); location.hash='#/exams'; };
  v.querySelector('#subBtn').onclick=async function(){
    var answers=[]; var miss=0;
    v.querySelectorAll('[data-q]').forEach(function(box){
      var qid=box.getAttribute('data-q'), type=box.getAttribute('data-t');
      var a={question_id:qid};
      if(type==='multi_choice'){ var sel=[]; box.querySelectorAll('input[type=checkbox]:checked').forEach(function(el){ sel.push(el.value); }); a.selected_option_ids=sel; if(!sel.length) miss++; }
      else if(type==='single_choice'||type==='image_choice'||type==='true_false'){ var rad=box.querySelector('input[type=radio]:checked'); a.selected_option_ids=rad?[rad.value]:[]; if(!rad) miss++; }
      else { var inp=box.querySelector('input,textarea'); a.answer_text=inp?inp.value:''; if(!a.answer_text) miss++; }
      answers.push(a);
    });
    if(miss>0 && !confirm('فيه '+arCount(miss,'سؤال')+' بدون إجابة. تسلّم برضه؟')) return;
    var res=await api('/api/student/attempts/'+att.id+'/submit','POST',{answers:answers});
    clearInterval(timer);
    if(res.ok){ toast(res.message||'تم التسليم'); location.hash='#/results'; } else toast(res.error,false);
  };
}
VIEWS.results=async function(v){
  var r=await api('/api/student/results');
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>'; return; }
  var rows=r.results||[], pend=r.pending||[];
  v.innerHTML='<div class="kpis"><div class="kpi"><span>المتوسط</span><b>'+esc(r.average||0)+'%</b></div><div class="kpi"><span>نتائج منشورة</span><b>'+esc(rows.length)+'</b></div><div class="kpi"><span>بانتظار التصحيح</span><b>'+esc(pend.filter(function(p){return p.status==='submitted';}).length)+'</b></div></div>'+
  '<div class="panel"><h3>نتائجي</h3>'+(rows.length?'<div class="table-wrap"><table><thead><tr><th>الامتحان</th><th>الدرجة</th><th>النسبة</th><th>صحيح / خطأ</th><th></th></tr></thead><tbody>'+rows.map(function(x){
    return '<tr><td>'+esc(x.exam_title)+'</td><td>'+esc(x.score)+' من '+esc(x.max_score)+'</td><td><span class="pill '+(Number(x.percentage)>=50?'ok':'err')+'">'+esc(Math.round(Number(x.percentage)))+'%</span></td><td>'+'صحيحة '+esc(x.correct_count)+' — خطأ '+esc(x.wrong_count)+'</td><td><button class="btn sm ghost" data-rev="'+esc(x.attempt_id)+'">مراجعة</button></td></tr>';
  }).join('')+'</tbody></table></div>':'<p class="muted">لا نتائج بعد.</p>')+'</div>'+
  (pend.length?'<div class="panel"><h3>قيد المعالجة</h3>'+pend.map(function(p){ return '<div class="lesson-item"><span style="flex:1">'+esc(p.exam_title)+'</span>'+pill(p.status)+'</div>'; }).join('')+'</div>':'');
  v.querySelectorAll('[data-rev]').forEach(function(b){ b.onclick=function(){ reviewAttempt(b.getAttribute('data-rev')); }; });
};
async function reviewAttempt(id){
  var r=await api('/api/student/attempts/'+id);
  if(!r.ok){ toast(r.error,false); return; }
  var answers=r.answers||[];
  var html=answers.map(function(an){
    var mine=String(an.selected_option_ids||'').split(',');
    var opts=(an.options||[]).map(function(o){ var sel=mine.indexOf(o.id)>=0; var c=o.is_correct===1?'color:#15803d;font-weight:700':(sel?'color:#B91C1C':''); return '<div style="'+c+'">'+(sel?'◉ ':'○ ')+esc(o.option_text||'')+(o.is_correct===1?' ✓':'')+'</div>'; }).join('');
    return '<div class="lesson-item" style="display:block"><div style="font-weight:700">'+esc(an.question_text||'')+'</div>'+(opts?'<div>'+opts+'</div>':'')+(an.answer_text?'<div class="muted">إجابتك: '+esc(an.answer_text)+'</div>':'')+(an.feedback?'<div class="hint">ملاحظة المدرس: '+esc(an.feedback)+'</div>':'')+(an.explanation?'<div class="hint">التفسير: '+esc(an.explanation)+'</div>':'')+
    '<div><span class="pill '+(an.is_correct===1?'ok':(an.is_correct===0?'err':'warn'))+'">'+esc(an.points_awarded||0)+' من '+esc(an.points||0)+'</span></div></div>';
  }).join('')||'<p class="muted">لا تفاصيل.</p>';
  modal('مراجعة الإجابات',html+'<div class="modal-actions"><button class="btn ghost" onclick="window.__PANEL_HELPERS__.close()">إغلاق</button></div>');
}
VIEWS['study-plan']=async function(v){
  var r=await api('/api/student/study-plans');
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>'; return; }
  var plans=r.plans||[];
  v.innerHTML=plans.length?plans.map(function(p){
    return '<div class="panel"><div class="toolbar"><h3 style="margin:0">'+esc(p.name)+'</h3><span class="pill ok">'+esc(p.percent)+'%</span></div><p class="hint">'+esc(p.subject_name||'')+(p.study_time?' • '+esc(p.study_time):'')+(p.goal?' • '+esc(p.goal):'')+'</p>'+
    (p.items||[]).map(function(it){ return '<div class="lesson-item"><span style="flex:1">'+(it.day_label?'<b>'+esc(it.day_label)+'</b> — ':'')+esc(it.title)+'</span><button class="btn sm '+(it.my_status==='done'?'':'ghost')+'" data-item="'+esc(it.id)+'">'+(it.my_status==='done'?'تم':'إتمام')+'</button></div>'; }).join('')+'</div>';
  }).join(''):'<div class="panel"><div class="empty"><div class="ic">🗓️</div><p>لا خطط مذاكرة منشورة لصفك بعد.</p></div></div>';
  v.querySelectorAll('[data-item]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/student/study-plans/items/'+b.getAttribute('data-item')+'/toggle','POST',{}); if(res.ok){ toast(res.message); H.render(); } else toast(res.error,false); }; });
};
VIEWS.placement=async function(v){
  var r=await api('/api/student/placements');
  var sk=await api('/api/student/skills');
  var list=(r.placements||[]), skills=(sk.skills||[]);
  v.innerHTML='<div class="panel"><h3>اختبارات تحديد المستوى</h3>'+
  (list.length?list.map(function(p){
    return '<div class="lesson-item"><span style="flex:1">'+esc(p.title)+(p.subject_name?' <span class="muted" style="font-size:.78rem">'+esc(p.subject_name)+'</span>':'')+'</span>'+(p.my_result?'<span class="pill ok">'+esc(Math.round(Number(p.my_result.score||0)))+' من '+esc(p.my_result.max_score||0)+'</span>':'<button class="btn sm" data-take="'+esc(p.exam_id||'')+'">ابدأ</button>')+'</div>';
  }).join(''):'<p class="muted">لا اختبارات متاحة الآن.</p>')+'</div>'+
  '<div class="panel"><h3>مهاراتي</h3>'+(skills.length?'<div class="table-wrap"><table><thead><tr><th>المهارة</th><th>الدرجة</th><th class="hide-sm">نقاط الضعف</th></tr></thead><tbody>'+skills.map(function(s){ return '<tr><td>'+esc(s.skill||'')+'</td><td>'+esc(s.score)+' من '+esc(s.max_score)+'</td><td class="hide-sm">'+esc(s.weakness_points||'—')+'</td></tr>'; }).join('')+'</tbody></table></div>':'<p class="muted">لم تخض اختبار تحديد مستوى بعد.</p>')+'</div>';
  v.querySelectorAll('[data-take]').forEach(function(b){ b.onclick=function(){ var id=b.getAttribute('data-take'); if(!id){ toast('هذا الاختبار غير مرتبط بامتحان',false); return; } location.hash='#/exams/take/'+id; }; });
};
VIEWS.review=async function(v){
  var r=await api('/api/student/recommendations');
  if(!r.ok){ v.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error)+'</div></div>'; return; }
  var recs=r.recommendations||[], revs=r.reviews||[];
  v.innerHTML='<div class="panel"><h3>توصيات المراجعة</h3>'+(recs.length?recs.map(function(x){
    return '<div class="lesson-item"><span style="flex:1">'+esc(x.reason||'')+'</span><button class="btn sm ghost" data-rec="'+esc(x.id)+'">تم</button></div>';
  }).join(''):'<p class="muted">لا توصيات الآن. حل امتحانًا وسيظهر هنا ما يحتاج مراجعة.</p>')+'</div>'+
  '<div class="panel"><h3>جدول المراجعة</h3>'+(revs.length?revs.map(function(x){
    return '<div class="lesson-item"><span style="flex:1">'+esc(x.topic)+'<div class="muted" style="font-size:.78rem">مستحقة '+esc(dt(x.due_at))+'</div></span><button class="btn sm" data-rev2="'+esc(x.id)+'">راجعت</button></div>';
  }).join(''):'<p class="muted">لا مراجعات مستحقة.</p>')+'</div>';
  v.querySelectorAll('[data-rec]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/student/recommendations/'+b.getAttribute('data-rec')+'/done','POST',{}); if(res.ok){ toast(res.message); H.render(); } else toast(res.error,false); }; });
  v.querySelectorAll('[data-rev2]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/student/reviews/'+b.getAttribute('data-rev2')+'/done','POST',{}); if(res.ok){ toast(res.message); H.render(); } else toast(res.error,false); }; });
};
})();
`;
AR_COUNT['طلب'] = ['طلب','طلبان','طلبات','طلبًا','طلب واحد'];
AR_COUNT['خطأ'] = ['خطأ','خطآن','أخطاء','خطأ','خطأ واحد'];
AR_COUNT['مرة'] = ['مرة','مرتان','مرات','مرة','مرة واحدة'];

async function aiEngineInfo(env) {
  const rows = await all(env, "SELECT key, value FROM academy_settings WHERE key IN ('ai_engine_mode','ai_engine_endpoint','ai_draft_required','ai_review_window_days','ai_max_conversation_messages')");
  const m = {};
  for (const r of rows) m[r.key] = r.value;
  return {
    mode: m.ai_engine_mode || 'rules',
    endpoint_set: !!(m.ai_engine_endpoint || '').trim(),
    draft_required: (m.ai_draft_required || '1') !== '0',
    review_window_days: Number(m.ai_review_window_days || 30) || 30,
    max_messages: Number(m.ai_max_conversation_messages || 40) || 40
  };
}

function periodKeyFor(period, d) {
  const day = cairoDateKey(d || new Date());
  if (period === 'total') return 'all';
  if (period === 'monthly') return day.slice(0, 7);
  return day;
}

async function usageLimitFor(env, roleKey, limitKey) {
  const row = await first(env, 'SELECT * FROM usage_limits WHERE limit_key = ? AND role_key = ?', [limitKey, roleKey]);
  if (!row) return null;
  return row;
}

async function usageUsed(env, userId, limitKey, periodKey) {
  const row = await first(env, 'SELECT COALESCE(SUM(amount),0) AS used FROM usage_logs WHERE user_id = ? AND limit_key = ? AND period_key = ?', [userId, limitKey, periodKey]);
  return row ? Number(row.used) || 0 : 0;
}

async function usageStatusFor(env, userId, roleKey, limitKey) {
  const lim = await usageLimitFor(env, roleKey, limitKey);
  const active = !!(lim && Number(lim.is_active) === 1 && Number(lim.limit_value) > 0);
  const pk = lim ? periodKeyFor(lim.period) : periodKeyFor('daily');
  const used = await usageUsed(env, userId, limitKey, pk);
  const limit = lim ? Number(lim.limit_value) || 0 : 0;
  return {
    limit_key: limitKey,
    period: lim ? lim.period : 'daily',
    period_key: pk,
    limit,
    used,
    remaining: active ? Math.max(0, limit - used) : 0,
    active
  };
}

function usageLimitMessage(st) {
  return 'وصلت إلى حد الاستخدام المسموح لهذه الفئة: ' + arCount(st.limit, 'طلب') + ' لكل ' +
    (st.period === 'daily' ? 'يوم' : st.period === 'monthly' ? 'شهر' : 'حساب') +
    '. استُخدم ' + st.used + '. لم يُحذف أي شيء من بياناتك، ويُعاد ضبط الحد تلقائيًا.';
}

async function recordUsage(env, auth, limitKey, amount, meta) {
  const lim = await usageLimitFor(env, auth.user.role_key, limitKey);
  const pk = periodKeyFor(lim ? lim.period : 'daily');
  await run(env, 'INSERT INTO usage_logs (id, user_id, limit_key, amount, period_key, meta, created_at) VALUES (?,?,?,?,?,?,?)', [
    newId('use'), auth.user.id, limitKey, amount || 1, pk, meta ? JSON.stringify(meta) : null, nowIso()
  ]);
}

async function enforceLimit(env, auth, limitKey, amount) {
  const st = await usageStatusFor(env, auth.user.id, auth.user.role_key, limitKey);
  if (st.active && st.used + (amount || 1) > st.limit) {
    const err = new Error(usageLimitMessage(st));
    err.status = 429;
    err.usage = st;
    throw err;
  }
  return st;
}

async function rateLimitCheck(env, key, max, windowSeconds) {
  const now = new Date();
  const bucket = Math.floor(now.getTime() / (windowSeconds * 1000));
  const rateKey = key + ':' + bucket;
  const row = await first(env, 'SELECT * FROM rate_events WHERE rate_key = ?', [rateKey]);
  if (!row) {
    await run(env, 'INSERT INTO rate_events (rate_key, window_start, hit_count, updated_at) VALUES (?,?,?,?)', [rateKey, nowIso(), 1, nowIso()]);
    return { ok: true, count: 1, max };
  }
  const count = Number(row.hit_count) || 0;
  if (count >= max) return { ok: false, count, max };
  await run(env, 'UPDATE rate_events SET hit_count = hit_count + 1, updated_at = ? WHERE rate_key = ?', [nowIso(), rateKey]);
  return { ok: true, count: count + 1, max };
}

function withSecurityHeaders(response) {
  try {
    const h = response.headers;
    h.set('x-content-type-options', 'nosniff');
    h.set('x-frame-options', 'SAMEORIGIN');
    h.set('referrer-policy', 'strict-origin-when-cross-origin');
    h.set('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=()');
    h.set('cross-origin-opener-policy', 'same-origin');
    if (!h.get('content-security-policy')) {
      h.set('content-security-policy', "default-src 'self'; img-src 'self' data: blob: https:; media-src 'self' blob: https:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; connect-src 'self'; frame-ancestors 'self'; base-uri 'self'; form-action 'self'");
    }
    return response;
  } catch (e) { return response; }
}

const AI_TASKS = {
  ask: { t: 'سؤال حر للمساعد', roles: ['admin', 'teacher', 'student'], draft: false },
  weak_points: { t: 'شرح نقاط الضعف', roles: ['admin', 'teacher', 'student'], draft: false },
  practice: { t: 'اقتراح تدريبات', roles: ['admin', 'teacher', 'student'], draft: false },
  explain_answer: { t: 'شرح خطوات الحل', roles: ['admin', 'teacher', 'student'], draft: false },
  analyze_results: { t: 'تحليل نتائج الطلاب', roles: ['admin', 'teacher', 'student'], draft: true },
  suggest_questions: { t: 'اقتراح أسئلة', roles: ['admin', 'teacher'], draft: true },
  draft_exam: { t: 'مسودة امتحان', roles: ['admin', 'teacher'], draft: true },
  study_plan: { t: 'اقتراح خطة مذاكرة', roles: ['admin', 'teacher', 'student'], draft: true },
  lesson_ideas: { t: 'اقتراح محتوى تعليمي', roles: ['admin', 'teacher'], draft: true },
  classify_difficulty: { t: 'تصنيف الأسئلة حسب الصعوبة', roles: ['admin', 'teacher'], draft: true },
  summarize_report: { t: 'تلخيص تقرير', roles: ['admin', 'teacher'], draft: true }
};

function aiScopeStudent(auth) { return auth.user.role_key === 'student' ? auth.user.id : 'all'; }

async function aiWeakTopics(env, studentId) {
  const rows = await all(env, 'SELECT qb.subject_id, s.name_ar AS subject_name, qb.unit, qb.lesson, COUNT(*) AS total, SUM(CASE WHEN a.is_correct = 0 THEN 1 ELSE 0 END) AS wrong FROM exam_answers a JOIN exam_attempts at ON at.id = a.attempt_id JOIN question_bank qb ON qb.id = a.question_id LEFT JOIN subjects s ON s.id = qb.subject_id WHERE a.is_correct IS NOT NULL AND (? = ? OR at.student_user_id = ?) GROUP BY qb.subject_id, qb.unit, qb.lesson ORDER BY wrong DESC, total DESC LIMIT 12', [studentId, 'all', studentId]);
  return rows.map(function (r) {
    const total = Number(r.total) || 0;
    const wrong = Number(r.wrong) || 0;
    return { subject_id: r.subject_id, subject_name: r.subject_name || 'غير محدد', unit: r.unit || '', lesson: r.lesson || '', total: total, wrong: wrong, accuracy: total ? Math.round(((total - wrong) / total) * 100) : 0 };
  });
}

async function aiPracticeQuestions(env, studentId, count) {
  const topics = await aiWeakTopics(env, studentId);
  const lessons = topics.filter(function (t) { return t.wrong > 0 && t.lesson; }).slice(0, 5).map(function (t) { return t.lesson; });
  if (!lessons.length) return [];
  const ph = lessons.map(function () { return '?'; }).join(',');
  const lim = Math.max(1, Math.min(20, Number(count) || 5));
  const sql = 'SELECT id, question_text, difficulty, points, lesson FROM question_bank WHERE status = \'active\' AND lesson IN (' + ph + ') ORDER BY CASE difficulty WHEN \'hard\' THEN 0 WHEN \'medium\' THEN 1 ELSE 2 END LIMIT ' + lim;
  return await all(env, sql, lessons);
}

function aiLines(title, lines) {
  return lines.filter(function (x) { return !!x; }).join('\n');
}

async function aiRunTask(env, auth, task, input) {
  input = input || {};
  const studentId = aiScopeStudent(auth);
  if (task === 'weak_points') {
    const topics = await aiWeakTopics(env, studentId);
    if (!topics.length) return { title: 'نقاط الضعف', body: 'لا توجد إجابات مصححة بعد، لذلك لا يمكن تحديد نقاط ضعف فعلية. بعد أول امتحان مصحح سيظهر هنا تحليل مبني على نتائجك.' };
    const lines = topics.filter(function (t) { return t.wrong > 0; }).slice(0, 6).map(function (t, i) {
      return (i + 1) + '. ' + t.subject_name + (t.unit ? ' — ' + t.unit : '') + (t.lesson ? ' — ' + t.lesson : '') + ': ' + arCount(t.wrong, 'خطأ') + ' من ' + arCount(t.total, 'سؤال') + '، ونسبة إجابتك الصحيحة ' + t.accuracy + '%.';
    });
    return { title: 'نقاط الضعف من نتائجك', body: aiLines('', ['هذه أقوى نقاط الضعف مبنية على إجاباتك المصححة فقط:', ''].concat(lines)) };
  }
  if (task === 'practice') {
    const qs = await aiPracticeQuestions(env, studentId, input.count);
    if (!qs.length) return { title: 'تدريبات مقترحة', body: 'لا توجد أسئلة متاحة الآن في المواضيع التي أخطأت فيها. اطلب من المدرس إضافة أسئلة لهذه الدروس.' };
    const lines = qs.map(function (q, i) { return (i + 1) + '. ' + (q.question_text || 'سؤال') + ' (' + (q.lesson || 'بدون درس') + '، ' + (q.difficulty === 'hard' ? 'صعب' : q.difficulty === 'easy' ? 'سهل' : 'متوسط') + ')'; });
    return { title: 'تدريبات مقترحة', body: aiLines('', ['اخترت هذه الأسئلة من الدروس التي أخطأت فيها:', ''].concat(lines)), payload: { question_ids: qs.map(function (q) { return q.id; }) } };
  }
  if (task === 'explain_answer') {
    if (!input.question_id) throw Object.assign(new Error('حدد السؤال المطلوب شرحه'), { status: 400 });
    const q = await first(env, 'SELECT * FROM question_bank WHERE id = ?', [input.question_id]);
    if (!q) throw Object.assign(new Error('السؤال غير موجود'), { status: 404 });
    const opts = await all(env, 'SELECT * FROM question_options WHERE question_id = ? ORDER BY sort_order', [q.id]);
    const correct = opts.filter(function (o) { return Number(o.is_correct) === 1; }).map(function (o) { return o.option_text || 'خيار بصورة'; });
    const lines = ['السؤال: ' + (q.question_text || 'سؤال'), ''];
    if (opts.length) {
      lines.push('الخيارات:');
      opts.forEach(function (o, i) { lines.push('  ' + (i + 1) + ') ' + (o.option_text || 'خيار بصورة') + (Number(o.is_correct) === 1 ? '  ← الصحيح' : '')); });
      lines.push('');
    }
    if (correct.length || q.correct_answer) lines.push('الإجابة الصحيحة: ' + (correct.join(' / ') || q.correct_answer));
    lines.push('');
    lines.push(q.explanation ? 'الشرح المحفوظ: ' + q.explanation : 'لا يوجد شرح محفوظ لهذا السؤال. أضف حقل الشرح في بنك الأسئلة ليظهر للطالب مباشرة.');
    if (q.lesson) {
      const lesson = await first(env, 'SELECT l.id, l.title, c.title AS course_title FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.title LIKE ? LIMIT 1', ['%' + q.lesson + '%']);
      if (lesson) lines.push('', 'راجع الدرس: ' + lesson.title + ' في كورس ' + lesson.course_title + '.');
    }
    return { title: 'شرح السؤال', body: aiLines('', lines) };
  }
  if (task === 'analyze_results') {
    const scope = await first(env, 'SELECT COUNT(*) AS attempts, COALESCE(AVG(percentage),0) AS avg_pct, COALESCE(MAX(percentage),0) AS best FROM exam_results r WHERE (? = ? OR r.student_user_id = ?)', [studentId, 'all', studentId]);
    const attempts = Number(scope ? scope.attempts : 0) || 0;
    if (!attempts) return { title: 'تحليل النتائج', body: 'لا توجد نتائج محفوظة بعد. التحليل يعتمد على النتائج الفعلية فقط.' };
    const subjects = await all(env, 'SELECT s.name_ar AS name, COUNT(*) AS n, ROUND(AVG(r.percentage),1) AS avg_pct FROM exam_results r JOIN exams e ON e.id = r.exam_id LEFT JOIN subjects s ON s.id = e.subject_id WHERE (? = ? OR r.student_user_id = ?) GROUP BY s.id ORDER BY avg_pct ASC', [studentId, 'all', studentId]);
    const hard = await first(env, 'SELECT qb.question_text, COUNT(*) AS wrong FROM exam_answers a JOIN exam_attempts at ON at.id = a.attempt_id JOIN question_bank qb ON qb.id = a.question_id WHERE a.is_correct = 0 AND (? = ? OR at.student_user_id = ?) GROUP BY qb.id ORDER BY wrong DESC LIMIT 1', [studentId, 'all', studentId]);
    const lines = ['عدد المحاولات المصححة: ' + arCount(attempts, 'محاولة'), 'متوسط النتيجة: ' + Math.round(Number(scope.avg_pct) || 0) + '%', 'أفضل نتيجة: ' + Math.round(Number(scope.best) || 0) + '%', ''];
    if (subjects.length) {
      lines.push('المتوسط لكل مادة:');
      subjects.slice(0, 6).forEach(function (s) { lines.push('  - ' + (s.name || 'بدون مادة') + ': ' + (s.avg_pct || 0) + '% من ' + arCount(Number(s.n) || 0, 'محاولة')); });
      lines.push('');
      const weakest = subjects[0];
      if (weakest) lines.push('أضعف مادة: ' + (weakest.name || 'بدون مادة') + ' بمتوسط ' + (weakest.avg_pct || 0) + '%. ابدأ المراجعة منها.');
    }
    if (hard && hard.question_text) lines.push('', 'أكثر سؤال تكرر فيه الخطأ: ' + hard.question_text + ' (' + arCount(Number(hard.wrong) || 0, 'خطأ') + ').');
    return { title: 'تحليل النتائج', body: aiLines('', lines), payload: { attempts: attempts, avg: Math.round(Number(scope.avg_pct) || 0) } };
  }
  if (task === 'suggest_questions') {
    const subjectId = str(input.subject_id, 40);
    const lessons = await all(env, 'SELECT l.id, l.title, l.description, c.subject_id, c.grade_id, c.title AS course_title FROM lessons l JOIN courses c ON c.id = l.course_id WHERE c.status = \'published\' AND (? = \'\' OR c.subject_id = ?) ORDER BY l.sort_order LIMIT 6', [subjectId, subjectId]);
    if (!lessons.length) return { title: 'اقتراح أسئلة', body: 'لا توجد دروس منشورة لبناء أسئلة منها. أضف درسًا منشورًا أولاً.' };
    const questions = [];
    lessons.forEach(function (l) {
      const summary = (l.description || '').replace(/\s+/g, ' ').trim();
      const answer = summary ? summary.split(/[.،\n]/)[0].slice(0, 120) : l.title;
      questions.push({ question_text: 'أكمل: الفكرة الأساسية في درس «' + l.title + '» هي ...', question_type: 'fill_blank', correct_answer: answer, explanation: 'الإجابة مأخوذة من وصف الدرس. راجعها قبل الاعتماد.', points: 1, difficulty: 'easy', subject_id: l.subject_id, grade_id: l.grade_id, unit: '', lesson: l.title });
      questions.push({ question_text: 'درس «' + l.title + '» يقع داخل كورس «' + l.course_title + '».', question_type: 'true_false', correct_answer: 'صح', explanation: 'نعم، الدرس تابع لهذا الكورس.', points: 1, difficulty: 'easy', subject_id: l.subject_id, grade_id: l.grade_id, unit: '', lesson: l.title });
    });
    const lines = ['اقترحت ' + arCount(questions.length, 'سؤال') + ' من ' + arCount(lessons.length, 'درس') + ' منشور. هذه مسودة تحتاج مراجعتك وتعديل صياغتها قبل النشر:'];
    questions.slice(0, 8).forEach(function (q, i) { lines.push((i + 1) + '. ' + q.question_text); });
    return { title: 'اقتراح أسئلة', body: aiLines('', lines), payload: { questions: questions }, draftKind: 'questions' };
  }
  if (task === 'draft_exam') {
    const subjectId = str(input.subject_id, 40);
    const gradeId = str(input.grade_id, 40);
    const total = Math.max(4, Math.min(30, Number(input.count) || 10));
    const pool = await all(env, 'SELECT id, difficulty, points, question_text FROM question_bank WHERE status = \'active\' AND (? = \'\' OR subject_id = ?) AND (? = \'\' OR grade_id = ?) LIMIT 80', [subjectId, subjectId, gradeId, gradeId]);
    if (pool.length < 2) return { title: 'مسودة امتحان', body: 'لا توجد أسئلة كافية في بنك الأسئلة لهذه المادة. أضف أسئلة أولاً.' };
    const want = { easy: Math.max(1, Math.round(total * 0.3)), medium: Math.max(1, Math.round(total * 0.5)), hard: Math.max(1, Math.round(total * 0.2)) };
    const picked = [];
    ['easy', 'medium', 'hard'].forEach(function (d) {
      pool.filter(function (q) { return q.difficulty === d; }).slice(0, want[d]).forEach(function (q) { picked.push(q); });
    });
    pool.forEach(function (q) { if (picked.length < total && !picked.some(function (p) { return p.id === q.id; })) picked.push(q); });
    const points = picked.reduce(function (s, q) { return s + (Number(q.points) || 1); }, 0);
    const subject = subjectId ? await first(env, 'SELECT name_ar FROM subjects WHERE id = ?', [subjectId]) : null;
    const title = 'امتحان مقترح' + (subject ? ' — ' + subject.name_ar : '');
    const lines = ['مسودة امتحان: ' + title, 'عدد الأسئلة: ' + arCount(picked.length, 'سؤال'), 'المجموع: ' + arCount(Math.round(points), 'نقطة'), 'المدة المقترحة: ' + arCount(Math.max(10, picked.length * 2), 'دقيقة'), '', 'التوزيع: سهل ' + picked.filter(function (q) { return q.difficulty === 'easy'; }).length + '، متوسط ' + picked.filter(function (q) { return q.difficulty === 'medium'; }).length + '، صعب ' + picked.filter(function (q) { return q.difficulty === 'hard'; }).length + '.', '', 'الأسئلة المختارة:'];
    picked.forEach(function (q, i) { lines.push('  ' + (i + 1) + '. ' + (q.question_text || 'سؤال')); });
    lines.push('', 'عند الاعتماد يُنشأ الامتحان بحالة مسودة، وتكمل أنت إعداداته ثم تنشره.');
    return { title: title, body: aiLines('', lines), payload: { title: title, subject_id: subjectId || null, grade_id: gradeId || null, duration_minutes: Math.max(10, picked.length * 2), questions: picked.map(function (q) { return { id: q.id, points: Number(q.points) || 1 }; }) }, draftKind: 'exam' };
  }
  if (task === 'study_plan') {
    const topics = await aiWeakTopics(env, studentId);
    const weak = topics.filter(function (t) { return t.wrong > 0; }).slice(0, 7);
    const days = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
    const lines = ['خطة مذاكرة مقترحة لسبعة أيام، مبنية على المواضيع التي أخطأت فيها:'];
    days.forEach(function (d, i) {
      const t = weak[i % (weak.length || 1)];
      lines.push('- ' + d + ': ' + (weak.length ? 'مراجعة ' + (t.lesson || t.unit || t.subject_name) + ' ثم حل ' + arCount(3, 'سؤال') + ' عليه' : 'مراجعة عامة وحل تدريبات'));
    });
    if (!weak.length) lines.push('', 'لا توجد أخطاء مسجلة بعد، لذلك الخطة عامة.');
    return { title: 'خطة مذاكرة مقترحة', body: aiLines('', lines), payload: { topics: weak }, draftKind: 'note' };
  }
  if (task === 'lesson_ideas') {
    const gaps = await all(env, 'SELECT qb.subject_id, s.name_ar AS subject_name, qb.unit, qb.lesson, COUNT(*) AS n FROM question_bank qb LEFT JOIN subjects s ON s.id = qb.subject_id WHERE qb.lesson IS NOT NULL AND qb.lesson <> \'\' AND NOT EXISTS (SELECT 1 FROM lessons l WHERE l.title LIKE \'%\' || qb.lesson || \'%\') GROUP BY qb.unit, qb.lesson ORDER BY n DESC LIMIT 10');
    if (!gaps.length) return { title: 'اقتراح محتوى', body: 'كل مواضيع بنك الأسئلة لها دروس مقابلة. لا يوجد نقص واضح في المحتوى الآن.' };
    const lines = ['مواضيع موجودة في بنك الأسئلة وليس لها درس منشور بعد:'];
    gaps.forEach(function (g, i) { lines.push((i + 1) + '. ' + (g.lesson || 'موضوع') + (g.unit ? ' — ' + g.unit : '') + ' (' + (g.subject_name || 'بدون مادة') + '، ' + arCount(Number(g.n) || 0, 'سؤال') + ')'); });
    return { title: 'اقتراح محتوى تعليمي', body: aiLines('', lines), payload: { gaps: gaps }, draftKind: 'note' };
  }
  if (task === 'classify_difficulty') {
    const rows = await all(env, 'SELECT qb.id, qb.question_text, qb.difficulty, COUNT(*) AS total, SUM(CASE WHEN a.is_correct = 1 THEN 1 ELSE 0 END) AS correct FROM exam_answers a JOIN question_bank qb ON qb.id = a.question_id WHERE a.is_correct IS NOT NULL GROUP BY qb.id HAVING COUNT(*) >= 3 LIMIT 200');
    const changes = [];
    rows.forEach(function (r) {
      const total = Number(r.total) || 0;
      const acc = total ? Math.round(((Number(r.correct) || 0) / total) * 100) : 0;
      let to = r.difficulty;
      if (acc < 40) to = 'hard';
      else if (acc > 85) to = 'easy';
      if (to !== r.difficulty) changes.push({ id: r.id, question_text: r.question_text, from: r.difficulty, to: to, accuracy: acc, total: total });
    });
    if (!changes.length) return { title: 'تصنيف الصعوبة', body: 'لا توجد أسئلة تحتاج تعديل صعوبتها حسب الإجابات الفعلية. كل الأسئلة التي لها 3 إجابات أو أكثر متوافقة مع تصنيفها الحالي.' };
    const lines = ['أسئلة تقترح إعادة تصنيفها حسب نسبة الإجابات الصحيحة الفعلية:'];
    changes.slice(0, 12).forEach(function (c, i) { lines.push((i + 1) + '. ' + (c.question_text || 'سؤال') + ': ' + (c.from === 'hard' ? 'صعب' : c.from === 'easy' ? 'سهل' : 'متوسط') + ' ← ' + (c.to === 'hard' ? 'صعب' : c.to === 'easy' ? 'سهل' : 'متوسط') + ' (نسبة الصحة ' + c.accuracy + '%)'); });
    return { title: 'تصنيف الصعوبة', body: aiLines('', lines), payload: { changes: changes }, draftKind: 'difficulty' };
  }
  if (task === 'summarize_report') {
    const s = await first(env, 'SELECT (SELECT COUNT(*) FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = \'student\') AS students, (SELECT COUNT(*) FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = \'teacher\') AS teachers, (SELECT COUNT(*) FROM courses) AS courses, (SELECT COUNT(*) FROM course_enrollments WHERE status = \'active\') AS active_enrollments, (SELECT COUNT(*) FROM exams) AS exams, (SELECT COUNT(*) FROM exam_attempts) AS attempts, (SELECT COALESCE(SUM(amount_cents),0) FROM payments WHERE status = \'approved\') AS paid');
    const lines = ['ملخص الأكاديمية الآن:', '- الطلاب: ' + arCount(Number(s.students) || 0, 'طالب'), '- المدرسون: ' + arCount(Number(s.teachers) || 0, 'مدرس'), '- الكورسات: ' + arCount(Number(s.courses) || 0, 'كورس'), '- الاشتراكات النشطة: ' + arCount(Number(s.active_enrollments) || 0, 'اشتراك'), '- الامتحانات: ' + arCount(Number(s.exams) || 0, 'اختبار'), '- المحاولات: ' + arCount(Number(s.attempts) || 0, 'محاولة'), '- إجمالي المدفوعات المعتمدة: ' + money(Number(s.paid) || 0)];
    return { title: 'ملخص التقرير', body: aiLines('', lines), payload: { summary: s }, draftKind: 'note' };
  }
  throw Object.assign(new Error('مهمة غير معروفة'), { status: 400 });
}

async function aiConversation(env, auth, conversationId, task, title) {
  const id = str(conversationId, 60);
  if (id) {
    const existing = await first(env, 'SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?', [id, auth.user.id]);
    if (existing) return existing;
  }
  const cid = newId('aiconv');
  await run(env, 'INSERT INTO ai_conversations (id, user_id, role_key, title, task_key, created_at, updated_at) VALUES (?,?,?,?,?,?,?)', [cid, auth.user.id, auth.user.role_key, title || 'محادثة', task, nowIso(), nowIso()]);
  return await first(env, 'SELECT * FROM ai_conversations WHERE id = ?', [cid]);
}

async function aiCreateDraft(env, auth, kind, title, body, payload) {
  const id = newId('aidraft');
  await run(env, 'INSERT INTO ai_drafts (id, kind, title, body, payload, author_user_id, scope, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?)', [
    id, kind, str(title, 200) || 'مسودة', body || '', JSON.stringify(payload || {}), auth.user.id, auth.user.role_key === 'admin' ? 'platform' : 'teacher', 'draft', nowIso(), nowIso()
  ]);
  return id;
}

async function aiAsk(env, request, auth, body) {
  const task = str(body.task, 40);
  const meta = AI_TASKS[task];
  if (!meta) throw Object.assign(new Error('المهمة غير معروفة'), { status: 400 });
  if (meta.roles.indexOf(auth.user.role_key) < 0) throw Object.assign(new Error('هذه المهمة غير متاحة لفئتك'), { status: 403 });
  const rl = await rateLimitCheck(env, 'ai:' + auth.user.id, 20, 60);
  if (!rl.ok) throw Object.assign(new Error('طلبات كثيرة في وقت قصير. انتظر دقيقة ثم أعد المحاولة.'), { status: 429 });
  const usage = await enforceLimit(env, auth, 'assistant.requests', 1);
  const info = await aiEngineInfo(env);
  let result;
  let searchInfo = null;
  if (task === 'ask') {
    const question = str(body.prompt || (body.input && body.input.question), 2000);
    if (!question) throw Object.assign(new Error('اكتب سؤالك أولًا'), { status: 400 });
    const settings = await getSettings(env);
    const sys = settings.ai_model_system_prompt || 'أنت مساعد تعليمي داخل أكاديمية جلورا. أجب بالعربية بوضوح وإيجاز.';
    const search = await searchForQuestion(env, auth, question, null);
    searchInfo = search;
    let userContent = question;
    if (search.sources.length) {
      userContent += '\n\nمصادر من الويب (استخدمها إن كانت مفيدة، واذكر رقم المصدر بين قوسين):\n' +
        search.sources.map((x, i) => '[' + (i + 1) + '] ' + x.title + ' — ' + x.url + (x.snippet ? '\n' + x.snippet : '')).join('\n');
    }
    const modelOut = await aiModelAnswer(env, [{ role: 'system', content: sys }, { role: 'user', content: userContent }]);
    let searchSuffix = '';
    if (search.sources.length) {
      searchSuffix = '\n\nالمصادر:\n' + search.sources.map((x, i) => '[' + (i + 1) + '] ' + x.title + ' — ' + x.url).join('\n');
    } else if (search.note) {
      searchSuffix = '\n\n(رد من غير بحث: ' + search.note + ')';
    }
    if (modelOut.ok) {
      result = { title: 'رد المساعد', body: modelOut.text + searchSuffix + '\n\n(المزود: ' + modelOut.provider + ')', sources: search.sources };
    } else {
      const fallback = await aiRunTask(env, auth, 'weak_points', {});
      result = { title: 'رد المحرك الداخلي', body: 'لا يوجد مزود ذكاء اصطناعي جاهز الآن، لذلك أجبت من محرك القواعد الداخلي:\n\n' + fallback.body + searchSuffix, sources: search.sources };
    }
  } else {
    result = await aiRunTask(env, auth, task, body.input || {});
  }
  let draftId = null;
  if (meta.draft && info.draft_required) {
    draftId = await aiCreateDraft(env, auth, result.draftKind || 'note', result.title, result.body, result.payload || {});
  }
  let text = result.body;
  if (draftId) text += '\n\nحُفظت النتيجة كمسودة تحتاج اعتماد المدير أو المدرس صاحب الصلاحية قبل النشر.';
  const conv = await aiConversation(env, auth, body.conversation_id, task, result.title);
  const promptText = str(body.prompt, 500) || (meta.t + (body.input && body.input.question_id ? ' — سؤال محدد' : ''));
  await run(env, 'INSERT INTO ai_messages (id, conversation_id, user_id, role, content, task_key, created_at) VALUES (?,?,?,?,?,?,?)', [newId('aimsg'), conv.id, auth.user.id, 'user', promptText, task, nowIso()]);
  await run(env, 'INSERT INTO ai_messages (id, conversation_id, user_id, role, content, task_key, draft_id, created_at) VALUES (?,?,?,?,?,?,?,?)', [newId('aimsg'), conv.id, auth.user.id, 'assistant', text, task, draftId, nowIso()]);
  await run(env, 'UPDATE ai_conversations SET updated_at = ? WHERE id = ?', [nowIso(), conv.id]);
  await recordUsage(env, auth, 'assistant.requests', 1, { task: task, draft_id: draftId });
  const after = await usageStatusFor(env, auth.user.id, auth.user.role_key, 'assistant.requests');
  await logActivity(env, request, auth.user, 'assistant.ask', 'ai_drafts', draftId, { task: task, engine: info.mode });
  return { ok: true, task: task, title: result.title, body: text, sources: result.sources || [], search: searchInfo && searchInfo.status ? { enabled: searchInfo.status.enabled, configured: searchInfo.status.configured, used: searchInfo.used, note: searchInfo.note } : null, draft_id: draftId, conversation_id: conv.id, engine: info.mode, usage: after };
}

async function aiConversations(env, auth) {
  const rows = await all(env, 'SELECT * FROM ai_conversations WHERE user_id = ? ORDER BY updated_at DESC LIMIT 30', [auth.user.id]);
  return { ok: true, conversations: rows };
}

async function aiConversationDetail(env, auth, id) {
  const conv = await first(env, 'SELECT * FROM ai_conversations WHERE id = ? AND user_id = ?', [id, auth.user.id]);
  if (!conv) throw Object.assign(new Error('المحادثة غير موجودة'), { status: 404 });
  const info = await aiEngineInfo(env);
  const messages = await all(env, 'SELECT * FROM ai_messages WHERE conversation_id = ? ORDER BY created_at LIMIT ?', [id, info.max_messages]);
  return { ok: true, conversation: conv, messages: messages };
}

async function aiTaskCatalog(env, auth) {
  const info = await aiEngineInfo(env);
  const tasks = Object.keys(AI_TASKS).filter(function (k) { return AI_TASKS[k].roles.indexOf(auth.user.role_key) >= 0; }).map(function (k) {
    return { key: k, title: AI_TASKS[k].t, needs_draft: AI_TASKS[k].draft };
  });
  const usage = await usageStatusFor(env, auth.user.id, auth.user.role_key, 'assistant.requests');
  return { ok: true, engine: info, tasks: tasks, usage: usage };
}

async function aiDraftList(env, auth, url) {
  const status = url.searchParams.get('status') || '';
  const kind = url.searchParams.get('kind') || '';
  const params = [];
  let sql = 'SELECT d.*, u.full_name AS author_name FROM ai_drafts d LEFT JOIN users u ON u.id = d.author_user_id WHERE 1=1';
  if (status) { sql += ' AND d.status = ?'; params.push(status); }
  if (kind) { sql += ' AND d.kind = ?'; params.push(kind); }
  if (auth.user.role_key !== 'admin') { sql += ' AND d.author_user_id = ?'; params.push(auth.user.id); }
  sql += ' ORDER BY d.created_at DESC LIMIT 100';
  const rows = await all(env, sql, params);
  const counts = await first(env, 'SELECT COUNT(*) AS total, SUM(CASE WHEN status = \'draft\' THEN 1 ELSE 0 END) AS pending FROM ai_drafts' + (auth.user.role_key === 'admin' ? '' : ' WHERE author_user_id = \'' + auth.user.id.replace(/'/g, '') + '\''));
  return { ok: true, drafts: rows, count: rows.length, pending: Number(counts ? counts.pending : 0) || 0 };
}

async function aiDraftGet(env, auth, id) {
  const d = await first(env, 'SELECT d.*, u.full_name AS author_name FROM ai_drafts d LEFT JOIN users u ON u.id = d.author_user_id WHERE d.id = ?', [id]);
  if (!d) throw Object.assign(new Error('المسودة غير موجودة'), { status: 404 });
  if (auth.user.role_key !== 'admin' && d.author_user_id !== auth.user.id) throw Object.assign(new Error('لا تملك صلاحية الوصول لهذه المسودة'), { status: 403 });
  return { ok: true, draft: d };
}

async function aiDraftReview(env, request, auth, id, body) {
  const d = await first(env, 'SELECT * FROM ai_drafts WHERE id = ?', [id]);
  if (!d) throw Object.assign(new Error('المسودة غير موجودة'), { status: 404 });
  const isOwner = d.author_user_id === auth.user.id;
  const isAdmin = auth.user.role_key === 'admin';
  if (!isAdmin && !isOwner) throw Object.assign(new Error('لا تملك صلاحية اعتماد هذه المسودة'), { status: 403 });
  if (!isAdmin && !(auth.permissions && auth.permissions.has('assistant.manage'))) throw Object.assign(new Error('اعتماد المخرجات للمدير فقط'), { status: 403 });
  const decision = str(body.decision, 20);
  if (decision !== 'approve' && decision !== 'reject') throw Object.assign(new Error('القرار غير معروف'), { status: 400 });
  if (d.status !== 'draft') throw Object.assign(new Error('هذه المسودة تمت مراجعتها بالفعل'), { status: 409 });
  const payload = d.payload ? JSON.parse(d.payload) : {};
  let applied = null;
  if (decision === 'approve') applied = await aiApplyDraft(env, auth, d, payload);
  await run(env, 'UPDATE ai_drafts SET status = ?, reviewed_by = ?, reviewed_at = ?, review_note = ?, updated_at = ? WHERE id = ?', [
    decision === 'approve' ? 'approved' : 'rejected', auth.user.id, nowIso(), str(body.note, 300) || null, nowIso(), id
  ]);
  if (d.author_user_id && d.author_user_id !== auth.user.id) {
    await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
      newId('ntf'), d.author_user_id, decision === 'approve' ? 'تم اعتماد مسودة المساعد' : 'تم رفض مسودة المساعد', str(d.title, 200), 'assistant', '#/phase-assistant', 0, nowIso()
    ]);
  }
  await logActivity(env, request, auth.user, 'assistant.draft.' + decision, 'ai_drafts', id, { kind: d.kind });
  return { ok: true, status: decision === 'approve' ? 'approved' : 'rejected', applied: applied };
}

async function aiApplyDraft(env, auth, draft, payload) {
  if (draft.kind === 'questions' && payload.questions && payload.questions.length) {
    let n = 0;
    for (const q of payload.questions) {
      const qid = newId('q');
      await run(env, 'INSERT INTO question_bank (id, subject_id, grade_id, unit, lesson, question_type, difficulty, question_text, correct_answer, explanation, points, status, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
        qid, q.subject_id || null, q.grade_id || null, q.unit || null, q.lesson || null, q.question_type || 'short_text', q.difficulty || 'medium', q.question_text || '', q.correct_answer || '', q.explanation || '', Number(q.points) || 1, 'active', auth.user.id, nowIso(), nowIso()
      ]);
      if (q.question_type === 'true_false') {
        await run(env, 'INSERT INTO question_options (id, question_id, option_text, is_correct, sort_order) VALUES (?,?,?,?,?)', [newId('qo'), qid, 'صح', 1, 0]);
        await run(env, 'INSERT INTO question_options (id, question_id, option_text, is_correct, sort_order) VALUES (?,?,?,?,?)', [newId('qo'), qid, 'خطأ', 0, 1]);
      }
      n++;
    }
    return { created_questions: n };
  }
  if (draft.kind === 'exam' && payload.questions && payload.questions.length) {
    const examId = newId('exam');
    const totalPoints = payload.questions.reduce(function (s, q) { return s + (Number(q.points) || 1); }, 0);
    await run(env, 'INSERT INTO exams (id, title, exam_type, subject_id, grade_id, teacher_user_id, description, questions_count, total_points, duration_minutes, max_attempts, status, created_by, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)', [
      examId, str(payload.title, 200) || 'امتحان مقترح', 'lesson', payload.subject_id || null, payload.grade_id || null, auth.user.role_key === 'teacher' ? auth.user.id : null, 'أُنشئ من مسودة المساعد الذكي', payload.questions.length, totalPoints, Number(payload.duration_minutes) || 30, 1, 'draft', auth.user.id, nowIso(), nowIso()
    ]);
    let order = 0;
    for (const q of payload.questions) {
      await run(env, 'INSERT INTO exam_questions (id, exam_id, question_id, sort_order, points) VALUES (?,?,?,?,?)', [newId('eq'), examId, q.id, order++, Number(q.points) || 1]);
    }
    return { created_exam: examId, questions: payload.questions.length };
  }
  if (draft.kind === 'difficulty' && payload.changes && payload.changes.length) {
    let n = 0;
    for (const c of payload.changes) {
      await run(env, 'UPDATE question_bank SET difficulty = ?, updated_at = ? WHERE id = ?', [c.to, nowIso(), c.id]);
      n++;
    }
    return { updated_questions: n };
  }
  return { note: 'مسودة معلوماتية، اعتُمدت دون تغيير على البيانات.' };
}

async function aiReviewRules(env) {
  const rows = await all(env, 'SELECT * FROM review_rules ORDER BY rule_key');
  return { ok: true, rules: rows };
}

async function aiSaveReviewRule(env, request, auth, id, body) {
  const rule = await first(env, 'SELECT * FROM review_rules WHERE id = ?', [id]);
  if (!rule) throw Object.assign(new Error('القاعدة غير موجودة'), { status: 404 });
  const trigger = body.trigger_percent === undefined ? Number(rule.trigger_percent) : Number(body.trigger_percent);
  const minErrors = body.min_errors === undefined ? Number(rule.min_errors) : Number(body.min_errors);
  const interval = body.interval_days === undefined ? Number(rule.interval_days) : Number(body.interval_days);
  const active = body.is_active === undefined ? Number(rule.is_active) : (body.is_active ? 1 : 0);
  if (!(trigger >= 0 && trigger <= 100)) throw Object.assign(new Error('نسبة التفعيل يجب أن تكون بين 0 و100'), { status: 400 });
  if (!(minErrors >= 1 && minErrors <= 50)) throw Object.assign(new Error('عدد الأخطاء يجب أن يكون بين 1 و50'), { status: 400 });
  if (!(interval >= 1 && interval <= 90)) throw Object.assign(new Error('الفاصل بالأيام يجب أن يكون بين 1 و90'), { status: 400 });
  await run(env, 'UPDATE review_rules SET trigger_percent = ?, min_errors = ?, interval_days = ?, is_active = ?, updated_at = ? WHERE id = ?', [trigger, minErrors, interval, active, nowIso(), id]);
  await logActivity(env, request, auth.user, 'review_rule.update', 'review_rules', id, { trigger_percent: trigger, min_errors: minErrors, interval_days: interval, is_active: active });
  return { ok: true };
}

async function smartReviewRun(env, request, auth, body) {
  const rules = await all(env, 'SELECT * FROM review_rules WHERE is_active = 1 ORDER BY min_errors ASC');
  if (!rules.length) return { ok: true, message: 'كل قواعد المراجعة معطلة. فعّل قاعدة واحدة على الأقل.', created_recommendations: 0, created_reviews: 0 };
  const info = await aiEngineInfo(env);
  const since = new Date(Date.now() - info.review_window_days * 86400000).toISOString();
  const only = str(body.student_user_id, 60);
  const students = only
    ? await all(env, 'SELECT id, full_name FROM users WHERE id = ?', [only])
    : await all(env, 'SELECT u.id, u.full_name FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = \'student\' AND u.status = \'active\' ORDER BY u.created_at LIMIT 200');
  let recs = 0;
  let reviews = 0;
  let existing = 0;
  for (const s of students) {
    const topics = await all(env, 'SELECT qb.subject_id, qb.lesson, qb.unit, COUNT(*) AS total, SUM(CASE WHEN a.is_correct = 0 THEN 1 ELSE 0 END) AS wrong FROM exam_answers a JOIN exam_attempts at ON at.id = a.attempt_id JOIN question_bank qb ON qb.id = a.question_id WHERE at.student_user_id = ? AND a.is_correct IS NOT NULL AND a.answered_at >= ? GROUP BY qb.subject_id, qb.lesson, qb.unit', [s.id, since]);
    for (const t of topics) {
      const total = Number(t.total) || 0;
      const wrong = Number(t.wrong) || 0;
      if (!total || !wrong) continue;
      const acc = Math.round(((total - wrong) / total) * 100);
      let rule = null;
      for (const r of rules) {
        if (acc < Number(r.trigger_percent) && wrong >= Number(r.min_errors)) { rule = r; break; }
      }
      if (!rule) continue;
      const label = t.lesson || t.unit || 'موضوع';
      const lesson = await first(env, 'SELECT id FROM lessons WHERE title LIKE ? LIMIT 1', ['%' + label + '%']);
      const recReason = 'أخطأت في ' + label + ' — نسبة إجابتك الصحيحة ' + acc + '%';
      const existsRec = await first(env, 'SELECT id FROM learning_recommendations WHERE student_user_id = ? AND status = \'open\' AND reason LIKE ?', [s.id, '%' + label + '%']);
      if (!existsRec) {
        await run(env, 'INSERT INTO learning_recommendations (id, student_user_id, source, subject_id, lesson_id, exam_id, reason, status, created_at) VALUES (?,?,?,?,?,?,?,?,?)', [
          newId('rec'), s.id, 'review_engine', t.subject_id || null, lesson ? lesson.id : null, null, recReason, 'open', nowIso()
        ]);
        recs++;
      } else existing++;
      const existsRev = await first(env, 'SELECT id FROM review_schedules WHERE student_user_id = ? AND status = \'pending\' AND topic = ?', [s.id, label]);
      if (!existsRev) {
        const due = new Date(Date.now() + Number(rule.interval_days) * 86400000).toISOString();
        await run(env, 'INSERT INTO review_schedules (id, student_user_id, subject_id, topic, due_at, interval_days, status, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)', [
          newId('rev'), s.id, t.subject_id || null, label, due, Number(rule.interval_days), 'pending', nowIso(), nowIso()
        ]);
        await run(env, 'INSERT INTO notifications (id, user_id, title, body, notif_type, link, is_read, created_at) VALUES (?,?,?,?,?,?,?,?)', [
          newId('ntf'), s.id, 'موعد مراجعة جديد', 'حددنا لك مراجعة لموضوع «' + label + '» بعد ' + arCount(Number(rule.interval_days), 'يوم') + '.', 'review', '#/reviews', 0, nowIso()
        ]);
        reviews++;
      } else existing++;
    }
  }
  await logActivity(env, request, auth.user, 'review_engine.run', 'review_rules', null, { students: students.length, recs: recs, reviews: reviews });
  return { ok: true, students: students.length, created_recommendations: recs, created_reviews: reviews, skipped_existing: existing };
}

async function usageCenter(env, auth) {
  const limits = await all(env, 'SELECT * FROM usage_limits ORDER BY limit_key, role_key');
  const today = periodKeyFor('daily');
  const month = periodKeyFor('monthly');
  const aiToday = await all(env, 'SELECT ro.role_key AS role_key, COUNT(DISTINCT l.user_id) AS users, COALESCE(SUM(l.amount),0) AS requests FROM usage_logs l JOIN users u ON u.id = l.user_id JOIN roles ro ON ro.id = u.role_id WHERE l.limit_key = ? AND l.period_key = ? GROUP BY ro.role_key', ['assistant.requests', today]);
  const aiMonth = await all(env, 'SELECT ro.role_key AS role_key, COALESCE(SUM(l.amount),0) AS requests FROM usage_logs l JOIN users u ON u.id = l.user_id JOIN roles ro ON ro.id = u.role_id WHERE l.limit_key = ? AND l.period_key = ? GROUP BY ro.role_key', ['assistant.requests', month]);
  const mine = await usageStatusFor(env, auth.user.id, auth.user.role_key, 'assistant.requests');
  const counts = await first(env, 'SELECT (SELECT COUNT(*) FROM courses) AS courses, (SELECT COUNT(*) FROM lessons) AS lessons, (SELECT COUNT(*) FROM exams) AS exams, (SELECT COUNT(*) FROM question_bank) AS questions, (SELECT COUNT(*) FROM exam_attempts) AS attempts, (SELECT COUNT(*) FROM sessions) AS sessions, (SELECT COUNT(*) FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = \'student\') AS students');
  const top = await all(env, 'SELECT u.full_name, ro.role_key AS role_key, COALESCE(SUM(l.amount),0) AS requests FROM usage_logs l JOIN users u ON u.id = l.user_id JOIN roles ro ON ro.id = u.role_id WHERE l.limit_key = ? AND l.period_key = ? GROUP BY u.id ORDER BY requests DESC LIMIT 8', ['assistant.requests', today]);
  return { ok: true, limits: limits, today: today, ai_today: aiToday, ai_month: aiMonth, mine: mine, totals: counts, top_today: top };
}

async function adminAssistantUsage(env, url) {
  const days = Math.max(1, Math.min(90, Number(url.searchParams.get('days')) || 14));
  const since = cairoDateKey(new Date(Date.now() - days * 86400000));
  const rows = await all(env, 'SELECT l.period_key AS day, u.id AS user_id, u.full_name, ro.role_key AS role_key, COALESCE(SUM(l.amount),0) AS requests FROM usage_logs l JOIN users u ON u.id = l.user_id JOIN roles ro ON ro.id = u.role_id WHERE l.limit_key = ? AND l.period_key >= ? GROUP BY l.period_key, u.id ORDER BY day DESC, requests DESC LIMIT 500', ['assistant.requests', since]);
  const total = await first(env, 'SELECT COALESCE(SUM(amount),0) AS total FROM usage_logs WHERE limit_key = ?', ['assistant.requests']);
  const drafts = await first(env, 'SELECT SUM(CASE WHEN status = \'draft\' THEN 1 ELSE 0 END) AS pending, SUM(CASE WHEN status = \'approved\' THEN 1 ELSE 0 END) AS approved, SUM(CASE WHEN status = \'rejected\' THEN 1 ELSE 0 END) AS rejected, COUNT(*) AS total FROM ai_drafts');
  return { ok: true, days: days, rows: rows, total: Number(total.total) || 0, drafts: drafts };
}
const PHASE5_ROUTES = [
  ['GET', '/api/assistant/tasks', 'assistant.use', (c) => aiTaskCatalog(c.env, c.auth).then(jsonResponse)],
  ['POST', '/api/assistant/ask', 'assistant.use', (c) => aiAsk(c.env, c.request, c.auth, c.body).then(jsonResponse)],
  ['GET', '/api/assistant/conversations', 'assistant.use', (c) => aiConversations(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/assistant/conversations/:id', 'assistant.use', (c) => aiConversationDetail(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['GET', '/api/assistant/drafts', 'assistant.use', (c) => aiDraftList(c.env, c.auth, c.url).then(jsonResponse)],
  ['GET', '/api/assistant/drafts/:id', 'assistant.use', (c) => aiDraftGet(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/assistant/drafts/:id/review', 'assistant.use', (c) => aiDraftReview(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/admin/assistant/usage', 'assistant.manage', (c) => adminAssistantUsage(c.env, c.url).then(jsonResponse)],
  ['GET', '/api/admin/usage/center', 'usage.manage', (c) => usageCenter(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/admin/review-rules', 'reviews.manage', (c) => aiReviewRules(c.env).then(jsonResponse)],
  ['PATCH', '/api/admin/review-rules/:id', 'reviews.manage', (c) => aiSaveReviewRule(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['POST', '/api/admin/reviews/run', 'reviews.manage', (c) => smartReviewRun(c.env, c.request, c.auth, c.body).then(jsonResponse)],
  ['GET', '/api/teacher/assistant/usage', 'teacher', (c) => usageCenter(c.env, c.auth).then(jsonResponse)],
  ['GET', '/api/teacher/review-rules', 'teacher', (c) => aiReviewRules(c.env).then(jsonResponse)],
  ['POST', '/api/teacher/reviews/run', 'teacher', (c) => smartReviewRun(c.env, c.request, c.auth, c.body).then(jsonResponse)],
  ['GET', '/api/student/assistant/usage', 'student', (c) => usageCenter(c.env, c.auth).then(jsonResponse)]
];
const ADMIN_JS_PART6 = `
(function(){
var H=window.__ACAD_ADMIN__; var api=H.api, esc=H.esc, toast=H.toast, modal=H.modal, closeModal=H.closeModal, formHtml=H.formHtml, readForm=H.readForm, confirmAction=H.confirmAction, statusPill=H.statusPill, fmtDate=H.fmtDate, money=H.money, has=H.has, arCount=H.arCount, VIEWS=H.VIEWS;
var NL=String.fromCharCode(10);
var TASKTITLE={};
function usageBar(u){
  if(!u) return '';
  if(!u.active) return '<div class="hint">لا يوجد حد مفعّل لطلبات المساعد على فئتك.</div>';
  var pct=u.limit?Math.min(100,Math.round(u.used/u.limit*100)):0;
  return '<div class="meter"><div class="meter-bar" style="width:'+pct+'%"></div></div>'+
    '<p class="hint">استُخدم '+arCount(u.used,'طلب')+' من '+arCount(u.limit,'طلب')+' هذا اليوم، والمتبقي '+arCount(u.remaining,'طلب')+'.</p>';
}
function draftKindLabel(k){
  var m={questions:'أسئلة',exam:'امتحان',difficulty:'تصنيف صعوبة',note:'ملخص'};
  return m[k]||k;
}
function draftStatus(s){
  var m={draft:'بانتظار الاعتماد',approved:'معتمدة',rejected:'مرفوضة'};
  return '<span class="pill '+(s==='approved'?'ok':s==='rejected'?'err':'warn')+'">'+esc(m[s]||s)+'</span>';
}
VIEWS.assistant=async function(view){
  var cat=await api('/api/assistant/tasks');
  if(!cat.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(cat.data.error||'تعذر تحميل المساعد')+'</div></div>'; return; }
  var tasks=cat.data.tasks||[]; var engine=cat.data.engine||{};
  tasks.forEach(function(t){ TASKTITLE[t.key]=t.title; });
  var meta={subjects:[],grades:[],questions:[]};
  var boot=await api('/api/public/bootstrap');
  if(boot.data&&boot.data.ok){ meta.subjects=boot.data.subjects||[]; meta.grades=boot.data.grades||[]; }
  function optHtml(list,id,empty){ return (empty?'<option value="">'+esc(empty)+'</option>':'')+(list||[]).map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o.name_ar)+'</option>'; }).join(''); }
  function formFor(key){
    if(key==='suggest_questions') return '<label>المادة</label><select name="subject_id">'+optHtml(meta.subjects,null,'كل المواد')+'</select>';
    if(key==='draft_exam') return '<label>المادة</label><select name="subject_id">'+optHtml(meta.subjects,null,'كل المواد')+'</select><label>الصف</label><select name="grade_id">'+optHtml(meta.grades,null,'كل الصفوف')+'</select><label>عدد الأسئلة</label><input name="count" type="number" min="4" max="30" value="10">';
    if(key==='explain_answer') return '<label>رقم السؤال</label><input name="question_id" placeholder="ابحث في بنك الأسئلة وانسخ المعرّف" required><p class="hint">افتح بنك الأسئلة، انسخ معرّف السؤال، والصقه هنا.</p>';
    if(key==='analyze_results') return '<label>طالب محدد (اختياري)</label><input name="student_user_id" placeholder="اتركه فارغًا لتحليل كل الطلاب">';
    return '<p class="hint">هذه المهمة تعمل على بيانات الأكاديمية مباشرة ولا تحتاج إدخالًا.</p>';
  }
  async function draw(){
    var dr=await api('/api/assistant/drafts');
    var drafts=(dr.data&&dr.data.drafts)||[];
    var canApprove=has('assistant.manage');
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">المساعد الذكي</h3><span class="pill mut">محرك: '+(engine.mode==='rules'?'قواعد وبيانات داخلية':'نموذج مستضاف')+'</span></div>'+
    '<div class="alert '+(engine.mode==='rules'?'info':'ok')+'">'+(engine.mode==='rules'?'يعمل المساعد بمحرك قواعد وبيانات الأكاديمية الفعلية دون أي API خارجي. كل ما يخص المنصة يُحفظ كمسودة تحتاج اعتمادك قبل النشر.':'المساعد موصول بنموذج مستضاف أعدّه المدير. كل مخرجات المنصة تبقى مسودات تحتاج اعتمادًا.')+'</div>'+
    usageBar(cat.data.usage)+
    '<div class="grid cards">'+tasks.map(function(t){ return '<div class="card"><h4>'+esc(t.title)+'</h4><p class="hint">'+(t.needs_draft?'النتيجة تُحفظ كمسودة':'نتيجة فورية')+'</p><button class="btn sm" data-run="'+esc(t.key)+'">تشغيل</button></div>'; }).join('')+'</div>'+
    (has('assistant.manage')?'<h3>مزودو الذكاء الاصطناعي</h3><div id="provBox"><p class="hint">جارٍ التحميل…</p></div><h3>بحث الويب قبل الرد (Tavily)</h3><div id="searchBox"><p class="hint">جارٍ التحميل…</p></div>':'')+
    '<h3>المسودات</h3>'+
    (drafts.length?'<div class="table-wrap"><table><thead><tr><th>العنوان</th><th>النوع</th><th>الحالة</th><th class="hide-sm">المؤلف</th><th>إجراءات</th></tr></thead><tbody>'+drafts.map(function(d){
      return '<tr><td>'+esc(d.title)+'</td><td>'+esc(draftKindLabel(d.kind))+'</td><td>'+draftStatus(d.status)+'</td><td class="hide-sm">'+esc(d.author_name||'—')+'</td><td><button class="btn sm ghost" data-open="'+esc(d.id)+'">عرض</button>'+(d.status==='draft'&&canApprove?' <button class="btn sm" data-ok="'+esc(d.id)+'">اعتماد</button> <button class="btn sm danger" data-no="'+esc(d.id)+'">رفض</button>':'')+'</td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">🤖</div><p>لا مسودات بعد.</p></div>')+
    '<div id="aiOut"></div></div>';
    view.querySelectorAll('[data-run]').forEach(function(b){ b.onclick=function(){ openTask(b.getAttribute('data-run')); }; });
    view.querySelectorAll('[data-open]').forEach(function(b){ b.onclick=function(){ openDraft(b.getAttribute('data-open')); }; });
    view.querySelectorAll('[data-ok]').forEach(function(b){ b.onclick=function(){ review(b.getAttribute('data-ok'),'approve'); }; });
    view.querySelectorAll('[data-no]').forEach(function(b){ b.onclick=function(){ review(b.getAttribute('data-no'),'reject'); }; });
    if(has('assistant.manage')) { drawProviders(); drawSearch(); }
  }
  async function drawProviders(){
    var box=view.querySelector('#provBox'); if(!box) return;
    var r=await api('/api/admin/ai/providers');
    if(!r.data.ok){ box.innerHTML='<div class="alert err">'+esc(r.data.error||'تعذر تحميل المزودين')+'</div>'; return; }
    var list=r.data.providers||[];
    box.innerHTML='<div class="table-wrap"><table><thead><tr><th>المزود</th><th>النوع</th><th>المفتاح (Secret)</th><th>الأولوية</th><th>الحالة</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(p){
      return '<tr><td>'+esc(p.label)+'<div class="muted" style="font-size:.75rem">'+esc(p.model||'')+'</div></td><td>'+esc(p.kind)+'</td><td>'+esc(p.secret_name||'—')+'</td><td>'+esc(p.priority)+'</td><td>'+esc(p.status)+'</td><td><button class="btn sm ghost" data-ptest="'+esc(p.id)+'">اختبار</button> <button class="btn sm ghost" data-pedit="'+esc(p.id)+'">تعديل</button></td></tr>';
    }).join('')+'</tbody></table></div>'+
    '<p class="hint">المفاتيح لا تُحفظ هنا أبدًا. أضفها في Cloudflare باسم Secret مطابق، ثم فعّل المزود.</p><button class="btn sm" id="pAdd">إضافة مزود</button>';
    box.querySelector('#pAdd').onclick=function(){ editProvider(null,list); };
    box.querySelectorAll('[data-pedit]').forEach(function(b){ b.onclick=function(){ var p=list.filter(function(x){return x.id===b.getAttribute('data-pedit');})[0]; editProvider(p,list); }; });
    box.querySelectorAll('[data-ptest]').forEach(function(b){ b.onclick=async function(){ var res=await api('/api/admin/ai/providers/'+b.getAttribute('data-ptest')+'/test','POST',{}); if(res.data.ok){ toast(res.data.message||'يعمل',true); } else { toast(res.data.error||'فشل الاختبار',false); } drawProviders(); }; });
  }
  function editProvider(p,list){
    var v=p||{label:'',kind:'openai_compatible',base_url:'',model:'',secret_name:'',priority:100,enabled:0,timeout_ms:20000,daily_cap:0};
    var kinds=[['workers_ai','Workers AI (حسابك)'],['openai_compatible','متوافق مع OpenAI'],['google','Google Gemini'],['anthropic','Anthropic']];
    modal(p?'تعديل مزود':'إضافة مزود','<form id="pvF">'+
    '<label>الاسم</label><input name="label" value="'+esc(v.label)+'" required>'+
    '<label>النوع</label><select name="kind">'+kinds.map(function(k){return '<option value="'+k[0]+'"'+(v.kind===k[0]?' selected':'')+'>'+esc(k[1])+'</option>';}).join('')+'</select>'+
    '<label>رابط الأساس</label><input name="base_url" value="'+esc(v.base_url||'')+'" placeholder="https://...">'+
    '<label>اسم الموديل</label><input name="model" value="'+esc(v.model||'')+'">'+
    '<label>اسم الـ Secret في Cloudflare</label><input name="secret_name" value="'+esc(v.secret_name||'')+'" placeholder="AI_PROVIDER_KEY">'+
    '<label>الأولوية (الأصغر أولًا)</label><input name="priority" type="number" value="'+esc(v.priority)+'">'+
    '<label>مهلة الانتظار (ملي ثانية)</label><input name="timeout_ms" type="number" value="'+esc(v.timeout_ms)+'">'+
    '<label>الحد اليومي (0 = بلا حد)</label><input name="daily_cap" type="number" value="'+esc(v.daily_cap)+'">'+
    '<label><input type="checkbox" name="enabled"'+(Number(v.enabled)?' checked':'')+'> مفعّل</label>'+
    '<div class="row"><button class="btn" type="submit">حفظ</button> <button class="btn ghost" type="button" id="pvC">إلغاء</button></div></form>',function(m){
      m.querySelector('#pvC').onclick=function(){ closeModal(); };
      m.querySelector('#pvF').onsubmit=async function(e){
        e.preventDefault();
        var b=readForm(this); b.enabled=!!m.querySelector('[name=enabled]').checked;
        b.priority=Number(b.priority)||100; b.timeout_ms=Number(b.timeout_ms)||20000; b.daily_cap=Number(b.daily_cap)||0;
        var res=p?await api('/api/admin/ai/providers/'+p.id,'PATCH',b):await api('/api/admin/ai/providers','POST',b);
        if(!res.data.ok){ toast(res.data.error||'تعذر الحفظ',false); return; }
        closeModal(); toast('حُفظ المزود'); drawProviders();
      };
    });
  }
  async function drawSearch(){
    var box=view.querySelector('#searchBox'); if(!box) return;
    var r=await api('/api/admin/ai/search');
    if(!r.data.ok){ box.innerHTML='<div class="alert err">'+esc(r.data.error||'تعذر تحميل إعدادات البحث')+'</div>'; return; }
    var s=r.data.search||{};
    var lim=(s.daily_limits&&s.daily_limits.student)||0;
    box.innerHTML='<div class="panel" style="box-shadow:none;border:1px solid var(--line)">'+
      '<div class="toolbar"><b style="margin:0">حالة البحث</b><span class="pill '+(s.configured?'ok':'mut')+'">'+(s.configured?'المفتاح مضبوط':'غير مهيأ — المفتاح TAVILY_API_KEY غير مضبوط')+'</span><span class="pill '+(s.enabled?'ok':'mut')+'">'+(s.enabled?'مفعّل':'موقوف')+'</span></div>'+
      '<p class="hint">لو البحث مفعّل، بيتبعت السؤال لـTavily قبل الموديل، وأعلى النتايج بتدخل الرد كمصادر. لو المفتاح مش موجود أو البحث فشل، المساعد بيرد عادي ويقول إنه رد من غير بحث. المفتاح Secret على Cloudflare، مش محفوظ في الداتابيز.</p>'+
      '<div class="row"><label>أقصى عدد نتايج</label><select id="srMax">'+[3,4,5].map(function(n){return '<option value="'+n+'"'+((Number(s.max_results)||4)===n?' selected':'')+'>'+n+'</option>';}).join('')+'</select>'+
      '<label>الحد اليومي للبحث لكل طالب</label><input id="srLim" type="number" min="0" max="200" value="'+(Number(lim)||0)+'" style="max-width:110px">'+
      '<button class="btn" id="srSave">حفظ</button><button class="btn ghost" id="srToggle">'+(s.enabled?'إيقاف البحث':'تشغيل البحث')+'</button></div>'+
      '<p class="hint">الحد اليومي الافتراضي منخفض لأن الخطة المجانية صغيرة. صفر = البحث متوقف للطلاب.</p></div>';
    box.querySelector('#srSave').onclick=async function(){
      var res=await api('/api/admin/ai/search','POST',{enabled:s.enabled,max_results:Number(box.querySelector('#srMax').value),daily_limit:Number(box.querySelector('#srLim').value)});
      if(!res.data.ok){ toast(res.data.error||'تعذر الحفظ',false); return; }
      toast('تم حفظ إعدادات البحث'); drawSearch();
    };
    box.querySelector('#srToggle').onclick=async function(){
      var res=await api('/api/admin/ai/search','POST',{enabled:!s.enabled,max_results:Number(box.querySelector('#srMax').value),daily_limit:Number(box.querySelector('#srLim').value)});
      if(!res.data.ok){ toast(res.data.error||'تعذر التغيير',false); return; }
      toast(!s.enabled?'تم تشغيل البحث':'تم إيقاف البحث'); drawSearch();
    };
  }
  function openTask(key){
    var title=TASKTITLE[key]||key;
    modal(title,'<form id="aiForm">'+formFor(key)+'<div class="row"><button class="btn" type="submit">تشغيل</button> <button class="btn ghost" type="button" id="aiCancel">إلغاء</button></div></form>',function(m){
      m.querySelector('#aiCancel').onclick=function(){ closeModal(); };
      m.querySelector('#aiForm').onsubmit=async function(e){
        e.preventDefault();
        var vals=readForm(this);
        var input={}; Object.keys(vals).forEach(function(k){ if(vals[k]!==''&&vals[k]!==null) input[k]=vals[k]; });
        if(input.count) input.count=Number(input.count);
        closeModal();
        var box=view.querySelector('#aiOut');
        box.innerHTML='<div class="panel"><p class="hint">جارٍ التنفيذ…</p></div>';
        var r=await api('/api/assistant/ask','POST',{task:key,input:input});
        if(!r.data.ok){ box.innerHTML='<div class="alert err">'+esc(r.data.error||'تعذر التنفيذ')+'</div>'; return; }
        var srcs=(r.data.sources||[]);
        var srcHtml=srcs.length?'<h4>المصادر</h4><ol class="src-list">'+srcs.map(function(x){ return '<li><a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(x.title||x.url)+'</a></li>'; }).join('')+'</ol>':'';
        var note=(r.data.search&&r.data.search.note)?'<p class="hint">'+esc(r.data.search.note)+'</p>':'';
        box.innerHTML='<div class="panel"><h3>'+esc(r.data.title||title)+'</h3><pre class="ai-body">'+esc(r.data.body||'')+'</pre>'+srcHtml+note+(r.data.draft_id?'<p class="hint">حُفظت كمسودة: '+esc(r.data.draft_id)+'</p>':'')+'<p class="hint">'+esc(r.data.engine==='rules'?'محرك القواعد الداخلي':'نموذج مستضاف')+'</p></div>';
        draw();
      };
    });
  }
  async function openDraft(id){
    var r=await api('/api/assistant/drafts/'+encodeURIComponent(id));
    if(!r.data.ok){ toast(r.data.error||'تعذر التحميل','err'); return; }
    var d=r.data.draft;
    modal(d.title,'<p class="hint">'+esc(draftKindLabel(d.kind))+' — '+esc(draftStatus(d.status))+'</p><pre class="ai-body">'+esc(d.body||'')+'</pre><button class="btn ghost" id="dClose">إغلاق</button>',function(m){ m.querySelector('#dClose').onclick=function(){ closeModal(); }; });
  }
  async function review(id,decision){
    var r=await api('/api/assistant/drafts/'+encodeURIComponent(id)+'/review','POST',{decision:decision});
    if(!r.data.ok){ toast(r.data.error||'تعذر التنفيذ','err'); return; }
    toast(decision==='approve'?'تم اعتماد المسودة':'تم رفض المسودة','ok');
    draw();
  }
  await draw();
};
VIEWS.reviews=async function(view){
  var r=await api('/api/admin/review-rules');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error||'تعذر تحميل القواعد')+'</div></div>'; return; }
  var rules=r.data.rules||[];
  view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">المراجعة الذكية</h3><button class="btn" id="runRev">تشغيل المراجعة الآن</button></div>'+
  '<p class="hint">تُبنى المراجعات على نتائج الامتحانات الفعلية: إذا كان أداء الطالب في موضوع أقل من النسبة المحددة وعدد أخطائه يبلغ الحد، تُنشأ له مراجعة وتوصية بتدريبات.</p>'+
  '<div class="table-wrap"><table><thead><tr><th>القاعدة</th><th>أقل من نسبة</th><th>عدد الأخطاء</th><th>الفاصل بالأيام</th><th>مفعّلة</th><th></th></tr></thead><tbody>'+rules.map(function(x){
    return '<tr><td>'+esc(x.name_ar)+'</td><td><input data-t="'+esc(x.id)+'" type="number" min="0" max="100" value="'+esc(x.trigger_percent)+'" style="width:80px"></td><td><input data-m="'+esc(x.id)+'" type="number" min="1" max="50" value="'+esc(x.min_errors)+'" style="width:80px"></td><td><input data-i="'+esc(x.id)+'" type="number" min="1" max="90" value="'+esc(x.interval_days)+'" style="width:80px"></td><td><input data-a="'+esc(x.id)+'" type="checkbox"'+(Number(x.is_active)?' checked':'')+'></td><td><button class="btn sm" data-save="'+esc(x.id)+'">حفظ</button></td></tr>';
  }).join('')+'</tbody></table></div><div id="revOut"></div></div>';
  view.querySelectorAll('[data-save]').forEach(function(b){
    b.onclick=function(){
      var id=b.getAttribute('data-save');
      var body={ trigger_percent:Number(view.querySelector('[data-t="'+id+'"]').value), min_errors:Number(view.querySelector('[data-m="'+id+'"]').value), interval_days:Number(view.querySelector('[data-i="'+id+'"]').value), is_active:view.querySelector('[data-a="'+id+'"]').checked };
      api('/api/admin/review-rules/'+encodeURIComponent(id),'PATCH',body).then(function(res){ if(!res.data.ok){ toast(res.data.error||'تعذر الحفظ','err'); return; } toast('حُفظت القاعدة','ok'); });
    };
  });
  view.querySelector('#runRev').onclick=async function(){
    var out=view.querySelector('#revOut');
    out.innerHTML='<p class="hint">جارٍ تحليل النتائج…</p>';
    var res=await api('/api/admin/reviews/run','POST',{});
    if(!res.data.ok){ out.innerHTML='<div class="alert err">'+esc(res.data.error||'تعذر التشغيل')+'</div>'; return; }
    out.innerHTML='<div class="alert ok">راجعنا '+arCount(res.data.students||0,'طالب')+': أُنشئت '+arCount(res.data.created_recommendations||0,'مراجعة')+' توصية و'+arCount(res.data.created_reviews||0,'مراجعة')+' موعد مراجعة. الموجود سابقًا: '+(res.data.skipped_existing||0)+'.</div>';
  };
};
VIEWS.usage=async function(view){
  var r=await api('/api/admin/usage/center');
  if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error||'تعذر تحميل الحدود')+'</div></div>'; return; }
  var d=r.data; var limits=d.limits||[]; var totals=d.totals||{};
  var groups={};
  limits.forEach(function(l){ (groups[l.role_key]=groups[l.role_key]||[]).push(l); });
  var roleName={admin:'المديرون',teacher:'المدرسون',student:'الطلاب'};
  var rep=await api('/api/admin/assistant/usage?days=14');
  var rows=(rep.data&&rep.data.rows)||[];
  var dr=(rep.data&&rep.data.drafts)||{};
  view.innerHTML='<div class="panel"><h3>إدارة الاستخدام والحدود</h3>'+
  '<div class="grid cards">'+
    '<div class="card"><h4>طلبات المساعد اليوم</h4>'+((d.ai_today&&d.ai_today.length)?(d.ai_today||[]).map(function(x){ return '<p>'+esc(roleName[x.role_key]||x.role_key)+': '+arCount(Number(x.requests)||0,'طلب')+' من '+arCount(Number(x.users)||0,'حساب')+'</p>'; }).join(''):'<p class="hint">لا استخدام للمساعد اليوم بعد.</p>')+'</div>'+
    '<div class="card"><h4>هذا الشهر</h4>'+((d.ai_month&&d.ai_month.length)?(d.ai_month||[]).map(function(x){ return '<p>'+esc(roleName[x.role_key]||x.role_key)+': '+arCount(Number(x.requests)||0,'طلب')+'</p>'; }).join(''):'<p class="hint">لا استخدام للمساعد هذا الشهر بعد.</p>')+'</div>'+
    '<div class="card"><h4>حجم المحتوى</h4><p>'+arCount(Number(totals.courses)||0,'كورس')+' — '+arCount(Number(totals.lessons)||0,'درس')+'</p><p>'+arCount(Number(totals.exams)||0,'اختبار')+' — '+arCount(Number(totals.questions)||0,'سؤال')+'</p><p>'+arCount(Number(totals.students)||0,'طالب')+'</p></div>'+
    '<div class="card"><h4>مسودات المساعد</h4><p>بانتظار الاعتماد: '+(Number(dr.pending)||0)+'</p><p>معتمدة: '+(Number(dr.approved)||0)+' — مرفوضة: '+(Number(dr.rejected)||0)+'</p></div>'+
  '</div>'+
  Object.keys(groups).map(function(rk){
    return '<h3>'+esc(roleName[rk]||rk)+'</h3><div class="table-wrap"><table><thead><tr><th>البند</th><th>الحد</th><th>الفترة</th><th>مفعّل</th><th></th></tr></thead><tbody>'+groups[rk].map(function(l){
      var periodName={daily:'يومي',monthly:'شهري',total:'إجمالي'}[l.period]||l.period;
      return '<tr><td>'+esc(limitLabel(l.limit_key))+'</td><td><input data-v="'+esc(l.id)+'" type="number" min="0" value="'+esc(l.limit_value)+'" style="width:90px"></td><td>'+esc(periodName)+'</td><td><input data-x="'+esc(l.id)+'" type="checkbox"'+(Number(l.is_active)?' checked':'')+'></td><td><button class="btn sm" data-lsave="'+esc(l.id)+'">حفظ</button></td></tr>';
    }).join('')+'</tbody></table></div>';
  }).join('')+
  '<p class="hint">القيمة 0 أو إلغاء التفعيل تعني عدم فرض حد. الحدود موحدة لكل فئة، ولا تُخصّص لمستخدم بعينه إلا بقرار إداري.</p>'+
  '<h3>استخدام المساعد في آخر 14 يومًا</h3>'+
  (rows.length?'<div class="table-wrap"><table><thead><tr><th>اليوم</th><th>المستخدم</th><th>الفئة</th><th>الطلبات</th></tr></thead><tbody>'+rows.map(function(x){ return '<tr><td>'+esc(x.day)+'</td><td>'+esc(x.full_name)+'</td><td>'+esc(roleName[x.role_key]||x.role_key)+'</td><td>'+esc(x.requests)+'</td></tr>'; }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">📊</div><p>لا استخدام مسجل في هذه الفترة.</p></div>')+
  '<p class="hint">إجمالي طلبات المساعد منذ البداية: '+arCount(Number(rep.data&&rep.data.total)||0,'طلب')+'.</p></div>';
  function limitLabel(k){
    var m={'assistant.requests':'طلبات المساعد','courses.limit':'عدد الكورسات','lessons.limit':'عدد الدروس','exams.limit':'عدد الامتحانات','questions.limit':'عدد الأسئلة','attempts.limit':'عدد المحاولات','sessions.limit':'عدد الحصص','students.limit':'عدد الطلاب','enrollments.limit':'عدد الاشتراكات','notifications.limit':'عدد الإشعارات','file_size_mb':'حجم الملف (ميجابايت)','storage_mb':'مساحة التخزين (ميجابايت)'};
    return m[k]||k;
  }
  view.querySelectorAll('[data-lsave]').forEach(function(b){
    b.onclick=function(){
      var id=b.getAttribute('data-lsave');
      var body={ items:[{ id:id, limit_value:Number(view.querySelector('[data-v="'+id+'"]').value), is_active:view.querySelector('[data-x="'+id+'"]').checked }] };
      api('/api/admin/usage','POST',body).then(function(res){ if(!res.data.ok){ toast(res.data.error||'تعذر الحفظ','err'); return; } toast('حُفظ الحد','ok'); });
    };
  });
};

VIEWS['upload-files']=async function(view){
  var boot=await api('/api/public/bootstrap');
  var grades=(boot.data&&boot.data.grades)||[];
  var cs=await api('/api/admin/courses'); var courses=(cs.data&&cs.data.courses)||[];
  var ts=await api('/api/admin/users?role=teacher&limit=100'); var teachers=(ts.data&&ts.data.users)||[];
  var ss=await api('/api/admin/users?role=student&limit=200'); var students=(ss.data&&ss.data.users)||[];
  function opts(list,label){ return (list||[]).map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o[label]||o.full_name||'')+'</option>'; }).join(''); }
  var TYPE={image:'صورة',video:'فيديو',file:'ملف'};
  function nameOf(t,id){
    if(t==='all') return 'كل الطلاب';
    if(t==='grade'){ var g=grades.filter(function(x){return x.id===id;})[0]; return 'صف: '+(g?g.name_ar:id); }
    if(t==='course'){ var c=courses.filter(function(x){return x.id===id;})[0]; return 'كورس: '+(c?c.title:id); }
    if(t==='teacher'){ var u=teachers.filter(function(x){return x.id===id;})[0]; return 'مدرس: '+(u?u.full_name:id); }
    var st=students.filter(function(x){return x.id===id;})[0]; return 'طالب: '+(st?st.full_name:id);
  }
  async function draw(){
    var r=await api('/api/admin/files');
    if(!r.data.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.data.error||'تعذر تحميل الملفات')+'</div></div>'; return; }
    var list=r.data.files||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">ملفات الرفع</h3><button class="btn sm" id="fAdd">ملف جديد</button></div>'+
    '<p class="hint">الرابط فقط يُحفظ في قاعدة البيانات. الطالب يحفظ نسخة على جهازه من قسم «ملفاتي».</p>'+
    (list.length?'<div class="table-wrap"><table><thead><tr><th>العنوان</th><th>النوع</th><th>الرابط</th><th>الجمهور</th><th>إجراءات</th></tr></thead><tbody>'+list.map(function(f){
      return '<tr><td>'+esc(f.title)+'</td><td>'+esc(TYPE[f.media_type]||f.media_type)+'</td><td style="max-width:260px;word-break:break-all">'+esc(f.url)+'</td><td>'+arCount(Number(f.students)||0,'طالب')+'</td><td><button class="btn sm ghost" data-fedit="'+esc(f.id)+'">تعديل</button> <button class="btn sm danger" data-fdel="'+esc(f.id)+'">حذف</button></td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">📎</div><p>لا ملفات بعد.</p></div>')+'</div>';
    view.querySelector('#fAdd').onclick=function(){ form(null); };
    view.querySelectorAll('[data-fedit]').forEach(function(b){ b.onclick=function(){ var f=list.filter(function(x){return x.id===b.getAttribute('data-fedit');})[0]; form(f); }; });
    view.querySelectorAll('[data-fdel]').forEach(function(b){ b.onclick=function(){
      confirmAction('حذف الملف وكل توجيهاته؟', async function(){
        var res=await api('/api/admin/files/'+encodeURIComponent(b.getAttribute('data-fdel')),'DELETE',{});
        if(!res.data.ok){ toast(res.data.error||'تعذر الحذف',false); return; }
        toast('تم حذف الملف'); draw();
      });
    }; });
  }
  function form(f){
    var cur=f?((f.targets||[]).map(function(t){ return {target_type:t.target_type,target_id:t.target_id}; })):[];
    modal(f?'تعديل ملف':'ملف جديد','<form id="ffF"><label>العنوان</label><input name="title" value="'+esc(f?f.title:'')+'" required><label>الرابط</label><input name="url" value="'+esc(f?f.url:'')+'" placeholder="https://..." required><label>الوصف</label><input name="description" value="'+esc(f?f.description||'':'')+'"><label>النوع</label><select name="media_type">'+Object.keys(TYPE).map(function(k){return '<option value="'+k+'"'+((f&&f.media_type===k)?' selected':'')+'>'+esc(TYPE[k])+'</option>';}).join('')+'</select>'+
    '<div id="fTg" class="chips"></div>'+
    '<label>صف</label><div class="row"><select id="fgG">'+opts(grades,'name_ar')+'</select><button class="btn sm" type="button" data-add="grade">إضافة</button></div>'+
    '<label>كورس</label><div class="row"><select id="fgC">'+opts(courses,'title')+'</select><button class="btn sm" type="button" data-add="course">إضافة</button></div>'+
    '<label>مدرس</label><div class="row"><select id="fgT">'+opts(teachers,'full_name')+'</select><button class="btn sm" type="button" data-add="teacher">إضافة</button></div>'+
    '<label>طالب</label><div class="row"><select id="fgS">'+opts(students,'full_name')+'</select><button class="btn sm" type="button" data-add="student">إضافة</button></div>'+
    '<div class="row"><button class="btn" type="button" id="fgAll">كل الطلاب</button><button class="btn" type="submit">حفظ</button><button class="btn ghost" type="button" id="ffC">إلغاء</button></div></form>',function(m){
      function drawTg(){
        m.querySelector('#fTg').innerHTML=cur.length?cur.map(function(a,i){ return '<span class="pill">'+esc(nameOf(a.target_type,a.target_id))+' <button class="btn sm ghost" type="button" data-del="'+i+'">×</button></span>'; }).join(''):'<span class="pill mut">لا جمهور محدد</span>';
        m.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ cur.splice(Number(b.getAttribute('data-del')),1); drawTg(); }; });
      }
      drawTg();
      m.querySelectorAll('[data-add]').forEach(function(b){ b.onclick=function(){
        var t=b.getAttribute('data-add'); var sel={grade:'#fgG',course:'#fgC',teacher:'#fgT',student:'#fgS'}[t];
        var v=m.querySelector(sel).value; if(!v) return;
        if(!cur.some(function(x){return x.target_type===t&&x.target_id===v;})) cur.push({target_type:t,target_id:v});
        drawTg();
      }; });
      m.querySelector('#fgAll').onclick=function(){ cur=[{target_type:'all',target_id:null}]; drawTg(); };
      m.querySelector('#ffC').onclick=function(){ closeModal(); };
      m.querySelector('#ffF').onsubmit=async function(e){
        e.preventDefault();
        var b=readForm(this); b.targets=cur;
        var res=f?await api('/api/admin/files/'+encodeURIComponent(f.id),'PATCH',b):await api('/api/admin/files','POST',b);
        if(!res.data.ok){ toast(res.data.error||'تعذر الحفظ',false); return; }
        closeModal(); toast('حُفظ الملف'); draw();
      };
    });
  }
  await draw();
};
})();
`;
const PANEL_JS_6 = `
(function(){
var H=window.__PANEL_HELPERS__; var api=H.api, esc=H.esc, toast=H.toast, money=H.money, dt=H.dt, pill=H.pill, arCount=H.arCount, modal=H.modal, close=H.close, VIEWS=H.VIEWS, render=H.render;
var TASKTITLE={};
function usageLine(u){
  if(!u) return '';
  if(!u.active) return '<p class="hint">لا يوجد حد مفعّل على فئتك.</p>';
  return '<p class="hint">استخدمت '+arCount(u.used,'طلب')+' من '+arCount(u.limit,'طلب')+' اليوم. المتبقي '+arCount(u.remaining,'طلب')+'.</p>';
}
function formFor(key,meta){
  function optHtml(list,empty){ return (empty?'<option value="">'+esc(empty)+'</option>':'')+(list||[]).map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o.name_ar)+'</option>'; }).join(''); }
  if(key==='explain_answer') return '<label>معرّف السؤال</label><input name="question_id" placeholder="انسخ معرّف السؤال من صفحة الامتحان" required>';
  if(key==='suggest_questions'||key==='draft_exam') return '<label>المادة</label><select name="subject_id">'+optHtml(meta.subjects,'كل المواد')+'</select>';
  return '<p class="hint">تعمل هذه المهمة على بياناتك مباشرة.</p>';
}
VIEWS.assistant=async function(view){
  var cat=await api('/api/assistant/tasks');
  if(!cat.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(cat.error||'تعذر تحميل المساعد')+'</div></div>'; return; }
  var tasks=cat.tasks||[]; var engine=cat.engine||{}; var meta={subjects:[]};
  tasks.forEach(function(t){ TASKTITLE[t.key]=t.title; });
  var boot=await api('/api/public/bootstrap');
  if(boot&&boot.ok) meta.subjects=boot.subjects||[];
  async function draw(){
    var dr=await api('/api/assistant/drafts');
    var drafts=(dr&&dr.drafts)||[];
    view.innerHTML='<div class="panel"><h3>المساعد الذكي</h3>'+
    '<div class="alert info">'+(engine.mode==='rules'?'مساعد يعمل على قواعد وبيانات الأكاديمية الفعلية، بدون أي خدمة خارجية. أي محتوى يخص المنصة يُحفظ كمسودة يراجعها المدير قبل النشر.':'مساعد موصول بنموذج مستضاف أعدّه المدير.')+'</div>'+
    usageLine(cat.usage)+
    '<div class="grid cards">'+tasks.map(function(t){ return '<div class="card"><h4>'+esc(t.title)+'</h4><button class="btn sm" data-run="'+esc(t.key)+'">تشغيل</button></div>'; }).join('')+'</div>'+
    '<h3>مسوداتي</h3>'+
    (drafts.length?'<div class="table-wrap"><table><thead><tr><th>العنوان</th><th>الحالة</th></tr></thead><tbody>'+drafts.map(function(d){ return '<tr><td>'+esc(d.title)+'</td><td>'+pill(d.status)+'</td></tr>'; }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">🤖</div><p>لا مسودات بعد.</p></div>')+
    '<div class="panel" style="margin-top:1rem"><h4>اسأل المساعد سؤالًا</h4><textarea id="aiQ" rows="2" placeholder="اكتب سؤالك هنا…"></textarea><button class="btn sm" id="aiAsk" style="margin-top:.5rem">اسأل</button></div>'+
    '<div id="aiOut"></div></div>';
    view.querySelectorAll('[data-run]').forEach(function(b){ b.onclick=function(){ openTask(b.getAttribute('data-run')); }; });
    view.querySelector('#aiAsk').onclick=async function(){
      var q=view.querySelector('#aiQ').value.trim(); if(!q){ toast('اكتب سؤالك',false); return; }
      var box=view.querySelector('#aiOut'); box.innerHTML='<div class="panel"><p class="hint">جارٍ التفكير…</p></div>';
      var r=await api('/api/assistant/ask','POST',{task:'ask',prompt:q,input:{question:q}});
      if(!r.ok){ box.innerHTML='<div class="alert err">'+esc(r.error||'تعذر التنفيذ')+'</div>'; return; }
      box.innerHTML='<div class="panel"><h4>'+esc(r.title||'رد المساعد')+'</h4><pre class="ai-body">'+esc(r.body||'')+'</pre></div>';
      draw();
    };
  }
  function openTask(key){
    modal(TASKTITLE[key]||key,'<form id="pf">'+formFor(key,meta)+'<div class="row"><button class="btn" type="submit">تشغيل</button> <button class="btn ghost" type="button" id="pc">إلغاء</button></div></form>',function(m){
      m.querySelector('#pc').onclick=function(){ close(); };
      m.querySelector('#pf').onsubmit=async function(e){
        e.preventDefault();
        var fd=new FormData(this); var input={};
        fd.forEach(function(v,k){ if(String(v).trim()!=='') input[k]=v; });
        close();
        var box=view.querySelector('#aiOut');
        box.innerHTML='<div class="panel"><p class="hint">جارٍ التنفيذ…</p></div>';
        var r=await api('/api/assistant/ask','POST',{task:key,input:input});
        if(!r.ok){ box.innerHTML='<div class="alert err">'+esc(r.error||'تعذر التنفيذ')+'</div>'; return; }
        box.innerHTML='<div class="panel"><h3>'+esc(r.title||'')+'</h3><pre class="ai-body">'+esc(r.body||'')+'</pre></div>';
        draw();
      };
    });
  }
  await draw();
};
VIEWS.myusage=async function(view){
  var isStudent=(P&&P.user&&P.user.role_key==='student');
  var r=await api(isStudent?'/api/student/assistant/usage':'/api/teacher/assistant/usage');
  if(!r.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error||'تعذر تحميل الاستخدام')+'</div></div>'; return; }
  var mine=r.mine||{}; var totals=r.totals||{};
  view.innerHTML='<div class="panel"><h3>الاستخدام والحدود</h3>'+
  '<div class="grid cards">'+
  '<div class="card"><h4>طلبات المساعد</h4>'+(mine.active?'<p>'+arCount(mine.used,'طلب')+' من '+arCount(mine.limit,'طلب')+' — المتبقي '+arCount(mine.remaining,'طلب')+'</p>':'<p class="hint">لا حد مفعّل على فئتك.</p>')+'</div>'+
  '<div class="card"><h4>المحتوى المتاح</h4><p>'+arCount(Number(totals.courses)||0,'كورس')+' — '+arCount(Number(totals.lessons)||0,'درس')+'</p><p>'+arCount(Number(totals.exams)||0,'اختبار')+'</p></div>'+
  '</div><p class="hint">الحدود موحدة لكل فئة ويحددها المدير من الكنترول. عند الوصول للحد يتوقف الطلب فقط، ولا تُحذف أي بيانات.</p></div>';
};

VIEWS['study-plan']=async function(view){
  var r=await api('/api/student/study-plans');
  if(!r.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error||'تعذر تحميل خطة المذاكرة')+'</div></div>'; return; }
  var plans=r.plans||[];
  view.innerHTML='<div class="panel"><h3>خطة المذاكرة</h3>'+(plans.length?plans.map(function(p){
    return '<div class="panel"><div class="toolbar"><h4 style="margin:0">'+esc(p.title)+'</h4><span class="pill mut">'+esc(String(p.percent||0))+'%</span></div>'+
      ((p.items&&p.items.length)?p.items.map(function(it){
        return '<label class="row" style="align-items:center;gap:.55rem;cursor:pointer"><input type="checkbox" data-it="'+esc(it.id)+'"'+(it.my_status==='done'?' checked':'')+'><span style="flex:1">'+esc(it.title||'بند')+'</span><span class="hint">'+esc(it.day_label||'')+'</span></label>';
      }).join(''):'<p class="hint">لا بنود في هذه الخطة.</p>')+'</div>';
  }).join(''):'<div class="empty"><div class="ic">📅</div><p>لا توجد خطة مذاكرة منشورة لصفك بعد.</p></div>')+'</div>';
  view.querySelectorAll('[data-it]').forEach(function(cb){
    cb.onchange=async function(){
      var res=await api('/api/student/study-plans/items/'+encodeURIComponent(cb.getAttribute('data-it'))+'/toggle','POST',{});
      if(!res.ok){ toast(res.error||'تعذر التحديث',false); return; }
      VIEWS['study-plan'](view);
    };
  });
};
VIEWS['question-bank']=async function(view){
  var meta={subjects:[],grades:[]};
  var boot=await api('/api/public/bootstrap');
  if(boot&&boot.ok){ meta.subjects=boot.subjects||[]; meta.grades=boot.grades||[]; }
  function optHtml(list,empty){ return '<option value="">'+esc(empty)+'</option>'+(list||[]).map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o.name_ar)+'</option>'; }).join(''); }
  async function draw(){
    var r=await api('/api/teacher/questions');
    if(!r.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error||'تعذر تحميل بنك الأسئلة')+'</div></div>'; return; }
    var qs=r.questions||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">بنك الأسئلة</h3><button class="btn sm" id="qbAdd">سؤال جديد</button></div>'+
    '<p class="hint">'+arCount(qs.length,'سؤال')+'</p>'+
    (qs.length?'<div class="table-wrap"><table><thead><tr><th>السؤال</th><th>المستوى</th><th>النقاط</th></tr></thead><tbody>'+qs.map(function(q){
      return '<tr><td>'+esc(q.question_text||'')+'</td><td>'+esc(q.difficulty==='hard'?'صعب':q.difficulty==='easy'?'سهل':'متوسط')+'</td><td>'+esc(q.points)+'</td></tr>';
    }).join('')+'</tbody></table></div>':'<div class="empty"><div class="ic">📝</div><p>لا أسئلة بعد.</p></div>')+'</div>';
    view.querySelector('#qbAdd').onclick=function(){
      modal('سؤال جديد',
        '<form id="qbF"><label>نص السؤال</label><textarea name="question_text" rows="3" required></textarea>'+
        '<label>المادة</label><select name="subject_id">'+optHtml(meta.subjects,'بدون مادة')+'</select>'+
        '<label>الصف</label><select name="grade_id">'+optHtml(meta.grades,'بدون صف')+'</select>'+
        '<label>الاختيار الأول</label><input name="opt1" required><label>الاختيار الثاني</label><input name="opt2" required>'+
        '<label>الاختيار الثالث (اختياري)</label><input name="opt3"><label>الاختيار الرابع (اختياري)</label><input name="opt4">'+
        '<label>رقم الاختيار الصحيح</label><select name="correct"><option value="1">1</option><option value="2">2</option><option value="3">3</option><option value="4">4</option></select>'+
        '<label>المستوى</label><select name="difficulty"><option value="easy">سهل</option><option value="medium" selected>متوسط</option><option value="hard">صعب</option></select>'+
        '<label>النقاط</label><input name="points" type="number" min="1" value="1">'+
        '<div class="row"><button class="btn" type="submit">حفظ</button> <button class="btn ghost" type="button" id="qbC">إلغاء</button></div></form>',
        function(m){
          m.querySelector('#qbC').onclick=function(){ close(); };
          m.querySelector('#qbF').onsubmit=async function(e){
            e.preventDefault();
            var fd=new FormData(this);
            var texts=[fd.get('opt1'),fd.get('opt2'),fd.get('opt3'),fd.get('opt4')];
            var correct=Number(fd.get('correct'))||1;
            var options=[];
            texts.forEach(function(t,i){ if(t&&String(t).trim()!=='') options.push({option_text:String(t).trim(),is_correct:(i+1)===correct}); });
            var body={question_text:String(fd.get('question_text')||'').trim(),question_type:'single_choice',difficulty:fd.get('difficulty'),points:Number(fd.get('points'))||1,options:options};
            if(fd.get('subject_id')) body.subject_id=fd.get('subject_id');
            if(fd.get('grade_id')) body.grade_id=fd.get('grade_id');
            var res=await api('/api/teacher/questions','POST',body);
            if(!res.ok){ toast(res.error||'تعذر الحفظ',false); return; }
            close(); toast('حُفظ السؤال'); draw();
          };
        });
    };
  }
  await draw();
};

function idbOpen(){
  return new Promise(function(res,rej){
    var rq=indexedDB.open('glora-files',1);
    rq.onupgradeneeded=function(){ var db=rq.result; if(!db.objectStoreNames.contains('files')) db.createObjectStore('files'); };
    rq.onsuccess=function(){ res(rq.result); };
    rq.onerror=function(){ rej(rq.error); };
  });
}
async function idbPut(key,val){ var db=await idbOpen(); return new Promise(function(ok,no){ var tx=db.transaction('files','readwrite'); tx.objectStore('files').put(val,key); tx.oncomplete=function(){ok(true);}; tx.onerror=function(){no(tx.error);}; }); }
async function idbGet(key){ var db=await idbOpen(); return new Promise(function(ok,no){ var tx=db.transaction('files','readonly'); var rq=tx.objectStore('files').get(key); rq.onsuccess=function(){ ok(rq.result||null); }; rq.onerror=function(){ no(rq.error); }; }); }
function isStreaming(url){ return /youtube\.com|youtu\.be|vimeo\.com/i.test(String(url||'')); }
VIEWS['my-files']=async function(view){
  var r=await api('/api/student/files');
  if(!r.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error||'تعذر تحميل الملفات')+'</div></div>'; return; }
  var files=r.files||[];
  var TYPE={image:'صورة',video:'فيديو',file:'ملف'};
  var saved={};
  for(var i=0;i<files.length;i++){ try{ saved[files[i].id]=!!(await idbGet(files[i].id)); }catch(e){ saved[files[i].id]=false; } }
  view.innerHTML='<div class="panel"><h3>ملفاتي</h3><p class="hint">الملف يُحفظ على جهازك داخل المتصفح. روابط البث مثل يوتيوب تُشاهد في مكانها ولا يمكن حفظها.</p>'+
  (files.length?files.map(function(f){
    var stream=isStreaming(f.url);
    var btns='<a class="btn sm ghost" href="'+esc(f.url)+'" target="_blank" rel="noopener">مشاهدة</a>';
    if(!stream) btns = (saved[f.id]?'<button class="btn sm" data-openf="'+esc(f.id)+'">فتح من الجهاز</button> <button class="btn sm ghost" data-resave="'+esc(f.id)+'">تحديث النسخة</button>':'<button class="btn sm" data-savef="'+esc(f.id)+'">تحميل وحفظ على الجهاز</button>') + ' ' + btns;
    return '<div class="panel" style="box-shadow:none;border:1px solid var(--line)"><div class="toolbar"><b style="margin:0">'+esc(f.title)+'</b><span class="pill mut">'+esc(TYPE[f.media_type]||f.media_type)+'</span>'+(saved[f.id]?' <span class="pill ok">محفوظ</span>':'')+'</div>'+
      (f.description?'<p class="hint">'+esc(f.description)+'</p>':'')+
      (stream?'<p class="hint">رابط بث: يُشاهد في مكانه فقط.</p>':'')+
      '<div class="row">'+btns+'</div></div>';
  }).join(''):'<div class="empty"><div class="ic">📎</div><p>لا ملفات موجهة لك بعد.</p></div>')+'</div>';
  async function save(id,url){
    try{
      var res=await fetch(url);
      if(!res.ok) throw new Error('تعذر التحميل ('+res.status+')');
      var blob=await res.blob();
      await idbPut(id,{blob:blob,url:url,saved_at:new Date().toISOString(),title:id});
      toast('تم حفظ الملف على جهازك'); VIEWS['my-files'](view);
    }catch(e){ toast('لم يتم الحفظ: '+(e&&e.message||'المصدر لا يسمح بالتحميل')+'. جرّب زر مشاهدة.',false); }
  }
  view.querySelectorAll('[data-savef],[data-resave]').forEach(function(b){
    b.onclick=function(){
      var id=b.getAttribute('data-savef')||b.getAttribute('data-resave');
      var f=files.filter(function(x){return x.id===id;})[0]; if(!f) return;
      save(id,f.url);
    };
  });
  view.querySelectorAll('[data-openf]').forEach(function(b){
    b.onclick=async function(){
      var id=b.getAttribute('data-openf');
      var rec=await idbGet(id);
      if(!rec||!rec.blob){ toast('لا نسخة محفوظة على هذا الجهاز',false); return; }
      var u=URL.createObjectURL(rec.blob);
      window.open(u,'_blank');
      setTimeout(function(){ URL.revokeObjectURL(u); },60000);
    };
  });
};
VIEWS['upload-files']=async function(view){
  var cs=await api('/api/teacher/courses'); var courses=(cs&&cs.courses)||[];
  var st=await api('/api/teacher/students'); var students=(st&&st.students)||[];
  var TYPE={image:'صورة',video:'فيديو',file:'ملف'};
  function opts(list,label){ return (list||[]).map(function(o){ return '<option value="'+esc(o.id)+'">'+esc(o[label]||o.full_name||o.name||'')+'</option>'; }).join(''); }
  async function draw(){
    var r=await api('/api/teacher/files');
    if(!r.ok){ view.innerHTML='<div class="panel"><div class="alert err">'+esc(r.error||'تعذر تحميل الملفات')+'</div></div>'; return; }
    var list=r.files||[];
    view.innerHTML='<div class="panel"><div class="toolbar"><h3 style="margin:0">ملفات الرفع</h3><button class="btn sm" id="tfAdd">ملف جديد</button></div>'+
    '<p class="hint">تحدد الملف لكورس أو طالب من طلابك، أو لكل طلابك.</p>'+
    (list.length?list.map(function(f){
      return '<div class="panel" style="box-shadow:none;border:1px solid var(--line)"><div class="toolbar"><b style="margin:0">'+esc(f.title)+'</b><span class="pill mut">'+esc(TYPE[f.media_type]||f.media_type)+'</span><span class="hint">'+arCount(Number(f.students)||0,'طالب')+'</span><button class="btn sm ghost" data-tedit="'+esc(f.id)+'">تعديل</button><button class="btn sm danger" data-tdel="'+esc(f.id)+'">حذف</button></div><div class="hint" style="word-break:break-all">'+esc(f.url)+'</div></div>';
    }).join(''):'<div class="empty"><div class="ic">📎</div><p>لا ملفات بعد.</p></div>')+'</div>';
    view.querySelector('#tfAdd').onclick=function(){ form(null); };
    view.querySelectorAll('[data-tedit]').forEach(function(b){ b.onclick=function(){ form(list.filter(function(x){return x.id===b.getAttribute('data-tedit');})[0]); }; });
    view.querySelectorAll('[data-tdel]').forEach(function(b){ b.onclick=function(){
      confirmAction('حذف الملف وكل توجيهاته؟', async function(){
        var res=await api('/api/teacher/files/'+encodeURIComponent(b.getAttribute('data-tdel')),'DELETE',{});
        if(!res.ok){ toast(res.error||'تعذر الحذف',false); return; }
        toast('تم حذف الملف'); draw();
      });
    }; });
  }
  function form(f){
    var cur=f?((f.targets||[]).map(function(t){ return {target_type:t.target_type,target_id:t.target_id}; })):[];
    modal(f?'تعديل ملف':'ملف جديد','<form id="tfF"><label>العنوان</label><input name="title" value="'+esc(f?f.title:'')+'" required><label>الرابط</label><input name="url" value="'+esc(f?f.url:'')+'" placeholder="https://..." required><label>الوصف</label><input name="description" value="'+esc(f?f.description||'':'')+'"><label>النوع</label><select name="media_type">'+Object.keys(TYPE).map(function(k){return '<option value="'+k+'"'+((f&&f.media_type===k)?' selected':'')+'>'+esc(TYPE[k])+'</option>';}).join('')+'</select>'+
    '<div id="tTg" class="chips"></div>'+
    '<label>كورس</label><div class="row"><select id="tgC">'+opts(courses,'title')+'</select><button class="btn sm" type="button" data-add="course">إضافة</button></div>'+
    '<label>طالب</label><div class="row"><select id="tgS">'+opts(students,'full_name')+'</select><button class="btn sm" type="button" data-add="student">إضافة</button></div>'+
    '<div class="row"><button class="btn" type="button" id="tgAll">كل طلابي</button><button class="btn" type="submit">حفظ</button><button class="btn ghost" type="button" id="tfC">إلغاء</button></div></form>',function(m){
      function drawTg(){
        m.querySelector('#tTg').innerHTML=cur.length?cur.map(function(a,i){ var label=a.target_type==='teacher'?'كل طلابي':(a.target_type==='course'?'كورس':(a.target_type==='student'?'طالب':'جمهور')); return '<span class="pill">'+esc(label)+' <button class="btn sm ghost" type="button" data-del="'+i+'">×</button></span>'; }).join(''):'<span class="pill mut">لا جمهور محدد</span>';
        m.querySelectorAll('[data-del]').forEach(function(b){ b.onclick=function(){ cur.splice(Number(b.getAttribute('data-del')),1); drawTg(); }; });
      }
      drawTg();
      m.querySelectorAll('[data-add]').forEach(function(b){ b.onclick=function(){
        var t=b.getAttribute('data-add'); var sel=t==='course'?'#tgC':'#tgS'; var v=m.querySelector(sel).value; if(!v) return;
        if(!cur.some(function(x){return x.target_type===t&&x.target_id===v;})) cur.push({target_type:t,target_id:v});
        drawTg();
      }; });
      m.querySelector('#tgAll').onclick=function(){ cur=[{target_type:'teacher',target_id:P.user.id}]; drawTg(); };
      m.querySelector('#tfC').onclick=function(){ close(); };
      m.querySelector('#tfF').onsubmit=async function(e){
        e.preventDefault();
        var b=new FormData(this); var body={title:b.get('title'),url:b.get('url'),description:b.get('description'),media_type:b.get('media_type'),targets:cur};
        var res=f?await api('/api/teacher/files/'+encodeURIComponent(f.id),'PATCH',body):await api('/api/teacher/files','POST',body);
        if(!res.ok){ toast(res.error||'تعذر الحفظ',false); return; }
        close(); toast('حُفظ الملف'); draw();
      };
    });
  }
  await draw();
};
})();
`;
const HERO_WEBP_B64 = 'UklGRoznAQBXRUJQVlA4WAoAAAAgAAAArwQAHwMASUNDUBgCAAAAAAIYAAAAAAIQAABtbnRyUkdCIFhZWiAAAAAAAAAAAAAAAABhY3NwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAQAA9tYAAQAAAADTLQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAlkZXNjAAAA8AAAAHRyWFlaAAABZAAAABRnWFlaAAABeAAAABRiWFlaAAABjAAAABRyVFJDAAABoAAAAChnVFJDAAABoAAAAChiVFJDAAABoAAAACh3dHB0AAAByAAAABRjcHJ0AAAB3AAAADxtbHVjAAAAAAAAAAEAAAAMZW5VUwAAAFgAAAAcAHMAUgBHAEIAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAFhZWiAAAAAAAABvogAAOPUAAAOQWFlaIAAAAAAAAGKZAAC3hQAAGNpYWVogAAAAAAAAJKAAAA+EAAC2z3BhcmEAAAAAAAQAAAACZmYAAPKnAAANWQAAE9AAAApbAAAAAAAAAABYWVogAAAAAAAA9tYAAQAAAADTLW1sdWMAAAAAAAAAAQAAAAxlblVTAAAAIAAAABwARwBvAG8AZwBsAGUAIABJAG4AYwAuACAAMgAwADEANlZQOCBO5QEAkCYHnQEqsAQgAz5hKpJGpCIqqadS/BlQDAlNwVHm6HRyoC58/3HlKs1Bdodq8XPuT5rwdvUv9H7AHho9+mgV5eOaJSR/7no+THDi/wf9Lqw4/+Gf0v9B+8n+Y97jkPve+N/g/8t/zP8f+6/3ffze+n4L/l+Z16z/Lf+X/Of639v/l9/zf/f/uP938S/6J/qP/T/rf38+hP+h/3X/tf5X/Q/Cn/y/u17//8Z/3vVR/X/9t/9f9v+//y2/9n9tv+78bf7H/0v2//2nyMf1H/Q//D16v//7xn+l/8P//9y7+v/8H/+e0L/6/3b/8/zDf2b/qfur/y/ev//H7qfAB///bg4OD/Zfkl72Pk/9N/tP8v+4P+G9T/O98V/h/85/xf8T/9v959yP73/uebH4H/R/8/+89UP53+WP2f+L/0v/V/zn71/Q//j/OL/Wevv6D/M/+T/T/l58iP5J/RP9L/ff3B/wP71fYr+d+2vmDb5/zv/N/rPYv94PuH+7/xv+m/8f+a+Kf8L/m/472P/cv9R/yv8l+Un2D/zz+sf7X/A/vV/kf///2/jM8kv8p/0P/J/wPgF/nP95/7f+G/0/7dfK7/2/6z/e/uL74Pqj/0/6j/d/uB9h/83/t//R/xn+i/+/+q////5++H///+P4W/vF//P/f8On7r////xno4FskJ4VBWmoOFIHSL17fLs49fD5pkB0m7eXYnvbW4kDsq/9UuoQMWH/dLez7qdKqKg0DygUbojOyed7Xc9ATC5AuaI7lyna94tJ8niK70yWId9Y87xbZKJxNAS5Ztd7C4RDTx0TaU7Bjmg2mgyLnpWPea3OmTbHIvH67+ixqKWqWTmy9wEnsd4lB11Y9pZPscvf9019DxDe2Ic3zr43v8W5y/xEludF6vI491MmBTNoHs0/XI58IgtCU3VGjVGmTiZTTYlhsnyt/+XpAJIcfB/0nVroyseMYuyspnNLgrK539x82g6AdA/mCwtrZ29ZUFMvrw/94W/da7+je//+Zc8KvzxeGPAFhFR5cYRuoDmbKMJ22uIdRSK9w61bCsraN3Gf9PQT0SgF1Ol4aegOZDFD3Xr/AQCurp/y1XS/AIJlfLlIV8tOWgBGj4m8aTVCemK1CK76X/yShqF7CKD9WlL+aU0QuQ6heYGvzlbJ3OYR1O1Koe/UEGw3P32tOFQJYbCyOf3p2rR6vKfCJ+cGqKD82tcH0bxcOIarQMMYbLOuiBmLVnrIT700Vxg2CUyZhu91oP+ozbPHsOkVACRXR8q/fIGPZP0d/61+ZTma7QEc8zmF//9g2Dfh2uaAxJKURlsGo2cUkk5mEQPuZ/8FCBpVz/CGQ/ds/ByFUnJ+CW1+nEtSwWZNNXw8tzuuGwvdjowRa+Rdsgq7duJzhdLGN/1tRqUkuZIprwC3DZKyAK+rYYKCzfNzhLF+Cm/sB0KL8YfZN4ppXL3jh65sAToBmkk/4xudK+FG6KZPz5l/W/kbStUEXca6JXFg8p4Az4SentPckR+5qjfnIPPfsUNs6JdNyUROfJgcRPpmPW51CmRC5S+DWOtGIoKFSt7oJOW07gbD1cKgJJWfx19ajFK5/oy7ervDRA6Fg7Iem4BwXHuAvNyhQ2OajNnpC+OBqXE48wJHNiBRUxgqUiLcn8jCKuGYl+Vi9q597rgZPGvTLjzhoOK7XvlS3CQa0g2srwHgKALX07nwxSjOr+dNQNYSKAdMF951HU2L3AYKHaaYXYo2BkijgivAHwlE2pX4JggGc/rk/KVf+eMXhZQo257pz1n6ye7eewAvNSHhaU/BoJP+v32VJL7uGxjL4vffSGwWFcuNDBHUfnzDjgGO61gePewo/Iwic7ln2D8WxSvjM6CGk8gfGIPpdB2cmSBFrTnfV9SRX8vp9aOBYRSvLdapxdDbv9aJPxjNONUjjH/Gx/7N8M2alDwARDQdtjG8CB4+MWxbaPQ7+ZuF4CQxV8ueg7paGT5kyONup/FKqYi89dmGIizAEDfdol9/pbX6Vu877QPq24D8uy2rkKyintmJaRqRpzy7oSm4069y4l9+5SVgR7UH+fP1Hg4Pvz9t7ThkOvgpIXQVtYxz8axoY7s8llTLEtEvL58/AZVJ4LszAyPVjC7o4zsdEczavEEBKd4bhH6Jhjd3SA2ocQE9KrSzhC0ZQQKxWAfnnaSQAIonr77tLUU4XMaUNc4P6T0Ddp5/KqGcuVuInysuCDEfQZtF6eBlNiLRTUKrN+Uwl2gG5UgtescCHIu4kW0lNm3DCHXKTbWANbibWg7f9kAduMOYkXnUih6wMNbvamOIjlMHev0hTU6yZxtRxqeX4RRRL2wXInzKwaNVwdMBuiny36hDZr+UDzJkxJPyY6OT+TJlvQcgsj0U0hVgo8X6q7qTqBm74WBRMeptzsxcebXi5vgdZySlY150uu0SIOGKbt29mHdnZ0hB9LCSUGCZIgkAO/x0mk+hKw29tr5TTzGtuDlqSo7lhvD4Vh6MlYmMHsRw/H5419L7fJcNIwt6ltEvezPEb86f0xm4l2ThdW3DT2DLre0BrVp0Uz7L0aODAsZEJSeLRByVBI4rFfl442HyHFPigB67UERmHMw499KB1W1AA/0ViHbdMgVLttOwGdY17WqKEruTdohbR9kqHsQJIIBuB/HjwTeULLqCk2o1b+JbwYN8FUHAwoaQcgwgVVeZGXSoi69KEUaBYrcszDc1tA5Hk4WU4NROYn1YcwQbiO+pr+FwkTnYqaaq95bBflV+nNImUInznoRzMMHSpmUoyMBdQps0q3845uCNU++XGMVtvRRxp6uaJDgRjI092YKKzZnlMfQSAsXVthp4G14w43V0HULCYC8hVWCYF5SRQMZkgjysUOJ//dLdZIX3+41S4BH9oGiKYPXUhT3D0I9FjD/s9WwZIwBajtIH9mZNke0/50UxGazDFur7O1iZA8s+hSG852OeXuo9lc+yrAaST8eJA1qJJvS0pMnuSH+Vf/4A+jj7Chkl4Ii4BIeLR7nDiULn2R1gWuUKN+yzz4Z2/9IwANFVVDsq1ZQUuejeZxCjD8g/4pSuqwY9PH7jH3FbT7sPoT0cfphbwPC/Nbw5/GkvcoRQ+/vKw5rwJLVN5F0mGKSF5ahOyZKrZvLU404J4CRvIqfTjnLm+PGaCd3ySnkVbevtCcUpCCL3zPssqWk8hktnQalCyLUXH2Vx4PWe5OqhpdNYxnJTQoanKuka+39JBCXagUPFb0GxLMZ4CLmk1STfCO5qX4cgrEl43oHhOM6fWVbcBXXROsXd18x3dOEqUJvAV5Pnt2gkzKWHgCPbWl9NAX7EGIRvUZznF+nNHP5r+d++f4GGeuxjdLFlKZIruEiR5/Ueh9gI+lS10Xgs364kw+jpgC8pBscQt66nz6VukYbtriyQ6Q1o+qVc7yrbVX103DxPKTWpWXoV7VJYsaoNnWeZD/u2fjoKFKCthdiuC552wZl+Je3ufSQ2UCT8qj/jtgfhH6SwWa1WTvDUv3r4kx/9li8cyO1NRVCQWmC6EsoakkvwgQaBvM3SOF0tZ3HtJP+QhfounBmEYSc/jETg7pSKQSORQyQsQgEmHmi9M5VJvOI78k7f9mFetO+aCNioBvkQd/PsfbVEt4lGg5dXFqkeDDUE+C96s+o2vagn9Fl7u8lbi/ykP2d9UM3U4xflKPzCWnPPdh63q/KooxBXXihKg9BDZ8Fal0mDt2NJRIMC8MH9cilkxoDxYiNe6iWYayeqUlUN13Ka/LROgreL5LUbZ1vlSprGHF2GJAjlqqxafDr1KjgccMXHyDoO+rbrtpIIUk6cktzkl2oIOgVehP5PxcxIJw5Ra1kvm29NpE7boUZ4k1lf5tFVi2ENgp4wc6AcSfWkWBf5/wq12FGsTZKJQm/OPvaF8nItEpui4rof6zzhUB0JP+SkyNlXqhQaDQ903uN/RaqtnWG3p/QmAy7KAByjChuXlphsUuZTGGmSE+bzGcouhxIBXWVRNe5esrXpwFhQQs/5FOEWPvuc/5Z8VbZ0APa/WYyhgzOoBNEB8LaH6xqHkd1buAr0wPoAhAgNSFyqpLs9OFZJ9P66J/3WD18lD/715jreCW1yN74AZmoIj77dNprq2lZEG5kJtj43uWs6tphoOz7urlHohefV6fWgduT3NUPhXb+K9PMlFJnTreHaKDOd/cj4j9aCf//1Siv3qWueeaX2Kb36QBvUSV7tPgtjc0kbaHV960V8W6qSNPPKbDU7JZU2vz/z61tMliGXc3An1fX16/i61IRFUFxqYax7lbbuQ+zXzz/9O0gGipO4UVY6XUmasYPbaYgcDFpgfe4jhIo2VSTivJzov0Ak1vl17pJq4McFfDJlHjz+fYEgbvVsOAsF2rIpaRNe6axSXLzuxuBIFt4JURroCnqHohWDqtoh+qrP/fIPaaUap1iHUNYsc2tCKmLoEq0Q8YItlPTL2SC88G3NjhAOlv1vJFRgzYJcopC3s0At/0TBV+G2JfzZPOmMs98TzXc+P0r5Lj6vbE8JFIzPzD2utRWtgmNVkoU+rOO8BZ6t85U1XrwQG9+YuW/NKOjyE+JhLzQfe/qQB3oXIWNvToTDYsCV2zYtW1f6cxQDKHYsb0NdqT5gu74CVF5KkrsDGtxPLh/gTx0/FYHt4fPtrW5So6KBB2Nl5RSNTecM7LNhCNcdwI3B1/7lgAmVfJMWpEYaCX9t8kRXddgSmhSs3xgwGcOggI0daZDRfFI4DCDN+6Olujs4jLO4mR44VgdRL/94LlFJ0IPtFh0N7J9zLcFmCh8rPc2MbB3ESqQhRQDSRhVePn2ADa1EuOrsoXfX8XSVbT3HFNupgFk7CczJ1kNZ0wDnLT1vrHHqQEjIZod1eqR/dnLXSnBCdZoRXJkmsGpQISLoi7hbU/5OrxmoTeXa7declu1W/HYtcnqLub2LQjMK11Mg0vsq1XymKMM2I+gAXB4SqOJcvi/YoLDbBi+w0VEpReV9rO0uhuTgpgGC89v9oP/T9AkIHQEuwTNucHkciKXR7W3qm6h48CTzxlzdLj/6eIN4HmLM5ruLtQR/OZAEec2NLE/LaQutrxMCz5goAMOIxv4xHywkHr7s+y0bZklBk7nIUuJCZm8Mp0ydecS+h4nqacWGH7VvW+A57NfiUNG61M9JGYiJlgnl4rWfYaZ+GUWrUrsbGlT+ueuvqnKlyE47Q5lJx9jbD5J2XE8kVteuLQTPhll1GVioVk5CFYjx31VV7SepWsTEBZmoDk4wGQhqN5em+GgP0V8I+NsB+Ppd6PLQ1k8JH9m88pWmZEsgUiXSC6JOHdTzCb0mmr1Ovlnvb5IMdyKBIpl+jpIi9PbSmR0/CrNlS4baBY58sKes4vqyXkETDwS5wqWZlCgVJOUwZtZKIrX/p20Ka5/KIAi/ncbSUXr1u4gWgLMObU2rb7+fV2PGKQG1ERIqPYPANjkFfVRw0utqHS/INd6Cu9JDwh8wJfdgeDy1E8reWfGk25/URiPhnmv3zXseKh213Hb9obTluJOL3J5ZVN0KIkeelOBcrMMFeH1QqQu0L7J9TlIj/5QbeASWIw16wV+ja5Om8Buc76XS4SF10vHZlK+5IIfdCgFiRk7Bzs8UXtU5q42u69gSBGmo7sR9DLvwyS7anXygagGeud9uMUF/IFnqZ9wZZl5NZ3+u9t4p6BdV+fSw5KLuLqBvj/IwUTdbeVUbAiQ+w8cbats65w3QKenUqiW51qOZ1wkF/F4MS0yBs8fuwhx5iq2+IvBXJFgedT43KXLF5sXD3GG1RSXcGeCp0t08Oo99AESeC/ndqWbQVVWEPkie89WxOpKbGxyuMAs5opItHselk355F4XVTeiEC64+7AUMt40SbTvGCgR97gxWXW9RVD4qbP5Vz/XVODYxid/fSnMo2PAwT9EIhcIG2RV/NLwWy3eZwuSszO2UhzSCXaO+4Cu3KJk6I601R+Wk3MgspQx0TPz90EZ6DE1bJyg3yP4o0v5oMOcx5kSBT4RRU4KdSVc9Jd5LAXgd6z5M2pLtr9S9W248LUnCvE5WOGOIef46G6yqgLu588xOJcHuHNbpnKITmZsg5gXH0o+c2uQFiQIEFGycBZKVctgHZ5nO4TMY8I3QgJCP/BEeb14WH7O5gFMvvMat0TiCL3cC8H0zBv/2TLyT8/4zsz6QZeAmxp/F2Qde/uLyHqu9LV0zfE+P72cjuxSrJxAov+qSvTeF0HLaWXMHWNd81ZWbXpdvjMHKLGY56STNB+ClT2gEdhWtwFw0FRB/LvEjjOUv36LemVE8PQj/xjldUQ4SMUqz4qWJcP1tyEveuTcbriYnjCLG1tN1wQbtuHOM5iuZrL5GSywWZ6EUL0DfarGvptkWmr4Lq6mWCD1c4M7qwW5pZQFXbymAELxhrgGBS4H/Wn5VQ5s5bZmVy7acpbNjdLZTVUI/OrudUA5DTFkjN+Hj9nfzn1+R/41aoO9GyewTWX5QC1+e1huzg8gnglQLgv5+Dum+W2Od0wLBqM13jupj3GDRn7z3FW/UMWLznhebEJgVBMFthKT4TcRCfQ96BZLeXNoon8+AZ7GpM85ErST0kPohO3wQUCowWfr1CJDMgjDYI2Z5i2Vj/eU+VNWD9VCk7b4pYvL18Wot2CmGpYByPJrMAyQvRmdl3ZAVbx8JGOZl5QcLZEBhhnWBu7TtBljSqVCmcaVs19KdAv8swnPI3yQIm9A72L4mtMZs6HdpKzrAKtnEtRGKlVg9KmU1hYf6bJ1QDU6QvOekjZ5QrLcisga4R5GI39brBb5OTLm3qRXqz5xgyDVXt3nvMKBvY5+xTotzhqz+3n+Kp+vbu56WYJo6NuhiaT2/XH1r5GLqK3ywpB/99I/rteoOBzMCc87dH5ABkXGpkfFt+flRMROEhzP6MXQz+lTt2KDEUukn3jXFg8xN139bP/X5hC52DycnvxbQscKOMaGV24xmV3QQYB5NJTcdXFrGtpnLlhyz47np5B9kRYLS08CmBmyFuKf5dNkigTOuiyar/7r/b3BvPBmR/DKg96vD/NVStW2BtxBWujONVuLe+nWr8z4E+ELnJhR2CpAYnWVM3UPn+6N/UcIKBZ85dW4hEyxA0d9wR5LzlzV7yfMpQD1gzj+7fm/ao46NLLayIGJyq2jFAX75g15ydiPNbGt7i8RA9f8Q2B7wXhSKL3j7GIhRB4UUMIwirKlYoqVm9PiGmywx5Daif2NIrpm+j4GaPCwUo+NK5uQYbeYnjY0/TH93Yq41OKfgDT/9y/6wOQA9gFCg9KIqhOILAoHaM8KwY60qcsRlSbn2kec3qsB/CICkhCX0EP5xfh7BYAjrr/DOEhEyOKIFWHf9ik5pDl7+m/BFRWmythYiq3Rau5WdvH56lu6s+ZNxBvO4o8kDfDqPXxDAQWGCpKbKfynwf6XakKXuOxm6wW7jU0TlXMahfLNQWS+Aimg6XltVem2D2zhZCWWkUYNaPez7JLkl3MmgIZHUKGTwfrN28zClRsHg8p741xt1Vh8bA6EBTse2q39TVtzAbbfllsvzkdNtkIsU4jhP4CsPU/VlR2Pdl3MOgUQPx7A6too5OkjnVdKLrWaZ2H4CDQs51xcp0g306GzICq/AfF7XjTOxVui5g6gAW7I5CE/WRowVk+m5pY7K2M5jfndY9dxSXkWgFwivQuD1K+bQEzZYVx3452CVh6061QDXMhhLUKxsNTlyedXRAIKjZplHsvpa1HkSXu4LfX5WvB1kauWDqJ8+9vjraQ/6H8CjSgwSpvpyc9HgSxACCgwqmybCM5lWvdT6lInbnCztT4A9YABICwyPYNDJLlKp9FrL5xxDJnkm2pDVGn3NwcJiIn8fwjXPTjY+RMngWvYl4LKMEvY41bDN9RjZGaBSpnXzTTbDe0XkORHIUWI7UONNbgn/4jEVpnfFysc+xnplrZbFglRVI1GoM/xxmhx9tCTwa6qUqrTrHMu/qJF7TkN/U7repkRO4z7y76V5hiJ0rYUjZM9GhphlHOlTzOLcwLC9s9rn+Pw3hG8AEo+LPdD0BLNJi1bJ3wjRfbxldqTL/f9CfcV0A53YX6hIHizQdk8/UUlFdxGphnFU6iPXxLR4F+i7DWtJYS2a5OGNdRkeE4jfHg2NWcVUP6VpuTn1RQ/w2su/85bDiMn3s77dYN9B7doxzIzck5JAlzpRMIcFJ4fnDlq/7V2OGftVKFm04NfLEM/lBkWuHBjtI3D8kMsOYcrEMFXAxUnnkxg07EeBHYiXCmOuNmIX0xjhgLHjbxxU2Zwr/6ggP8ZJyYNqY+mcd0STs49JlLbFsEjUT6MVpJ0jd5O9lWkuvPDBLJEMGttOmPH8T3mbDSgrXS9Wci8T+87HDGEtAqY7tCd2WmmX9LaGxaBb9Bw90IGSiAztt2rVJzTDvmeGlzpZzhCFMRzh02Gr/nyzwDzgSDhcWHnvmWMDiOSkJ8AaLnHie9dy0Gjo0NL1qd21YWviZ2Wi9UIWIBPxL5pWmqwMO0HTUi2Szd9einZNp/iDUCfYmn9sQ4hRrwwinDxRU3ndA2zOG7qyQSk6MyWTZvEd7HPc7+loNyIh8qgC7pCt9dSW70H9dhumL+z7bDWg6b2iiYSDi8Rsh4bAhmEULMU0zVzc3ZfDq41CZMYBYUfnNE4HWMBicB46rBnjuxUk3U1bFYIYB6p3y4cIBL+jsSlJ03zJlJXz/UoNldGcsw00ZBHXq3e7zzL9jyUtkxugg9GrvYwqZF4GHMpNeXEMWgXPaPTWyovMZtjs4IWHB4yOHS8vWpn6EspOGbTRaHiCYfGOICXR1RGgojAC99WlVG+yNXw0NfBwudo9qrlZXTNcd2dUUACTicqEfzvdTx2MCxXwPeNlVcJ1+d0Wsnb+oGWsa/7MtiWG56lDjutTxnZmb86QyLzz1nNrgWGE/apvM+LbhBwqgL+dlJ7cRPMZVsQacEd369KfZ0Tt5DjlO12HoQZdyoWVtXFzmM02H+YIrhy0MlSp57cfIvZol2+d6967eX5ZH8DQJk/Yx9+su3XLu/U/AVBA7Gdv279cipLUdtdLK88d7+i/bXX+MdaWzrcmi33+qvxuUWJzeHUeYV2exzqkKzi+zMIlyZf7yDDae1JgGf5S/8vilRLEhlWL5KRk2oFJE+tgj3Mg2Ak4Vr1ZR5rFiFh2guFxeay/TlurTH0xjfRtyAt3L6FXpk7heZKonVKCXYlJaXrXMnERIXsJV46Mzyx+VCzTpi/uzbYGsOhFYhWAx4UUAE8lbnyjXLdC7oF426RqFxbFbgTb3/i9r5W032Y4VS3QybFAVzqMzRiGCTzRN+TdeyzIj5YXhcTephe3IXIufR0hZkW8biMvWmGbgjkif6V8jL32IFthDhBzdem7Ug7U8VIdHLKy2YcQAPv5fAEv5lYFTph9+p9Du+YcWsgYiOB2CVnpF90xKo0uMIY991f988HgRmj9PsqD3xVoV7VWf3VOJxYmy6cPBFHD9j55WR7swSxKn6QCbw97KfH5qOMJ3aaO2HBGjq7irgiMhPRkltjMYX8xy1WtfB/JnAc58IoqFAI8tRztbSnDZq1X+nNHziaysLQu+Rvd4WQgBeAakl0f0GPOzUDTpuQJQ8+g4pbXnHnNkgR5rgDiZCIjwwd/CKJc2GJdkHTktWc+9K3A9ZfzuWrbOmwiNSJf9kUL5UemsTaDbt06nuwAznsSFJAXhATXgsOrgvuaI1/0PXuZ8qapGb7g4aThpdGb/3v/Hec1qzOYzgxxlManW8pzAWQH1iNk2eTXZXC3VjhDDchX9rRZe23RGwaihnx7oYyyeAOP6Kyfq0Tgf/a8ZCvD2ESZpEunks8mqPpOGsBNZCfS2cKo81lodmtmd/s3kLak2dWAfSI7ga80N2wNq9IayfQ0zY6rKdObJqzNINrPLWaur+NR/IyKaLP3qi5RA8DWdHd0XOksudr6kB0RrgqSxzbz+pVsY+ZnV6q7urPOzicUjulPVhoNCAZMWflPecEfsyXll4I093mYJOXHzEEuBeD9KK9NNyxvVfywjRjsTOS+LHSIgNfnazQ8hjw77uXR3Enqi8bKN+DTV8M7RJs6GrkBlh5/FswIljxUNh7mWkovqtvoyMBzkNfjqBl1W2WWe9/237WbGRR+fQn0zjk7xbJ7KTc1HwpVXOrGXgNqPeOuR9SyGnkpwtLqNjs9OtPXAMXbawdfAulJya784ZNp2539VSSm4W7dcEzrrPFFPhkdH24QGZ1/4zD7euttZ1xh1UjLjTPjgiK1Z1X81T06Q6iRIopJn+Stqv/6ju8dxaFBMD+4AWJ3nE+GsHeCwkoZVZSjvTvD8ZQko/PG2KUHiET+tv3FuSwMxG/qa9xgDy+UBcLwKIbrzyzNcN+M+tzTzXUP/nja1cMOTCZp3HkTnOWHEYoW2tG8oEi5PcdDu74WOi/QrQYPLv21jUN/iRMJDHBx3PdNi3cgzh70nbFpfcOTmYztO/NYIi6T+vB5FqmKaZ8gfwnYJy8G/35LHeDmcoqBSHY8xoL02FrfT30i/CeAdkiFQeVPAhszT/veuTVhNb3t0wIa43PeNtsaGjpgK3bF40qTS1+W7YkSg76bxd3b0/QJy0RzUDSvoa65BI0nhbN+ikIwOfL0pOb6T5zO2Ag5t/+Y3nAyGRvsa0/Lfk89GcDSyv5CxFRG3SXCdHpPJlpfrJHpTGVQ8L/ArsBStA/TaIntmg6Z+uiOy7+zz+C8+rdnFK4VsXEUgomVPvu8MRpgm0nsCiyJmT+B57VCXwe8HODOJWPuAWxb9gNxR845nkvD5VrtHuoWPCM2vQw7iswWKIpwkMhKsqiNT42Qc3atdtvsuIr/4vUYzUO3q4/CM6aa+TPN7KWX7anqWJRhlswQUZHDS1TB2MX8WHTsdi4V5t+c62bJpr9ohdEFXX98G7l1DrTb5K9wId/zAZ29srBXHYZ/9J9xIitPuVC9/vpdgcqTmDIXypI/puZ6QP3Rw4VlqPvPE12BuNmB0aSk+/zOYg9UwaGgTIK94lM4TqhrabVBGSE8JoOlgsTRrR8FuAHauv3KPHGQ1Yhj/0CQ+UH11FRpYe4t3PCWsfNXB7jzrntLIiB+Xm7BRC+GuwBtcatiPqP5Qq7wu5U3aH/QWtWt9Mur5lFzpYdfmlMb8buUU3AwA4H5gubgq9lB3DFX6qtbd5hbFJc3g+tqJ1WRsVerUuOvJCNU4kPz+r/4Jsw7guC5+2Cw7j4e5Lo5wAFdW+v2ZKHFyK6i1z9UqS6oSQjftiz/H3w515AB5cfb4KHSoFzSpCZovVvoiJv3gBphYFasrjAZSG/7CYR4KfQgVrv6TrqjlZpqOhhscnO1bChqSiliNorH+nLXTwRIS7RGS6zSB23Bp6P1v82iz38tLJjrnl+y6knaKJs+xW5W+j8mu8Gu9zgBnamHdr2eR5aMVT5wa1NYiOXItQ/SbZep/xLAOrSwCeqxSQ0y+qHWT/nC/F1CDhTShbFptJbOgpORwszyzHbgtTRpoO2PX3u79AOif3rotSYj5PxwFIEpPJcg8Jekhi0bJ+OCFDSEKJNJ0nL+VmF1+rFWxMYibhLlLg/yJxgQk0YTk6/xS1KE2H4iy84ZrXXAiMyjX+pXYzxm6R8UR7wsiaFebaKkNy8RaaXjp9jddfNQ0HEzxpnQYV0OkqU3+BQFLYXzaYMFCQK4gJXywes3Qp0g4wLvIdOCKSvHoPchBPimI8ZkIvo/0+lFdFXonQkkb8Hwr5rOjhH+P6FF429VG5sxY3/lXDM/GymUtWiv2Fo8XcbHvsDtg05gvmuz+EhnpwFaFIneSO9ryXIgyz3mnfs1bToCBmpuw3IsMGX50AUhI6bJsdRZaWrEhfY/qynZQ8QNjhlRcvNw5hgx7CRBp82fzOjSnHRIJnCr7eOsPvbv3/cvFvMBAasJlbx8e49ZXDgngepPdj1OWtuokIsTk+0pL0rTd8aGL+rX6/OqrBwFrsmpdXiW40rgNNkmjjZTGObaxwJoXWoyLBTryV1LRIXSVOpOn1bSuAwsTD5Y5oGVtNQq9aGw08MRXVpPTtzL0mfPZGYK2Ks6pjqQSskz/44kqAJyvAmp3F0I4mcjbfW/GVz5OPLqZiMVpnRNk48nZ+cpAz+Y91FvFH236nFgA8swnhpfv7NSeum/MrzjRVpzis9MNP/gWJzBNeD/a+ey19+zVx+dbiIVztbt4ttC3dIysspo5vbUoCRpbtpy8PTLTrquc7+r+p5iCpfXeHhjNsDcPIRfB2NiaSV2xsCbsZhqlJ3BNjXXpEzEwqzR/u4arNNV1SWtaSL3Q8E52X7QNqGrYjnKQ8K+TJwjHEf4KRuQfPgS56/bfU/ebK1k0cQD9MS9VBroBT2CUb39iuP4uGYnJ6N5WwEl7JAZF1MlYxsEByyBBDsEGyxY8aS56H39eCQFVBcwWnz6d6W7Guw6BqQ55qWwTTPZMMudzvpMELVf195lzC0YAvIUR3ixfZew4diT9wi91ZNLJVH4ZDqN3kcXr4jwi0AtsfmtA8sV2IvPQDg4NcGZj9qNMzGRWIXJQtsCOxlTCDrmeEFlJe9LHH+St7mExoGWZ9I/Sjo2c1Pxyg/spj5N9gwDRi5dQOayOJRWMqZudDpGVtzVeRI4X+bk5alKdolPKWGZk4bfK09kr8JzKLRwqL8BDgGcIAAJdQyJjSQU5Oc/doeB1bl7+2+TDSrOK3Vl0/V9v/DHX5l5redcx2iHZva5LoO0jdITL0stXvM4K+lf6d/9aCoxzH5amOoXbjDZfUAB+saG1VFIh4GYnYDG9/26+N0VXHah/FAfUu8+hl7sgoMOYfYvbHWk6/0BZLxq6APrHt4x2rKAuCzfgg4R/FsunvNcx5pP3R4u4KHRKvusYGzLl932LU49j0OYLPvmceEIxRna1L4CdAOPFWfn4bOh4HPchm1XScjsVlGeQ+AsPn6RZxsNr6PTGwC1H1mpLJuj/yU5yvSmmU4ltyUel5NQNUOUz7UYpLeqMg0ZyAKb5RYJ6G9y42dpWofG0rcuoxr5HmzWRQS3FFHcWVNJ16xaR3QV55AhbXxPMPKUuo/Vlb1IY9sfTVKwNOzEp4N175QYcrk04dKKV5L+BX3XwuB6WnN/U/qfr4/4oNZU6gXlK/R3466wT/+0Nu3FRYT5UYsy4/QCDTA66DL9LhC8ygKwUH5ZZq/nGRjoniumMHYrUxqnN1J64MaAiz2U6Lzeip9o/gbRsmV3zpqfQ8El3C9BTE6o8SXA2MG7x7bRcFGXJ3KmtJ3K6qWkpLA/H89MQV6oJTRK3COC6aH5YVz27SkWSpfI/h93M1m2nJ4OW0Dd152vUPzb6Kgn4/PQXf2c5M2gMXhxOJbj/e5FhKX2wvT+lfTpTs6Hd2Mt3UOTLgrxbhPtCO3dIHdoRQV6RiWJ8RPzsm28lrYCroJ2Vz8lmYdAAAlTjemOsnNnZYNIjqvmqKBftYK/L2dBLGsxUlUOtg39tzP+1fLReN9tqK1+TewUgKbT9uERF0KNeaFZCHEOaIjVyH4w2+NZzZZlxlAXmsfOcWs4fEnKmsBgO01faiEmrCp4IXBTb/NWQF5lbu03P87SI77W8A+2OBW6cK+UsxUNYGWgsfEGM5y+AKNni2y4YF18REPzKUYti2lKZtOXInePOoW+biuRT/sbYPkte0K93hsQaoiC39wvYh7WyL6XaA41wtdPHL2kOmsZr1GBC5qVss7KdZutegvLqDZrhyd144zlSZViQq+JsqynJG1fWHBfsP2gjedg/BFFkAOiXOHWuk020kS4LgDA2bpFlvsfEtO0DR7Vv8CWj6/0iW9k6A01naEBMZY6Nk77/r/XGnRZZFGsuOGGdpi4SK/7btRHBwsH/lSe8QRIO6glR6n65v0RnT6RmyYorCXcJs9W9GYNrH6VcWKPX4hpPKeRHmMX9efT1TPUDFuE+2CQDF7oVMUcscNN7tqOaSo0+WLsrzU6xgyPOKdrlm0TZq5uaquUdgrL2Fih9rz4/9xhcJmNEG1Q/YT0BgCY2XIHBuPacZ17erX+7mN9V1EEXveO4UftsZlLCe+aA9Y8ugENSEsj+UDljjzhjEhh+XhsvstgFWH0W7d6Ns2J2N0av4nuaV4IOoyPK6PvFEGifOqiFtLDIew5kcmbNhd+D9sYb8gIXqOTNw1u6+84xqp7E6VkGAbwsecKsB7qBm8i7mzOgMKVHCbi7DHGXe3/L/ht+gDjMTHpd5g3q24xsxVbbhtV3c0/330uVGUuEAcQw8Bxj43DNuyr+drwHErMFrs8Xssx/dVceM3aoKuFOJ2lPtCXvIit6W0AdXafw6x4lg1+lSGkQSS0yPxH//DTWMmjpUxkcPPfUoXc3u0Xz4qX9zNMNOVouHZqJnmXaS4sJF4rb+prrvNy3FDqFIBN+9cuqiyTp8AZs5SVV9rOCJbBO0R/7AUR0naJZbFSjRKsKso+VLC65my2sIOne9AtwWDf87+9SXVcqGVNJWYjsHHsoArEisjC4rtqFi3fHY3IT/hj/N7R0P1TOXRkmlyS7Yuyl6OdbnFkksRNJHmp5w/2AOMqCefnLR0SE7Y92dyJRT6OlJuxIf/ccOZ0VsOrslQYEipDQEaEjWLfoI7Fwk/LDWiAI5uNN64YlvNNreI1ZzlYH0sATQPWl5Pe0Ff1JSWbfoZoT60ei+RP0RWRORG4kxH6LQXEZvQ4KnT0XCLB+Z8LM2CQ0V2Y04Dn3G57af9TjPhD++ks5Hlh8fi/khF0xUBgaS/7Ru27KgEbJC/y87u3u4h0lsdsjfshO/kOYZtWIlPVGpUBDidFb4hQy5q7/t5sw65vGZS76fN/2rV43SezfNs611FBgEKstMyEWpQRv+ZOEdUybz2fw+EoFXOO6wy7dT7Id4hmS29zZkidvUYD+TfPxOrHBXkgggfwr5U77RC8bkU5kWb3DIpGskgTcTdZKOpN+/ex1IBikqkl61o3hs7ph4RPxBylhFQtlFyDCnWupXPPOoEOkqWZ5h3VY2PdhCVDYAWnyNs2PII49feuH62Q78yxuXSn4fc+g+dHHUr5FuWe2LFoIHM4agHcenaap9PEBrHPrcLpSkB+7S7ei6H8WR+GxJhRcGau+EvqBOvypPoL9hYjOtFjudmGwALOLK4OfEOmOJtJ8pDklQ3EdtM2mF6Ru9Jgtv81yt7sMdaPGOi4NegQBWSOCddQEB/lkcEFDp9dhEkvMv6bzu6IaBoh+H+T1fdW7Go9vMLWibw4FioqBl1pGHdaUS72I+Sj4KDbzHTyzqFzuIQo0A17MXGyXGCqDHlnpTQRL8L+eAlq35t+MOluKdXq3cTW/6Ihu1/0QiLylOiDB8DkEbgsze61HMBsUUFsnSGvU+hUl6bOg65Rf0j+TzvFhZZPg64dnUuXKeZPTXJe5kOL3Ua19tjfGzRkX7Q0UtfvUOjmKHV7nSW5KuAfYRtySqrlpW3CCCrj3uZiM+FmlxTKvnRVtBzKX/XxhrO2GZfuPtr7l4Tf8DgTGc1l6PVCQb1uMk/TACjfNI12z9lcj2Pr56NRcrmRe7hrBjRFzPtsxjeo3u81laXAQY/mxWlsKeg+WRT7oKVhElPHPxP9seuhnaqBLXozvcReWV0EfwXXD2wk6NC21uwM2plTE8qeAKg7K8pcMWvNZEBLjavYzdeUOrvr3cat535khlK0AuyqgyRElWCL5dw4cv+ukEpgSad6qsWEN4wFFS+zzaWVfCX7nYhZ8HCU8K+/No2gga6p4fB/3qtM2f9JnXZTECHyO/oFcfuqQbyIZoT4sGa8FDmZpN3KwozbBxD3nwuocP3sS11CGDBGZr6H2AGSSI2RAoPCOnp97tU6F2hSH+EiDxGlzBD5BkyC0iWYXcttxLIGFcbzUE/Vf3yIkFdnMi5AhzDtNlU5V+kZkMtG31Jx7hixx0Dhz9Ai729hG+JNSQOcqLT2YiwidMDxDBa/L+bq9P0Wa5bYetqDBs3mCgv3TwNuh6qH3glFfMi/oyCyfWUNnHV8HisNGxVwyMTixC+5zZaHYl7oeSjk8nenhJMApEOzEJLIxga/LviWHQ5Eg/6W67ioGnobkNM3xz9DnOZfFguHfi6wTdcyxn8TThoN1L0GxIKMygKCNDrfIT2vGxxGMcqKXBj5WbWOY+RhHv+Zmm3BoDAD5rKmCCwBfoJyyNoQ+Yx8BTKh02Mlom4hgUnKfh/7K4dpO1lyFD7E/3Kl+j/WdPZzFMQsYruUKiVbfcNqtLUI7jDd6uxTynSPDfH8K0m8SHLIpq7nbkCFt8P3+/pQ6gcwCkAl/RpiYynC3cMqkAmaSw+jZCUaFzridUfBRYYKPjcz7jB0RBG8qpDQr7FCNuVygpPVi0TEQKhwsUZGXDXpFjlQkjG9P7TA86lrUfjnFlr9QrlEYwGxFCNCT/V9yRAx2IsmoUQUrHvSJ4HPMWlKvLAC2/eMsS91gXT/nt96BRj/ve8YEcdjUWWqXWTjvpLxp0jPU7Eeim5Gl54s3tf8XRUdfFA9EChhh+KoCBeGtX/oZlGqA3W/TAdgdqmXOUw11PidBwZrL6HWiTme6XpCM5Uqx41IG+6Lr79dD5R2fv3IlnO6sSOef6o+D3YJyegK0aA0f6FdLVNgaKCLlKfXKyW1SKDhw19I3NuY09tWvEIbZr/TRn0QfVld/OhODkrLP2BVyZV2iKL2NZol8ngRO7//NEaobydL5rm/hSyW8vyjtQvCu2zkR/ZRvnmxDJdYdCQVKbvAKNsQihMaAjawRNFgLr2m+7sK/UA9J9s8T5df/nf7xz4fmZmsCq6SmSZuLbFoyVOrqNNXTD0qTqsmVbfoLduXNipjs6MhXks5Gdy3fCmHYUcwMCi3dkpLT/+/6pcf/zIAwmjB1qeDB/EpsYovM1Z3l2+h1/mEYraGiNqCX/mjMzThCPl2C1MqDwg1ZS6L6Ku30gEF0asIxs9NP00QYZfaDbaMgLx/OMa737fvrpg3rMJ5Pzy1dsIwlCUz7EnbYx0Ohyh13ED/IhRUiwahtIfvPAFVnLYNHAAxp7BQBD/HIY93/e3xb2v6Vxd+U7GYIMB/brwztfgV1I4A84U2YfVl/u6c/5lY+8Sogc4bt/0wqBz866Ii3CaEQuZ/rBBldwNnLaqjrz4HvdIsOgJw3E+m2IoCqAnWbRWGDF9fVD0bFhia8THbRhcyXm6GRg2up9wbuatHltJujh4SupszHrA/9bXjweBVdNIy/C34yMAQKr3qSoeZtwT+u4Jv/+nXLrNbbeKUu+xcZuNyANPOUi8ae11njmZfDsoGcDMvzP23TevhWcnF6IPRGNl2DdWP0rB2DqyD6x1v5meq/yDvIw+sdMvpOFqG9VpsAOviATftukMgb7YiEnG0AcaUmxXSJNMucrQjhf2VTen9ln/r1/LLhazoEvI9yrtOp93dQ92bmT0kYzwk97EHNJ1qPg4wVxyhYw8Aso/5iruIN7BCpWXr9dKZXjb6av6AHy3OSVPxbupXObQYFUSl04rh40H9pcVqYr79BL2Gm/xbDHlsM9prT14O5VFmMVUE2EiTi7alBrOiy50j2IJsNVORwdSMUEpJYhKZqxFM3qsh4j7Gea4BsGDgozG7gJoFI3Ugk4fvMjVoAyw5eNqFejAwpH6zeQqZWyE27hUsNhriLeFO5rF/9KTOn88UjsNs7t1wWgOH5mPKxuOXThIssj975fXk4rWDSQwI9oh8kb8CDHL7310lHh27AR4ilWxR/xrimnXnIW9TZMFsOktInskKnLeLEG3/Z+/sgeMb4j7YgLJmZa5LPJXukKCpFyFA2Cu29Py2006fra7GWfZ/iXi3/uqrz+zUjj2zYSInK99hgYJP3a9FmMZtBLm7ThrleVmBByr1X0OwRilPzPWqyZLk7RIPmvt69XQsiTnfdvqFfmfC7Hv/8rjFjcL+/cdHdYhuPA2HzzRM1y79jtJzFLFOJCwCWpd2/4og6xLofg6YMo4MypjwlvpNK/xOQfLAWiyPjiAn2IZGZ6A9VfsxPgJR5Ty73SrsbozXReXL0W/7dKmN7kSqerKgyLAXaaJke3W53rF8WniQolsP4Qa5+BElvWDqH66UeszirnvKjbYu2NCjX3g7LQX3LpP1MOQg1EFXrQG37XcAUSuGAFfb7Nu2IxYu/c54IH+Z9tPRkn90E7/v9pYi3MM44caNFqzYeEfNDnopCYBoqqOuyise2wf5OqF16PYeNNMK5J3XtmOXYG2F4Xk+ecZB3P8OH3buYznp0Th7LSJ+aGCjYLXxoTlysNrtW1xPGLXAPn7qTqwUKl2hzo5fbjuG9XCZD89b+lcAnZDv5YXobjWs9mhkDB9fv8X3tVH7ZPzp0OiojJasEpd3FEjSATdtYa/CKPxt9uAYJMc5/JLNjc1kFyCa4lEZ0ImQVkulYjhuWoD8aSh7z3B6F2TuYIZ+iyjJkZxXa8FE5OyNxFo+Su5OBL/XGBs9y+IVohKIZRYWXug3q1/fcjNcw4kv+vZot2XFODLYYqHWtKsAHHK1OHeFSdqb/Paa13ulGM8DowMqSUyBteyS99ctlfNQcYfqIcf+nkmlInvYWQzaRdBMLWP74VFyMy0z5E8RZMMUHb+bGQYszDd1ifBpEd4YfJdjTAirCWvj6yut2hSSMs6CTGHCooTes7oV/dLed6sjQTOTL0gaFS/FZgSjz1bxgSVz3EgqX5f6Le/7yIXjHSTxZIIY8X5O2OBtHSQfmPFYuL9fHEjo7RIOa+04F8kcoCJVNvKHPGvbFSqbt9OX9f1xWCFv9MdunnKzFi/A3JpP1UwzOXy+SOskwJscomDqktK5nt996K0lfn1Kqr4+fxOGy0w6saegIe7x2t4oJFGrteUPxk+K2Rqtb/UMu/jCbxEA864gEOlCZaRu4QPTKC4TnHCUr0KfkxZsRAHiMNR4q4qjn4TFBd+pJ0gFtzGVue+4+nmlheiQY7kupV8+7ONZQyxkLK3sK8th4iC83cz1TNdrCqBcZX41YssUbu2zQ71LZcpY4vQugJb26uGWaVvUuQOzpbtl0vnDxXMXkPVhkxr7I7+uuYEYpdaNNsp+YOnUT1b/a4VEukrH8f5pabztExv5Sq+xYzan1zYfrRCB4UEA2oxH3HIpOV4UIP6S+/0hDd/bHLtbqfiFkYFNldbMxJFuhyKKlGicXymWrSwLYjUeZ0ff62mANd3NfrYYhBwaCzfgBhrC6J6/jQF8/Jk52hJSzri9OtwL1p5ikVQne6TYsnyYkruX6LcEu86hS9Ywd2o1kfeI8BwCVa0AuEUOpb6+JqmtDY0VPIJ/nV6dVDakNdtUbgE1hSjnXpBvhnE2hLtc/5Yo0drliuMIcM5/G50mMzV1LXVQIHFYwallDoXaMMoT1MaurCGOr9QgNQU7TUDyf5BCyjdRHmTOF0XHi6jm5VF4M1oijY1n9yyEvziupWX5LAkKVSwRemgQKgejh7Fi717Z5RpXYbdXjlJ3M816QBvX6zGCwl3+oFgcW6ZCg/3cAAD++bVcYqtFJjB6b0dbT94rLVAId8G57gI3Ye95vMziO5yIUoMxOTjjImbm6g7CaOEHxABccxvVy7xf1juFLzrulk8i8DYDk/SXUVhFlYcLsIQGyYHXwIRXaxnfumICfaDsd1eV6iIjTC4/U6TvyeISrbU+AUs99499+tQxbRMc2j7lxu5pFFBKrLqGPOztZXuPrlvKWEPWWAXTk1gdsZB9fCjrm8L+AlNv7/YT/HwJASTjWMFD8X/VbKyeNNnZ4WkbWU594FbVuR2OyyYAYP+YvBKxy4sn+cWsrJ2dmuD6SmFw15cJPnT3DFILscaq075aNOMlb5u16QQfb7fuAKh0QFHaHEkTB2kJQT/9PpYm0CIQxIej2kpiQHvNGWDujI2QJVLXG2JYZ4mr/nZ0sBh4apvByndpOcJZI99SEzynAeZnnSMSegQHjzxIV7XPjZuFhgTbram08LHq89FyQRsrexzFA5yuDSDWGRLnlpm6Mi+U4qNkf7fysnjJ8LJBstDTwhBDUC1eoW+WPjv0dNYv/7CwpyfVtX4vT7owWCFeLaT7kFI0o5ev082v9LI3fm/NV7sr7nt8lcWCUti3OC2hM3cmTg+BUkCxGGve45adI8Pt300yC3AnUT5tCpEfW2fztNq2cb2n/8Q6jk9YtRfJwkHPqwkhIOZOAbqO905sM/N7mCJ2bdPZlh77e6TB8RTMdTeV4R2CrDujsEMxGUvrW0k5CIuO/NiLupLpMtN4YveQR6oeiOrGLpwDeRm6ZDNc6sQnNIo8+bOMZoJtSm6Ydi469r4+yCBECLMl07/gFFPT9iJwop0eYzI9abtldn/YU4oWz8kX7Qs8apS+cCQat0Eal1nYg6mzAU3z9qxsZOlxNoiEoPQL7vcolAhR23O1X9qoeG3bT8SSn95tzHw+0PnYHWY9lFvH8rhpSl3pSHBiJJzTc5rpKTUbcpDPnmocoVD0VZLwHYaX+IEyUqKsMBhxSBU7IR+Hp7yL7vmi6KYa1wuZ6OsBEzblFvrh9yGGITUhBQVu/5qmtYzyhxBCq0GuzxJiQfYRzTokm8EdhjG7W2kENn6FZBkUpQVDGbdpHgXszUmdKvYBdFIUtv/SuqHnwTDFBA3UpCoaYWCEhGCiQvPl5QBLZlhX+yV0auRRCglUSqt/arWoAmlXJ8nmFu6tzi1WVO3ahEmR+GuIj+xb8lFHVeMlcL0iYAESTpV/Dd/SsBxHyud2o/tMggNpbJxKF2WdMmsTwJm9YQT/ldRQ7oOM5JxMkO1gpRHQ1cvDTldxNibMmMLAr0s26LoEGOx60lEuAqM2iEIF0x50G8KDqD71Bjgd/mJ62jKciWkEPDND/hggd/LoDjfOYOWhDXVVFE8uYHpK86EZmfIgiuD+XW6JuJOQrDh2q1Dr34aUfT+rcwkoXOGWRy+YtpUqFeUbrVBmj9ihLBn83dBu7W4ksyw/T7hdtYFkqjP9ancR1WLW7nqOcNsXkYpvOg581FnhStYxNTwoVuIhpnhqNy85+hyEyGJDDCnBwhQTzROOrCzGHWONz8ZwTTZRpXH6q0di62v7hxx1bOB9ubaHFf9iNTqRJtQntMwLAk7dOcf6TyQl448XujJIb5F/RIGvVW+gTYqWK+QbmtFAK2XRGTMv1j4VP1lGPhciSXO+NNFZJECUiHgVM3ptjt9WOhSTP7wFXDEZaO57k7uU3oEddQStFSc+mBPK2K6KW9HbsKoPOxejS98hM30odspQZUmSKQhkIDWa2qjBPfKSglqPFiHuGNFY0JO1vlJuvoeXC+4nDgy9drKiZZFwbaGk3dzlXgOeFKANdcfy8h5bIfSvRcmUEeE0fnFsutmFWn+4Q14OvZvQ0SA1kKVJr3Wz0aUuOufhvR96QI9jebPnHhQNmUsm+66XwFAkkSp61oIQ3d+YkvKGEVSliJ0gDBCElwBqbeN1XeuBq2nMY/Cm0a9EcQe5BRO5a4Edh5PMAgipJseJkz6Rt8pWbIGoBvogeZWWWgSsR6YsocBTDaDlkUEHGAimov0Ts1AZJzr/zS9Q/tIJ0yWPzuO6dmaWAo7g7ZvjC7P1O/NK7943z8VGrv10f93EpzKmLQkZydW/BLpUHB9LIeYI7uZ1jZ/5H7njUg3RLaeQglTCURrM/7/5obQQmWRuHbdCvKAi2LIHwAjO+6TZk/D7gkejfxacNxNEj0mZqMsHNJB8alwtm1l6xLE7dLwojaFWubJ0D7SnBP6mXErjfAZWvmPlpr7PQM5jYrjHfT/2nBPS6qhAPIGTfToXfHSO/vl6jU//cJwh41c4EeyXdt1R8boI0hsPOJ+402cjgwRVOqXmsyt+ED744SkjtDggB0jt2hsuk3rR1btuzzJclhHTJFuGXIVjsBpKoRx5E3jJd536m0QyKarqjNw4LE6NOtr1MqWCn03AHN1TgGnDX0clslVE2gr1ODoUVQiHx8kEobj29ATjNhRzvdzTGV72GrTqxHrjQbOn4GE6t+a5Qxoa/t9sGODkh1duFa+v5HGGeGcOybS2N27y6KXdU4vxhgkJ4I4hW4crXyem+Lm3eZJ3M9kRk3KU/ROF5INumvAmLaVZMY/+E1yUfOeigY3h/We7fcQqOmwhMAjpBhZGbRMvfz8hlP3uF/lX5dvqijnUeWQ80PA11rEAO11DiOCFpaH94caht5Ppx3XFMelRow9OiCZjtV4sY9KyyQr17I3H5VR72foUSDN1z6gPHMO/9vDOoB3ulviE0+PL08cevNCkM8iQmXdvIYhEkVdux/HFrvNgJD9ApndfvfgH7mtjClaH/CzQ6qMP6BG09KondWf7qEoNgTFeBYciPNuFb8BM9WRoYRxwAngMX6KVe+XL/PQq/ePNdUy/5KsbUUyiNYmUqWYADWZ8CXFwPHZSUNUhKwHp5gkHECuMVhlsTycknqcXPv+0C1lEorIYD1upCAuga6Na6cdNF6NUXsyaiDnAupznodV6SItojjkylqoVsOFFuWRZfwjKwuy9qDTLzNV+N3KlU20ep0MlbCHJMzB/8TtjRafLI/GqZlqhZ2HaegGL2F9v9cGtgzPhrf5/zXOp0OCmSlLBVebxo404gcWpRlLagnxkclnfv0PBPSNbFPPx6Glcw//u0Zy28twLkZBUc4mzcIRzxZM2wb0GPS7JMuwdzOVYQc5Sd3gri5lqUeU2W3yZfkFoMEITUGTYI+1hKrorhE2vZnG2LQjy3bkS8wyB3VEaJOoMHbbIoLVOELxfy7edEnh35C8JvfQKqiiuM6UE76vPcFRCSnMJ4kGtzrNo++UJXVxt3SXk1Yyqz1HYdPSk9AdD+kF9h7Gbov/rVf0D9vNFuKrh8JEoUXevPrxFcMQEEc84EOESA/cgmuKoiMMYAvFt1poxCDfqEQvaQXhC8PuyP7P1eFeqmEGStDgJo5UEDZYokzEe/1MdE0L1T5X9Xv9KRgCoct0fNM6ynayMnhlhbhwlOSVhKa3++YaGN8H8E3xw74skG9JjRzZIFBOLtp4Qnjd1ocSAA9j+frDOU3g0iUuyTwOz+JmvcQQlgXtKEmwnaHfrICWF8PjVRzmccL3+pCbugGs69M5u6G/bjKQpBH+Dfw39g5EScIdfk7qv0M1aelqLK5U/pBeunj5WPi5pdKSYeQvD1qJ+JQfoxBJlu2MKFb4Al1zd2vIx8etNBRj4Z2wcU3EB9cGWxji6IH3M+ENLuV0qejGH6Lco3hw1BNvKw8Qd6nrhfM+RxUG5uxT/gLpWGfJd9zHg1R/hEfTRR8oZAaVd3HeC8jvCKLYLt7u6WgiIL55OxT/rcQo0+EkkEOP04dWjgvR3ReCM7E6tCCAUpY9Pi/XxhAHJ0gZhssFoTA+XVsfe7e+12apZQ8/9uh4Ecduqi04UCUp2fII8yS23gsgafuXerggWrH24g+5Vpo4bqO/X0DxWw/T8HfFAPaMPpDw7WvL8YdpcBQbBsCW8QFP6gUp6HCggnP/C5bc5sQ/icWgEDudauWpDR4CzLvaXxLTISsytdNp5cQGSZS/pPgoqAx9gMCdxtWnSzAOCNC5zQ0YmphrCC47e83Dhl64brH/1ZTPvtMRFwdu+rPROZXv1W+3xb1whwMgK1T4aL6DUT1lJWLS5kAhuYu/WBbDlwXlh2TenegYD9CmQc0yiy7dv3jgskNdbKztxBpkUeydrJjfI59Q4BXNKmx8LZe+QQIoFSRt3yw6U/rohtNcCfEi/Bk52do4bn0OGGDGQ1hzdV4nACgXCVdfjGpkJWTDON0IN3fsQUS0mTo1aqQ1nCy4ymvehKoAw0O90uVN2jwwYKwCTEsDJ0gEosArL8Wq5i4DwHHXEZ0DCdj1O5KDY/G8tS8EBJPeOWVu6IR1VEE0tsak+5KjKAQQgJkv9i2VsVYJpfUCLX3qvhefnVMNXp/rKrn5qzXHhf4+Jw+lqEXaVSrr/EvygbLE+k6LJRLpOaLMkkQh35pnNOvX2rLiPHkbg+FVn7JsYdm6N+RbzJyLovNJGw0BdO4kFTrdqRb8sKmhzzSOzBsqxNBdmEvfMxs2v71WDLdv1zX9erzrcyEjPm9tiHf7gwMVz7R11Ltu1WIG2jP8LbGP10dTQRHw/mja5vdMPjJ8X1XlUrCEgIXkrXzkv8Gp9y5jszvUmlqNe4AdC+0gEWsEhifA3TFnwP32dWjJY1s6VQmKpOSC/7JE8hXMrWSJLYzay2akR5T82wTxbi5JxywWV3xfSVmexDc/iS+hITyRGgBxis6lE+x5tfQsj79PzOiljd9OlGA11mb/OKtP9RtV2XOHcPSU9CbWPfZgKofrMfg0EPQRKeFbVeot5SBcAvY+kI643M2pwScD1b2h69Cqvo6FIXf3JHahLkX6z/Tnd3jFpOYBeUVdkKjZeGDXLwwJqi54bcJNBeFHzQkxn5vfuicrJPNkm0fSKoqJtXYyP1CD1T/BDg4XwVXUfrLaVTglhzjfOQfwaFd7PfcPN/AstxiNrMf3TBdbcjySqzH2WmM0rZKEC3o1dFNP5Sb1EWSFhLfwMmpt86JyAgL1kbv8dj9QabkyjdRicwJ5vuZ/zbhyBSTdfggqxwzib+Lom59IZ8xDf040Syl5E2BTBLI/wKhOBTcuT4dT4IlAgw7EWhGGgKoDQwkDaFh5DcNUrc00wlOMEXm5kBhqlCTPWOh1d6dET9uUMBvDqIDhVSG0PqBYpnN4zsR83D1jOcBPN44zxBzNiKXRJRSSN1c5yUApMqQ9Nqpsx5IeDHAvDf3JxA6BwkI063THmH9n0TWwX17LoI67ntwU6swFPxp4rrcXVPceJDhyTkE9NgBI9EfWMZlMSLtPnUO69/T1FO2ZyPASuoFJw09vFBvxWex9PAzUvjM9UbNRD9G0u+iEBRG8Qqg5wzt+wvQL/YCI05pwck5KqQ8CySB+JTrYhveQ8irlMou5lnHIR7hAJLfIvZ+RetTZ1r+MPpgkDMqvkrrB728R34WMLw/keQDrhMc+vh6PKrNglqOhQe/U+M06p2ZnuU7PFxJm/+7aviCWamkI4y7hTq7xn3ZrGV0Gaz1YqauH/Poh5XFUzO0xT5TPmG7fVTckBV3iAKiRnMbjZMchEZAmA1Ny3v3SYD1tmB7hRDVx2neJJWwDESCYz7JyS8lh/YzYEAFiPPE4nBmMm5tFe0Xw3QVVzIHiJ7DeM0a+QIikU84wfPQnl00L/2wm0hZIQGtE7AdB0jRhiEX5QvlPFdDZqh1I8h25o5h26UqELukZSfnJE0W8eWMT4zqGZBfntqzBdn37hfpAWYLJYWlOaSKjOIpsF/nILy6CrGpS08FHuNwAqFZ354fthi5TvaeFEKi+7JQyZpRIXB9qcEfR0rHrFHLvq10n/P34JgFTT8Yns9H6XLbe36MFsNiCF+xIJUtttx+TeUjwuxhQk900ln2ZAoVMLtf5Lmc605EQlCn7IgzezoqhhQcYKzILTm4i/4BbgXIavlrvwcgx3kVlsAc2ErCNDqLaser9rZbMVOtjHN0yIarJxht4rUSjmetkH8ouE4GcBOiYMBGOQ/d7VHEWqLaLBVUXezMg/BW5vHIEWvzNhCvaU7Br4rHOH7gf7WpC6CiUHYBtIBSvhWPpsBtWcF3ampzxjRbZsqEOPOR/zJH4YWWqJpBjZHImhq3h6n3NlkH38Tisddz1EVtQv1o+FBCwTuy/9L3jrHcmw7z8DBXp4ZT/8HoDu7ho+T2xutZP16tragG4tW8dmoN2PiuxnFAGyIvRNgABE0l1Z0I5YSifI8yJGsSr7SXT9AyynMsywp7g9veSLl1igbqCqlYsRMYnKQBvH8KuvUo7cHWOJbBxcyfYQWK+4QTn+/ds1pt+T6r08TeAC5FvR356x7xX81JkSz5uXpqFqCQPWz3TMIeTYlc7aD8b6ShhAs7T2XSR4dJIaIbsdFzy/GlsB6xotRete4M3/KuxGfe+9LSzcXTfXNzrti+cCv5PqA8wmiHXrQzMZ3RhUcJIAQ3EKLFfoRjQNlIex9vnVWFhrFnzsu/jKIZQVqclTTEHBJchhVBW5b56HOOtUqP2ZAfGZ1io5LwfBY1kwdybQ9DhT4MDG1tTATgn5B25ir+5p9a3Jq2xlUM+AdU3Yl7QA683b8iG0uj35YuqKxGExbDRB8y66qgwdX6RZU2TJ51ISPaoldHCm7igLv7n25M0IpAexxd41nj9erqD3dWpKKuxOnAdgSsXfKgV3B+rikBqbA5uMXQssEpDUszMamqTJJCVKSnHYMNJARZqI6O8ybBoSFR9UyGHKPssAEypoe6lIgjAvoI+YkItHpt2TcfxWn2ojCai2Nc+1dDL/2YRPOj2+OJ9hIo/f2nQ0/GLsSXGAQGuTKP0n2N2hI9fwR0ja4XjOn0HTI+U8irZRkWy5tT0vcd18xGPy9D0E0MEvSFGVuMIktVAgWF2BJjFJaq5dPutlAh9Z+xuVTXzpGTP4F6rgxIpYjOG3gAA8yTSOEjHhuGQWjDTpB7a0EA8j7TlOXT7dPKICTBka4h0tIP0bXi40HRgtzAzQHrODzRaz2Jg51zxTkUzflTBe0868R8wlcQaE3S4R4i+KZOnC+qHsHGmwymG2eiXSZFE7xHy3+mNGCZWhaOp9bYNwTRvAAwHvzzaDmIRFNbxxeMezkAop/x1bUJy8Jg/rCc5Ss3uOCGs++35K1Dmor+UktlTeaHSFphrewAdYCVsEtfF44EdnmC2mxmOwcm6LrmlIJg4omT7NR+QiH4pn3GPf5T6oJjCNDKQa9ymJLTx99sL1cYzNEYRD1cHNELouw3Yk2yxYL+9FIwj95zJHLQF7o4x2hP2LS9+ly3brA7VlsAMURk4LW4r3Y7eYeC3HEcJby5bqcRwyWDlkvbtjliXwaYZDmTaQ3ANq1Ak/gJK31NBs3KtEvE2MGeb64W3HB3bDu2PNl8f5mFkFuM0gFk3u3gnY/yywF/PygmTnG+OD2T2bi7dIoYlOIAzEqIEJhOXJh42cZAdP0NOj86a3vimqGxBm92jSARTyE9sZ6HsBbZBFLtZwGx3HETSZlhEXb1ZvxTBJGEmEFjprI4fJFvzeWVTIPBlBj6J3C4xEpeeXnF5XZOc/rwRmyyKz7AkuFO2gGfBeDwpVY4VoKpMt0CM5qyyTa+FG3q/x/R4m1lp1hjEh8J2rPvJoEKtwXgbLIm1QvATU7VAOZxciKUxJXpe5BWw1ZcivU9upvYUJ2Qf6auZ0ufETM32gkyLxSP3Y5Se33ti0vZnHh5jrMhB8VGXNxKPRZh0/kgXwAfk2XiQR/aDKCdv9CvCrlP7f0QElfr7u4vRMGylLyzWEPxOatmEINrkABXYh9WxMyavLd8Z+CKH48mnKQrlYbLEpI0kByzIPA+cPuVxU7HCViCikd9jM0g+/bMAvmR1/x7c59NOLjfaFAnv8dRbzTn0pEgaA4wPXDt7a1goOpyEtqKLYVoRN7kej5xcJ7+s9+mOK1rGS/7j0TZA3lqvQh9RdX3Pc68bEnMSZ3+uUbqgKrthDuzGzxn7Eiz/eCz5qr7S24nMGYyjG7U2IWUTjC4B9koh6+fzPKtYM3i8VMFYSZopBJdAeJr4RcY3ab+/9zP9c0QmeOu8OeN/ENP0knamBDoDB1Xe9TIJM1k05MbCMICms3hRHfVUkj2Chsw7wUAT8GnnUZjLr7knhKnRY1ccF/BidA3IjHr2LTH3M6uislzQdLXO9ec5xCoX6DY19hxM1lg+mCoXBL+PpmOnm8beb7bmuoPSt3niTYktubQ2HteG6ZKKTZbtkgBf/8cf9Vq952vv21Wxs493559cvRzf/5fVvl4Dmryo0JaM1Om9FNDSjBPkbNQfMIh2H6q+uPS6S0Yp+BX+wLCaa60r7gfpkyyC3V0rzaxd8XUzNKY09keFpAr2G0uVCL4nCHcveJuy18BY3K5OKPAb756Z5pQtLa5hF3n5kp0NPb3S8/9Hzc9jkT5YxA6zP4CU/suA8wyYHUIB20qeXw2XxvTPlQFAbbdYoBNPX3kxo0d7knu/EKGcGJFo+BZJm8mcN9/AVEJYvs9MA5hK3xvZwNOtWGy8nnECROu6Z2bIZ5W2OuUx5huyEcx8Q307q2BsSW7W58KZ/5Jq9U9GyrOzkzvY6Ofz1wPtPcNBZtvODHnzpBTLBDTOvRWI9NZlolysXY6dnkyJlhMls7RCQ/bCdOiDpXxuAdtwOEnhkXxMSZMjO3F+LogLUZlbKJNJtFCOqLqHKo+MbhUG+9RGJwE6vvpy53ScQCkah5neRZqbRvYAAPvLmnvZ9phHg9J0jd4j3S2kCAuYsXwGcBX6uUikqSD4AmzsEeA+0OgG6QaEqejGcgyuiH5a0p7bdchfp/CNCGiweOO0TsPPq/sv6DwZMm2CWT+Ko9GF8BAuRyVKuZis9gRyxXh3vSIQkjjD/ui2LAdT/GzAfKBoz3sOjmrN1UAiqn9aMD/Tx6GlC7v+10ccTqENVq4HH+byN4MuK00SEBMczvHDzwJxira+MhSNGq0n1d0OCAF+gU4yHvkS8uBY4yiXR+V+26yZ2UsDF2fWRNIFtn733SMwAEUijy+lfDlZmqbmpoaFT803zTvc4ZPTzZEMsd98Ol48n/+6udCY75veCDrBSN1TCwtlQPYyBEYcOejRB/i4sKg4qOMawD83FGYSKyddF15fhvkGv+0tFTU6UL79130LAce9JFPiAnd7xlm6nqF084OeGW3xuZ9cYvb1NUvDQ0lFW7X10eLQRT6s5ZWu3FhVZrRg0dsUoQQzG98oyGXHbAQjb22/2KmBwdAT61lhZ+BZogwrl6VaGb0jMzkbLtZQttq+5QBXbHmT9VH8WIKBfGlU2sF2rPuCcEEAFa3WkKe43xhFSdbHw3b6HuFwffEetFIE8oELQVmwVmvZ56G1EoFhSj+ztZbcVuRVvPSFoxsiq3rYz0R496Q0svd/X82DiK3ZWs+f6G/2ZPnYPkfAjqSh4P/QSkAkQSiAGkr8SRJIdBgX/LWyFkahL4dAhlv5/9RcDd/hjuWNjP2vUNcIDoZ3BhrnY/uMoJM86PyEbjJ8cFO6me7rwCM0Ata+cS0ploZTP5NKvIYZPDUpQ7bZeWFTb9JaCzfU78LAUG2xzCXuB3LeeNtZbZYdbg+sorTw06tdUt28ONMCxfNPH820CbrSyxNTS5W2g9WEZZfYUTJ7MjdF6Lv2tmRBh0LepQfI5t5V4tpE1df96SL5JFdU8v3rbG3Da2UWBuTHZGhpQlurKi1tuOBYf+0IAdsXJGeUksl0vAYrEOtPeiT5gY9wzRSvNnPCjc5IBEHUV90IIxfHr41XLm7D4ZgmG/oEZk3lOoylB0kIb1JpE9tW+ATjz1zZ0WZqLzaFybo8CWyCvGK3CVSw1GkGlz6O1SOUMJagC3jX+l+lkFf+rO0pfKQtXBSaIyugzhsBHIJrdgj2xJvF/znId5BYo5zubWV9KQ26FvpFcA/fe3hwsJV5UUfBqaNQPKSOlv8LPPv0WKqD/3Nnpz1u9HAkkRKZx1N4C2LCPfQkotNwcbgSU/yMPPc6pLQC5SGAlfNTjQAzqXwS5FQ3GM6asxA8raCXbS7Wl4VYw8gdiKgWSSl5MdALMYGcsyUslIn2bfoP3HdCvF0a+79X0nXDSXvHpu9b4a0VgBr/v9PThyOYxfdxVM7lStOpT573QDQJvujs5dMmCRe8hjjZkHe8LKcibkx8/jbDwn5X5ke0xSsdiS0JFAT5/BJuLMA2KedwPevfwYsoVAR/dmjVwNmVX6P5htEW9MT4BAEpvbNA1BeMq8UXOfdO6SdLU6lD1SuThY74LQ6IhuDp8wyjmHAd6ZCyofQWPquPZP39hn2H7bCgIr/a9TWaNg/QJR+na/oUD5S4nY/HnM4CfpyOpJqrdmJMzsRiBJUzK1fVNXKn4k2Zs+Aby8zWFzTHfEhGO6GUCsZQjm5acCnp/gaivjCQY+9m7BD6+P7kR6Xwrud54bXyjqQ5DXKzA3P0y+GEqf0u769YWscKeG037tiDJTWzZ7scQVO0dU4Np5ecuOY2l+DsyhXTP1KqgrErg47WIW7f30djP6eevPvf9Rozg0r2xbSP98qjyf3cGBb27Y6vmQFjvsgKAuBPR3N6SerI/YqMXJkXJs8HZM0vWnvyKKZI12MsVk+enL1VbQKoriK4l6YUaplZOUd9fkDKqjWJw9/pwPP408MCzxkaBWlyglKzWYBnBhfA5LEpm8tRXc04s4CBzSbTPebIPQqDW0SQNhLST7n4fSku9CJaQcLZoLt7/3tKbYscYU7xuUu2abDve0GYR1RWz705W2G/ZcymXE5uiC9GIlErQ6lFvlpAWwziXaqULZ8UsyqzJDv31nmbe3N9adGebd/lkTTQGHVJjFXi6du1sMvmY1HkLhMN1yy0QZQMQTCutwJp84qbvqX0rDRKEUrCKuFScr9UGGXOedocXP3VWWdopX588XpP0/j9Rl67Y8gGOdOLySFaN0Ug/Ulq8VKRc8SlOQ1IA1/Pv2Vu1dsDllOtS7pWPj/CqOD/zQqeq5T5ylyLgXVhABXsCMjBD0pfkKmH6q4tlG1LF9jLhlYb4tOC+qE28Ce0E285SiwKZXhOybdMt0qLX/qEv5C/F9ezGgiJCLqV/gGTCgc3AceePdz/MkNVbt6GLfLFJD2X9DJ+edqPQUgz+HHJYXOQvEW3QQHuCiNt627xXziDcRtirUPxrB1JPGrGAL0ocgtC3wadN91K5JWmPCfwtvIkf2gTwg7m8uMAQqla6N3S2CkdONlGDV13lNcI+PEtijNZx05kRUj3GoC5RJt5iZDvnuZarNJOwNtOAa88XBk1znGM++pYxsaL14le8s4rYEMcoODb9d1qH93ZsaeNRTUDydqXT6Up6tGl2DFL4kFDheOEAGEbc0NewWkqP4hmZZYhoAuWJ8mQowcJGMHB8clTWMMR4kUNhbsBh1SYxTr+vcUFr3u6FOEP+XX6dYMCfJzbeLk8+4Lhoo6HTkWJpYSkAuX8zMQaTn67Dp/L9a3KB+su7Oq1aG13JKc23nwDOCSusE3QhSbClI1PUzLgN2p8XZ+YpqMNah6+QBqQjjQ7yrPRYNV7hg/iWInu383QV606mi9wll+3o8gwy0vFWMCr+rLUrcvubHT+MMcLvxBXdK8bt+2c+jzHH/M+4+zqpVsBRq5Hr6N2qB4DSNaFEV0BE8QL+Sk9Tr9MJDR4Rh7mANTsf5VGdobAxHBLEtpULyp6Hqapcnp157QBL95eFk/KcjfIcVIc4Cyb8cEpQi80S7CesBsMHhJHOJamqtLIY08DUElf1Vzcos9yoW44YtZYCS4aLug4UB8Cn9xHLJpOhN2uYJ5+Mr+eV64bfpG225iUQFDg8GO6741vafD3SThH1bXAf8UV5HBdvc2Ss+Woz1NcP8hcE0Lrqh58bTwNJhvX2CbP3uwjwdlDqFjecrz94RahTJlaQDlhEBVabw4IBsUTIjlRdpMfd0uV0wxdptVZc7VcqJ+p3JdNXk8Aba3uMFZ751MWoGneIZlgg6mCaWgrpfT7oQ60NzFto4YPQKIH2qmpO0j6D8kStWKRgfN5fQTpLCMlce1Ax6IAmH2DgD0V1lKPOyNuBLAk8AqovW80dDC1HvF5FnP0LY5Y97kmmQwSlBrRDISp+NaA5lXgEbsoTBxndbLAWowAanYCs7WJwerv9YE1NqzRwUBv8o9GQpy7CTDi+Tq4Q2boe9GheU+CqJWYEShvRXapNvRDVdDCLcoZaGWpT5/vBTchNXtMPHAD0RftoaqsG3uK6Z5qtQ8qWVx/8741IxZha0FRuKLTLYJb45SrDc6DGzJpwnXWETcWbOxQAOF23xrPeBBIk8UHWmT7Ekc1m7KgIfatOBBHJ4q+IMvaZP4wA+zqv/lFXw7WkpN5Tt8pE5D6sfQmeOez1VYYC1n34JxuQ0E/LQT4WqB+0/JUtgx5WDbfNwMR2TvYw1KwFfx8nC4l1vLQKjSTmjiEwI03dMaX1M2uRbxKAiqwT35YSgz8mJJzOfZxD6ssodGthpLKu2cbWzp1s7qiP1E7CC0PjgwCFF2hMwdEraMCxoyIE8bf+s4T09LXBXdPt8UEFDphR/fNCcbdAmV7bzUweeyOw1CnP3veBID/pLg6YZBBxUuflhpvNMgtHM14iH4flwHxHOjSdfMZInb/QLnpabJcHOcJp79jgepBgpYgfOcO26MbVNzVOa7oMdaMJBP3Rnbv0m9M1lp7xE4785j3b92+FgkslvCYVJVCT5RLVMnUbYAlFfb/MCQTomqAk/HFn1gB2Au5RMb7qjTnxj3Qs6oO3EK+jg5ZzW38Xx3vRlzuc8lfifQTGZnTtqm9Y4yxoZT30dPE7EKxwJkW1PBRqYEIemzyXlFJM/2MLrwjbOBDhfoIMhEz44n8JywZ3e2QPXNwt5j305ZpTj19ZDMC6Qs3rLoA0IrEx6wj8/Zgm+fsK9CgQChPm3mW10hvDuRRsBJ1P9tCa0SGEroZdY2EGNzg/KS4OeXVxjlclkD0R6LZmwwPkQzmhqC/nMjN0TN+75xtlM9XcR5qH+gvKBAZjHIa6lavEMw6Bbe42LilfMadgMzMo69jWlpTSUDU8CAO0pNDz0oExD6qtBD0knm+HQH/k+/vw3V14GF+oFY5NyKAzfP1OTYVQlFxS1zLlICGcwAoOqr6LF5+W4pl2jc57lKxK461mMHOLvL1r/xj7sFzIJ8lEmw6phZWnftig/X9AQE6lvBgxk85mRIn70L/3BU8TO8RVzwGcNTo7CWSOJd/2WCLstsQDFFuI0I7FumhC58B3EwrA7Qj0RrPJ8prvZyDFI1bsKjNxjm+/X700q2KI7IWtVGBzFLSBhWokqf9V6PxVCIREktATnK0ujUg3Hl4gwmolI6YwAkGOnTTbNgxRfBcst9vYgwxpGSGHQ79AnUx3Q1codMUVWK5LVkemB7YoJeWYTyiuIuYPR29ojv2NOWxfVvSOoygpbGVuC64wap3ygRBOj9K5X8AYvdEyoK/N2GDk+LeYdmnzIEHgO5MN/gVQNsLJcDm3v1R5hlN6VIUNbFEPkqOtl3cmtpCJXXGbzsqApw2cRf6pYfc5xmCZfDFk2655Ldu9KJABzOeyv/gMuvoVDFzi36myF77CCnhioowTm9SveJMn2oAbpOI99zZFZ5VPyMzXJOB5FmCRwZ3j4TDJ7bFS9VWsj071JxHjvnLvCfXAFn6GVhf0bhaUArT9LG1WK8DdWmfztIrhxwAthnHPDqTtqqkyGQr2V0MHYq7qaFHuIf7SZx2BnVk0tNZ7Z88SWEzH21EyG+7YjRK7m7II05O3G+FsCbV2nQ36M13JKFGeqkUTgeKKpkSyR7bDnXU0kILQXB3oYyJj59CnTqlzSqgG9rNsWd3xQnbDWxl6Ru02cSjdVU4Lg7jb7gneNfjPYzIE3/Txd1cPetu65jLUWnRFB/7vU/Aq9ttx1Il5rJNAkK2s/XwQ0DbaZcP70N+AHJ0HHctiI/px4RPVankJVQd5LpvtA7wFZwAcXXvlL+jAe3OBFxBX3IZNrfVfPo8OH9qrTEHrR4+9zcMbJ4vksFvyTXIaCD9yeHB/tjrJLZkAHohN11EILaGNC7XNzx2BA9XIunXZpDNUzTYuQdyDiF9ZKR3PsXutk/QrIVlzcE7sS4x+XWtD3V/cCRWqwHrlykoTDdGz7cGbDAXOIJPJHRFW0tyzK7VRTJW49sWxBztrlTh3Mgdh5whgw5dpCfq9kDZl1wutlVsN7s2cZYG1E+T9nep6bPBgZI1kOZ6vYG6kli2pm8Ih1ClK65BtZB4AkbHtO+Uqh9ejAKvFySS5gerzL8ZjAfHE8GsT2s4VEVp8LSG7PAcw900hS11c7+ebn6YU2yILzVXGTUNnXM7tXKEqBA2prKlAvMBDrFA6AnyoonlG0n8PsLgX2PG0k1l0Ig8w1cOhasb2vZDGb+hS8+bruyZ/KAzjkWKzVQuBfcUeDvMbo0p7PVKeDSLkUpssDifzCvLlphkSWIo8UBaw+NtZrSmWhZY8vnmSdcmD/y0Gwod6/qsFsX05HzejZENngES/NFKolbgOn1RqLOUSSDtJ56oo72gByBpzz6PaVtjnyzEWWPwavbUCW0X7D81i/j9HLLjA72lyJ/oCoB6AnNMuUdxgShQ3EKFXqWPzOz4Rpug2d7BSAKMUC8jWutaotOavC0sFdLjxRridhYnzFr0fbx/JlEok4TxxDUbPpUsJAnwFprTTK/nkK5d/AHrJoUokWPu8kI3yXiuxevIcfDc49c7yiNF8QlTq3ltGh5ZUIR1yJLg2t6n4R2Ftsk4PG86tkc95L5qWJGDu4oBF9MSL5uGMOpZ15x587L0lLnG+VIy3f6dSlTlqobvH2awRFMeoNOv6VNJf/RRj3fXXK6VlNUWdPRiAAVCnDZNyVBEsYlWNq9jupAelT/bPEytlPVbetsixV/BTPj+MmWvOx/klXFpBBkR88NVsEG2zeROGFwdY+4nTqL+T9et3NPLUB2Q102sMJyzIk4T9IwX3siv5021vL5Z8Rjbqn8EX1RjW6HGENncDkNG3bd4vMsKjbOftHn26hjoP8O7e6DSnpMQ4/NFhFf+fTwUOm061Kf+V3OsBYj1rxYp/DZ+ZnBymlaL5VBCvrwKc32UCjq18ps+3+u39o92N23oBkMVO79lyqYY6p62UBT5xkaXur/PE1luyZUItkfg5dLEB+iH35LKui2Zq4YRnWvsvzEMVRtXGoGW4Hatef65WUSXHXVqjoCs9D2vIaS9M+M38SUF+lNRce0dSRv8txLGJLojKUF4JusO8RdFkOZ+XS3gecJ80FoORWHI85/WSKlDNZhGzYgj9gFOfyQZdz0KX8A/eLmzSNmiV9bR5DWUrI4VAK/OQCgJCbd1iBvl7wBIX19iE8IDv7cWWTleu/bZqx7Fc7LrrLYLhs+6FayL8ubV0PYN98D9+K2b2ONHOCkVLyQqUDy4T7iXk9k5JoRt5lp/XxLKtGPtGN7I7hJltACRgMI1rMf9E2HnkFW6rW08tieLsyNkrG/FOogEPha0qDa2ib9h8Y5TgE65tABdqPcE76EZSRlp3hCKVv9pIfNDyDI/1aRVOvLcQqcZswDI9TDjgTA7mYDuZ8nDOMmVDcR36zvLhctnvFazEOIhlI5Vrk4K/ty20bT7qAsogRZlDuC7l9rZah46tVpdw6Fj1ho5GKE2vHgKMFP4cfESUuV6BfuQJtuXja6+wrnsWgp720nhO0uiw3kYKZyhQi7bt5FPBzi3ReBMuRENWo4cscjXfkzjbqbiRn+6JasllxFybMN4sTixA9HseBy3O8ffIwz9wTzKM+Mr/wl6R3Q/iTWZeyvGGTOAZLPrhBDvbTgmbgo3s1ZGUs6tbUb3kBAE61pCXyVwgIDXNGzjagpZVAuQfu4ZlVgbdK/v+XW/T5zEculTBvdQSwLVbPnHSeLxip4AJE66HlQ5SWEFkxPFIFcgeb3oF9hF6xJDsXxDSWVCD9ODSOZjX1BogA0ifIW1qkvwIpIiz0cybRZw2LoH0/rYPNJJjXIHtlo2aVp6YMa1E7boCTXvJjXR619tvaeMR2iRXhuGQIW36UGa2FVwHUrYmc8z/zqUPPSlj1b6E6MYHEJ5/ZvCDEsofoC0yVIx2WVNlgcbSmJnhM+VX0fvvQ40joOQKLkeELXpD2cvyjUzQwsScZcuHwyYfdjqKzu/97xqorTocQHlRzyiFBVYKyMqP1EWRsGcp2GGrvvyrV48W8o+O0woQWF5Acmr7LW/KS2xQ6W3q5bXZPDeRSxXziBnovc+jGaulMP41KbLKnd/uoylSqc876oQt16AkXZ81kKe1awcgkhknwldKNXNUJpKTafEM8xy2kVy3w69H253kXTp1e5Z/lO5E5wI1KHajLyCHjm6zXAlqU6TO2El9BCLh4T3CWXGS1wBNvxQm6QqtQJD3E1vzcqz4KJtACteVJ5m9HC/Px9bR86FSPnyPrmSgPGtgWBa3xSOcA9xjwv+Q/Wm8nwF/sSAlyNizNeoh+OKmeSI0ZuIfIstH90qT7WoFso2Qy8zOa6jwv6q9TvXZyz8qwIT0QUGCyiilGFgB8/GnU+eWXl57Z4D18Sfv4kQE3WwxJqAziqld/5SCHuYqdApippny9eAtywByWsA+4N+E4XCkWadffOEWpMhEFjNWrQm4f1clX6vQ6+iLz2eNOXuyjPsDDDjMgAYEHm8wBgBh0tc5+ROMfjcVNnEhcp4YIWuh9M3Wb8xukWhiPI4iGySUuJeMbFocctZA2wwguWd+gyXBZdiECTdMjDEiv35hPR69k1yaa+UoDGhWOJ6Jd16gk26GKmb5pJTPWkQ8bfiwu7E/KOeP2u1EyJHcdYFGgafXIL/nCgF25WhCsH+I9SYz4dWJy0hPiTXlzPoaRId8NiJSsoydgJm26atLWQwoEW7PE+jZ4JzfTfY6UKmifAwNe5Rl9l4oW2U7XP4NQvcq/xE17pwz2LiPHBcsmgQPlm6hYSfXwn6+sC18Z/5s3PyWpwLXj8KHZ3JTpZdLheFadbHdBRd2AVDNZkOBobfzNlL/oenrRnkj1Z6shH5bRVuSDjRCxZ1PMVKjAaCEeJuttqLouQZCDs/FI9lEv8+jEpQZ2U6zcOPiBxQrUCpanhFFheHx9yGWOMvHcWCbQutEdHigxt3a3Aob6qmLIkdP9x6WLmTYx4azw6UW64/nYBe8NpSFkCOWmyQhHSnfo+7t/xrVvV6L01/rz5tZO1Sc+2GolEPpfhoy2KO2vW9XGjA+YvjDE4xEL4yhDXJuaoE+KbclFH6iIMAw/nrWW8Q+m8uGRz9tMScPLJfb7ZhNaJXgkkp2XQNix8W4fZ3p7wN8KaruJBTJy28vJ7HqA2hgJ27HvQmWz3CkprofDnULKL7aqV+aY2OCVIV+dAh82rGgEVdJDIe0Iy3eA8OuWyPs2Pi+rGgJOiUcKcCWLrGJ+2jS/9XBVXSIRbw4w6MrCKKx0P0B7ifTTl32rsWqZJ2XHw8L+yDkwQJTIbfHA2VjiZrU0OqMf9cwdY2W3H5ls9nEkYIvKA1sJRIjYVxSKz8ng4pry16mJSVNmbgV+3ef2k/5e6GS4A+qIrjYJufO2vD9EfN+5yDgBF73BVniO2kX6NGlManXdQgfDtI5oEq68EEIMDrNa6j8cPjcWh4EIvKuYfS2+UIp5OsL+jLNha/DLthptTeL2rDcyzdy1kCeXvf6u9jH7QUq1s72OV3GC21tY3OjZYoKf/wF26sz/2DrRoZP7t1znUg8wKw6y81ryqE9XcJCU5c95SS9Bu6nmuKo2jz+rhJ05wFNZuwxbM7KrnchGaw+L1KnGyz/XKEYqz55yUtgnsPRVfsDFKVx/+DBPgLErW3WX2RmDQZBK0wNXzSvrAknNONKFPhSfzgBwjnMB8RF/HWW7v9QT4b1F71Bk/alr/KAwBYnZLfiA9/uR7UkYU9pRGLAaXWUageH3xRdiG3A0U8a3XVuDJnsyjds1dqOR3vL4GlxfNTrn+1kRtMRE5Rz38s1GXPU+OOL/HGXr2q9Sk+jdRbTveRkDF+M86O9Knn2qweMUTc+XBn7XxMMkIJYpCoArNqxJEmQ48qkW2IgNXS/lse7POqwlprVl7gGVlHpOWQmrglkVrLRiMIosC/eHtluwDDDfW6M2Hk1CjfjlDp3ZkLXBf1yqUq4YUTqqUiM86DH1SR4lnpNZQ52Bfh+rxZlX5SLP2bU4ORQ4+JVGwEuaUjGQNNiRaHxERKxVl2LnfTV2yMxEkvsY4FZDY/J7bRKZOJmO2V4nEWL2SY/ARfpSC0RGKqFIqS+r8kAKgDqsYrdoqBXg5JlsXceFz5PtXhYuu9Ho6GQ9ZmTBofU0FSsmmtaJmQrtdM8rtxT1oB/JPfNEy24rOJy9LXUcls730QK7xnjuFPz8h4XKqXQyIlPK7QxJxJJKVBNxqpskzxY6fB2JGiemgevwz6Im+EZrtNi5LJ/LkTYUXww2Rc6DrafQvhgRwA28XbYpVELCpW9N4jps5EPVSFXFE3Ege7YFSMT2Wnh3+wkaB6pFBf6eFZ3S1kgZWNAwFTEOMD6UX8hNI4vSsoH+wNJdws+vvziPyLdVQHvEaGVmYOAAAAAAAFXcEUjFVcbPqbxRNgAXXYa5DuZD/RU+4aRGTmIrn2mb1PJpkbHQ8exTEuYki5K4xOio4+hJ/g/7z7JmwavJ2yvlZ43hWhbt35WUIoCbQGkPQpsuVu8IfXwBh4/6+uouDOBitt71fjEN1fgkzUqRZ35GbnTbke6BlDj6d5P/kDzHgmTEBsqD56g5xBmTr9WDfIum1GHUg2sEzcfF1Gm/Iq6MJfvivHPHCjXB3ZVxZSnOOL8FcNIc18PYQlaoQ4jezHXOEMgffbnHWcWiCCqz1my5RM7cnC4cxuIsm6n9FPaK3wGcsspWxAyxU+IAPdi3I9Xnraw+qGnYJriYOoeC+QXC8aP4hiVfoSy8QKr9m1tAEtWFXOidMrqZtcJ9t0oix/Pe6qEWCZY/J3oVlGxhnjTrVTDHv8y80TWlMCeRCd3iHia+rE1S3mvLAgFQwWjrxz8t0MBefHMjjGz4yLL7UsazhFqUTNVZYyqXtATuXCR09kL2p1Pxh47yEOjnEHP+dNcRXyTfPk5Uv2/E/dB35u2YxWffTdc4htdyN+OWQM0uZl2L/JkTRiVkFdZgnZnPQY+pJF1ReyYkSZ2bwZpJcuWR0fwKO3AoR5ZQO8o7i4gzc9+uM5UY3uaiIsIatXo2riMb9wUDWv7onvBIGAmwjPuSyuhOo0BnmWs9BTeGmqFCobwWbshhYmYKo98mfMevs6rYNkxHMOQy6QwliGnF0p1ngeFHiDs5w+VAfknHyotRADv8EQtKDGSd3eE55+YQh0nAOBBOF6LaQSGj/zvpyBzf42iDfyrhSEA0xghGSnBJTFltxzEWySjgZQZC7x6wMylt1OH6Qg26pg/SClkqprnerXwrW15YE4/8gek29E0njoj+dMnAHS6+5+tOinP+tpW0vGlxSQqizqd0XfGEMfqDIXjWYDLjNBOAIn6vFEr6DbxHTdD/sNs5WnYe7SbyncZot8Ldn4RHcqblD29Y7c216fMMb7QUgshOpN8Y70KIuiRIDbSjRQwNcfx+uZQ9AuKyyZ/835Ly4GIpLQ2F3czlAbRBPspdpcDi/AlLdNEz8duEj+RrcIikVMoA1bHUpBvoyBqhyTdgN3oY4QIWKY7JIq3BpGPMpz65V0p+TupVTyftpnU/gXO8hNWMdEUk25k0mmFFYe+Yjv1Qtkk410cK88e/H+4OOR97EEb2oqaKwbiUCWup3RCRlZtZ8VBPw9rCdJb7B2dLJVqs1Oo7pHjEU46uZiiFnhn9dNWXmQC+NEXkhhqr4P97p7DwqmtZ2KkUbq22oD6t+1JHglBkzkR18gqsFOyZzei+axyvJ2cjxA//bWFj53UjyOGblR6eENG8GhbZronxXnfAT5JjNImaht7+jyiZ/S9z+IGwGXZOd+xaBYRJaHvkEAWQPV60oHMMnkgzF/Okx8XDmzm1a10G/BwUtXzW8FLBCAJy4xUizsYdcEd+ZzanWXmN6ynJe7EPuliT/MS3oBomFFtiVAMD70oc3kAxUYrPlJkoOTSsO8WdrnVIr/isNJOrX74+GfATYrCmZrOy2yBakG5+Agz3GMjohd6/maA6TXqnv2x82xsCpy2r9Glw5N9e7QUqNg5yY8C5YW4UaSMM//hchMwPbPCsdbVTIOgYOCGHoNWRbV8GcxWfqFyQStdZcbv82zy0an28Y+7aBRjU4IJR9ZO2gb3xYHZY+pT3VGYl/97djJ7xLgfbC5Gqguj8FOxZ8At50sdvMUIDMknW+ap+4lRNgPQb7J8nhlba4O4nVLDugj2ckXYNxyUYz79NffEChPtALVjICk1s/GTG+emUIuob5BQASc5UoKW74WbzACbj5+Ix3C14wBBKKrD6qqFwmT5go2TzUU5BLBdqfaoLInod3JBGsEAq3vNR1dvouro8erpdVxcb4eJoCNRHDtnmeJcrUzy4b5KXr2OfDgPlBQ5lUeV9IkreL3P+xTYwznN687xrP09pHjLwY+CY55fSL1RHelljE816niVG+6am9RmQyE+pVV6t2UuFxc+POn89bzCVny2Uto+yeGlAwsWeqNS6aznw+5UONM1DAUBF5CkayVGfnBIHxMhZIDJ1Xfmd6ChAAix1JSA7TBDsmlaI/swi2cy+GTQAFfUAAAAU7M8AAAAAUFyCH+D/oNTVijWZfSfuEzfpB4/2nFJtvGlT3oxj6jAlIzf0nkfsLA+2tyKrMnaWxUVOO5TYDYDojDV6le1AmWAleWJeOIeTnvcPbonABDrBTTk3LRn6PBtO6okKELJnylHEm1h+3TGhH6C/czuvH4cPqP4aM9u5R4Qz2mfazzsDfFf8UCOUT/Cs1bnRapN3FkaRnfi25i1M2r1b5mifjhYSnS531o1m/7Vhe73zw8v23cVoawVBsNoPrYmcFydTKFRAVYQeKsKJ+EkMAWqxQZ650C6DnFt8j+YLGkKc4qroONMUnimhcSE5AwaZFZd3z4AxoJbbCYneGo9+znqWEKQG3RLkFjBhu5wngNIqKY9sa4oUIHxLIVrsHsMotiPJtlV9LpGYtXbKM7aQOfCwMb5FqT11pmMWimfxitdJ8tuz34wtNaL25J/5Fo5IqDmwttvbHszUzKHtwvp3Umxlvy0rxZIQ4sW+3QscyF1lXEm0u3m2z0yfQ+/TTutA7ybElYFcg5rH48QM4hVwTrfR00njXwtwkUezw59X3Wo9dpuL6XP38vUV+Z8pnXE6nFUkGEJhjlfG/UmDkWMgN42Avk4sqxXXS/x3wrLPRZdZ3hu5s9wSiFxRnFbxd7h6qdHPrvGiI9S9RoTYRNBnCXaoG/gUz92U6P2aaBvwA1mzXLXGABP71P5uYYw86pNTSp3bQU5bwIfAZYXOoXHvaAoeYJYuUKE9ymIGoxAcdExCx4I8nhQSDhVtBsSaumgXegxWxEYdc0zhKy0hzSYGwi2qeiTmHQqAIh9UgFfAfuoxXsf+nua7mIf5E1gQ460ykw9s7W87xnmK5niTFM48jtW2zHfV+eSMOCNbaBz7WkXNrJU5dK1pSCGH3AfB52VO2LY0W9erX6xRUhvFgflm7+jLBXwR5Tt/N9KgQkxo3wvCK70TSxuI+uEQlFa/5SLRg5tFHHV5DYK+NojcUYMSu/TYC5faCPk/SSeRk3kSNeHRkXv+32pnz813lhO0kfewzbkKdUNsczzwwORm4EBDDCBkrzB4OY7kTrbXKIlqfr8/zU4gIJLW4IErGCeFBypRFHy4CyDj82sgHC3DnO9s6h9g/T3XYWjpbnlmDVfhYQ31XloX36Oezj00QEIT1wfEo5OeTUNEeh2uBeuunvBmY1D2RY2ekC3KnFUKmPIB7b5BD6apXzJKjetgLEVlnICvXgPvyPoTIORW0DioanBhgtiZ9ROVEyQGb3vRtliP0dIzuNj4874OeXwzy5ED8kMfgZ5kjJ4TXWlfwYhJUxcT6AYN/XgIrKE1EXUtSh2xO6/XGdNswRnxgx8qoN6YmwyOFMM3swnGfVAI+Fj7b46EQ+ZZcU5NImxARAkdyn2HD5ivyi2KIER6xKX5g/SSSq8RoPKKYqHf3bOlm2K68/r5TMnQeFnzmws2j4clXyW/DbDf2idDsN41FqHzwGuhy7pJJfBufMDTCTUZxLTH1WEfpl6t5Uljb2Y3JN4/cTJpsd/yZtjbzhO4bZGwynjyH7MvPdp6gookF/m8S5R56m5yPcDdZBIvP2lPP5CFJVjogSQKjjv2ls9OB95e8ic6/ACe9w3xKYSAsEqCUdK82fzJCqYmdQNXEywvuqu/33FYh1leGQdCFDcI5tO32LyFlCp3HFTkZH5/jDKYFPv0VntyE4AcsNCPTrVmMJ5lD9mgpEsx0D4Ri8/9JDETUzEUfODEvbNYV9ZtD8yYVKPyOrpv1EEHOZktRjj1pLe9X/V1m2SVRonMOjotOW2MJJr9jxDrFLwSzJMCX/FZfj9xL452YOZeb5yzr7M5GcP62YG/sCn2nBX2opf0B6SlD0EADKxytn/EPvSLSM2yxzLqD48ARz/73QpB0wDggBWwAAjeQAAltaIer4qr5f9UFXd9LZUJ/wpCZAQWFKzX7AgDvnTeYzVwVVZvV5AHCKen3X66MOS3ZhOOiFf6NK/FeB6ga4Z1xxMuJbVWfTURn1Yd06xhLQHATALFxs+6boumjSy7sGgPv8IxDKSbF2PpfVWEfDeWW3qwLwJvnccT6/iP09Nn7Kx4NyR+qYrLkd3guArIfZ5XnGFMjS6lne78Ueb/KPzNHcWkbiaOuPkqswuWodPiB21R7K0yScjvCXK6wkor0Nun/77q8VsejGNSOzriteOhZM+LBboFqrsSsiWCyIIZKQ7hlNQzzpftaANNpF5A9e5F28+A6JyDkG0Fs7ScNyYOPToGoProJMuI1LAYFxTOEYw9EkmxgNb41hBucu+xC8jwuEqSu5n64eeVrWtw+FOJ2XMT4Q6hONsjWN7eSv9jl9k4DGAqEa2VGYvZbSQLsKmt3ENenDJRI441vQJI8RaMF4wqyzpUlHW8feTOHA1CnSCtQW6cAZyMUf9yrt5eHSlUAazIr29zj5a3yw2KrNTTR1Aaxj61559jM0VVyRfD1+N77qvSWQuXpnuU+bPe71Vjg1AJcdpSIQanqDJ3xs0c1prbaK5kPIQfgRAfznF5WdzZogXSL4xwqbjaiyUtHedBfP4ZRGAfIvu+geLHUXK8vla3juBFOPOsPqvJjqsLuksN/tqrcZv6B6EQhgno6kAaxOBnzNjk8U3spOLCNtEjem4bXLqRIVvJT/JDDPYOR6wFwsdWP/15aVAYgJlRJ8TXghH7TcrSgLX7wZCJoD7jW3zzaXVEvK9Ulb9hrVMuxJ7+f30rPdEmlMB2t85DbhhsQBdVaT3dXT/DBo0cONUBEEbYu6H2Vaw+tNxW0X/HuEvNK3ZX1L+qnvlg0x8Kx8vhBHS2Yb93mbLGb6SxVkziiM89Tm5IgGPVexJ4rDX7to0oPi1U1BfyAXD1LCwAdOEpzq28r4TIW06Ilr1fFi76HoBQOaZJxPKlwq/uoWnZKK88+EHTc1B0hkWkfUBBYl5pm5Y55bEh9Db7kmIJg56y4gNYmsA8TuCyGmv8F2LMoVgT4OwGE051NsqWylta0ntpgRa22uN69f4vvbQyhJejsL5WBoVl8PMU1hAOCSp1lh5dM+UvxU4mH8FTvbBXEQV3leqWU9ahlmpiFRuIRpyOW3N4gvK4JOZosBsuKzXM655e/mUIfp07IJadbThWtfBtoH3bJKwNS/OQ4e3zXnqnhTAVc1nfbAhvEQBzeNUElbz3Lviwiq81Oc5JzlCneZFSvfAZT3eO6J8XFCevs7+rzzKjZ/DTxuqbxAHC92QY3PbHTig4g3u4MuZP/65+FyxC+1ViFSbp8fa/XJQmWvrFdEZDuYBLAGr59HUNY2PLot/19ukut3p0ebjEC0jWgkH4xky7LL2qJUJS81U4U3svxen8kc7fMB1W5lc+h/1EIYvOa79nOMLiGRV+JRTFHX7VO37zAwA5OPkmJ5Y/rp9CTa2X/xobRwC8sIMfpuublCMbIPE/mP076/whPsnDIzNdjhOf4YynCgBaRCE8scO0RvxK6GoaJG37cOWFw0zjCkXs9qhw320vsTeSsW4XJVDkX1nO8ns+fPI9B5HMZ2ZvR8gx3oevkZYlOtMmFu2C7Crj6WyAqY7aOt1NQbZX5Qdu7JrllM/EMboJnUcTO4Hr5UgE2k/0H56+Vd0tYEzpaMu0Saj4mXIlA7wV0waD6M5gANw3J5wkqZVx7T4y9AyBWzu4wOXs/S/+xzAVNCYqWPkXeJYlzmt7qEgmdGdjm3iIu5ghrP///vx33gGXVhLL++GyEg12YclP0Vf5Y5eFh7bVskIFTNXmoUgbmuPG2WePYDvej+1qZXTdqFy8dXRrZTGTxOmP0JglEnMnip36iWBgjWaS8EwE/uct0A4wNWqP9ZqS3qOo5hZNULoogI7RpUY06S8KQ/jTI9cri0GR4mbDe/ctmz5rtHw2lUfm/VTOSsQ7BvoekXe7PXa+4U0F8nXTsNSBKffQ7xw1ZyZrUprojpbrit+ly8B4Zse1V+kuUqE1jsvrG0veEH07j4BJTUdPKrkmeGnyhFP2TOzeoCb//MQ31TLZ7coc42aNIrI3T6I7qFN8eccwQOzIqHhUlO3zvPOlQSPEhD48YFVfNboFQivMh4e0d47v650WjsHrjQzcnWTYthBjOmh/y1Ol5kIxfgicxUHv5T1/cEbW349ctP5athF5hTJDhFKFa30hDudY0M6LLk6kTCqyGzrziwgFKQzamS0TLb6g2K7c0l5UA84eAq98QO912mo7rGqvJn5nr1TfVWINOVHz4+E4ChFfw8F3wJ30+0AWBh1uGW7SDrCEdBP/T8ExRKR+VJXZeSfOH9vD/2E+VsDKArKtf6MgBGxyblbqMq6/0DCcJylxplWVqZdv9sYD3VlfaDK2Q+x6S6W7dNnYy7zdtUkzHBX+wjioqzfnTHCgGTHTWXyntKrP4L2mlZSELJwlMeZpBKk6HM7h9lrRDrdV4YCNct+atNft5TkskJe/YMy5H2/ldOb0noYOE03sdbh3xlRUngJiXH4mlucUEAlW+KDZ/o2dj5QdqoiOeQOUCjzv/DwgFJv0p9oSDRyhL95bD/n75/KU7cVu/Q/f7sV3ZkXgByjlXOaICS4Egz7Fzfbi24Mf5S5IvY61lZraAzxEy4tRsA28jpnb/sjp7U1NJ+uJTNlbvWlJTCjZa6ZFGUal16wgMfm1DKoBhyQACVHAUQnJ4kBc/FsoS3ykeS2LsZYlXQGsY/tLrMUdf0OqIvs2fpIKG17d+aKMi+/KYL4U6Lq/bxAHMfiwQwzfRAogyqb/VESkezbtVHyRUP6A9BGqBi2NFJfJaqcXavBl4fI4sWP10+y5MtNeWra3tWBqsoK6u2k3Z6FY73/qRI2CouxkaiBswBJfO9NFCPijujuCp9xEC5gk5aH4Z+j7dZdlcxTMnwcQGJByguDx5rMGLtMLTnnRhwwBsTO17dHlLCwdCikofDBcQQBXZwaW0slearyaGiuI5B8L/WryfluspjGQ742taHCVSjPTx7sBfNKUki5qB/0exZkotC8ZgVMDjr10n4He1ht/4vUzs4U1+mfpnHAFbShhIR6D82uv9iQZ33ijL0xe0lD3g/uFtdzdrKubZ3nMRb6IiAchH483MyLuJAIXtiS/vaXcqO9+edj/lsXsbAIB5LIPuO2A38eG9mtOKuP2fUADdymkuMrZKQPzUPbpfaMKJ2l8ZxTPhufvI5SS7YqRZTcDJfB6NgKcwUKG0TW4kIJ5TUMeQwLCmmzRnuoSCAa8/LQOeLCgA0a+nW6tRZvZhNB3xDZA6ADQpi8zxXebsfrVqvOZcjYaZ8oKd7Xw5PhV/U83PxLq9QRK4ftcDOM5PL4PD2QRfBh+TRZo/xfJHtq6Rb8yS4yNMpentP4nhcBh7P45Cu6xJ91P1oABq+rBJ+O3jz3ldD7FBZOldTHIt+oYDpdCwZZORYEMWs7frZmiccf0KM9oCcToAPedfGm/d/64t8jSFBXVPP6dR4sZ8rgq+u1BTzb/4MVCEJH3bp1laYVb7oBgyf50Wc6zPztarGQQlV9W4Rvix7jYg1EVfkKCl7c8wSGskgSt+y2MAbpPHAVkrLAZfJqMgLg/lhMOLevmK5T75ZweFpWUFJBSyu4dn2mxzDTq6168oSQW3/N4Xlfi1FtJ8pbcGU1EuuWKDTyaq1gFpuXJRthmJszpjBQb03hZGAnT7cRfQ877h8yBcKaEkOQuZES81BaSsuFCjl4uf8dk+BCsGxDbtY4Lh6Kwl7GA+vrhemong94VXlx734P90vyd9p3PwTTs7bmt87PNPwbYlw/Jv+rt24g9yKShOoAT8ceu3Y7t/GByfX91gMvR6ou6rYOU7UfH00GIgNr1PjsvvpBuHBm/yf9LPy7CzQg0Qqjnlde39731GV9tmbKIeCJA2dnwZBzMJio5fz2WNTiQMEkQigxb3cvrM+csn1qX6q2FCdOVSAXXf75yAi+xpxAP86OuSgvXXTEUf7MSAVtqFM/uSYaWyC3a+NhQVCcbGxWX/oMX1W4+c9pmXL3L4l4ObsZaM13X88jndIgcySvMuvCbPQVZdX2JuASqH2e+G8d07PMYuRRa9cy9d41rB6AtVFoVAgFIX08xJT/7zC5/c2lOAeKwZtZJgWqa3qfeNaDEdwQ9oTHvcH7STEcghHDksNIP8g2mm5pqZK28dZSTeTtWZp3vFBeTXZhM6sdC5lpB3wVfe6rbzkHy0UzwOCfknFmTh0eUjD3GbXNFkqJm7u/3pnbLqQfebvsk4KAzAbXSndmcU52k8bnxFvOq+UdiTiumccgztmzuHXTXK3WIMjpWZaBzc9m0aGrK+mWxrXwbQihZ9ISCd/l+VJvNn1Txrc5IjE76BjKC+RO86CxsOg5Gt1uyYO8KWQ9nRaaOqiLoXjiprDdLvuxlv9jT1VnomO4as42VdjFN+JJUGvfHFkgX9LY7VSZ77ZytqaBTiW9vYNu4G4yPt3MXt6dtgLL1kAbCt85NsQ61DvHeoR4B7TC+kfGgjQAD6nsrR8NWvRdrzF0weMpBkcxXZDc0sFvVof9nLz8v+xI2h7o3gqmeTUQ+ibz+M3ju6BptTZliaLtXKnxSveWFKa4mZ37qrIwU4/SQTGNbDx0Pcxh2QdTB72hxV6qm5bP3gY4g8Fq9VpF+xBOe2btIk3PnB0qqqntKZ+D3EhXk6dp5Q3prO9UutUnQmvfUWs4XFpWOVJ3vh2+EDcM8Rn223W1Xh1xRKAwfScG7INpUgzJv0S9cHxnZyQTjbDUZJJ+JlplD40DzaloMjq6ltT2enhXJ3sfQEVDS+LbU/wBN7LFVFgqcjb7R55ga3RoHVyEYGz/4CyfvMhMF+eQYge2lrtecvmW3c1BlZgotGeJdhZg4FUqQnOgimfXv4u5bWcIG2BFWxxCitECc0lDRI3hp+cwhznJI2yT8m789DzB2KxzCdtG1bVAZAOWOwAfb1z+vhPsqiGn4iuuIOeb3j5/hOIEbGD1rlof90WpC47Qyl06T+m5QznjA/Gpabtiphs45xMIIZYgTajxHSrlizBBLvX5+KJUXHazJyCXzDMytHTRZT8IxFKMT8hJnKLS0Ht6XVIOukYJLMRySwLh0XMgaM8EelpHiLKhg6eWl0O+Ndw3lo9d4r7zgbQmg5dGMkOajo2lIJsYHIVyRbC9HEq4sdUNJkLWgut3pASSjYJ4iKcike2MbtDDQu9xXanhoZqDaOipfJv86CiJbqmdKzN0cO2TkZTUChwBLY6WbRiaBsdd2qJlj1JSrcx+a1c4D0nPh0yjHjBUvmVSFVL3SzPsbCC7HNbijb+uem1/QT8Kzm4/ljKOwt+LwZmDjLh9AdzUeLoKQ7KfxjOzBB9ly5mjWO503V1kTdHPwTRMaZQL0PLmQBQw2I63tog+eOMbraG7Z7tMmssjs1grzsEVhA/zADiOssvmunHNn71UgrLepK83aSik2NE/mAOl2PujjNsB4tuxJ8XqDQdfimJH9eyWLrgpVR6do/i7wg7k/bNBnHAYdozndVG2oIRme245B/XuBoxI0fNgPVhgZtCd2ZJ3Z2qk+rnzgrHz94Hr973MUKM+d/Ry941t63wiEFejSyAgOUXDVj3/aGYCcc4hrFMRF99CdJMuUvaht5O+DQhJPsKKheOoZvjD1/Ky8oLRZuh5RtjEtyehDUyIRTcSBuNMsWZFgRPbY43jZr88se4HIcxWwt9UoQNW4KtIigQhlT8QMrDKRw/TLmZ19O2Y99HF3Y7tOMB9hr8CopAvK0U6HeBztHQXzCuSwHHPPtPP40JO/PLSs8gKbRNiNYz9V+0fX1hwTlIR9Zi6vNMAXLLbHr1ji0PUPBE63ybrfC4VBzHom7SIn7fooY9Z5ewgk3ktfDlOD6FnbI6rKtq7BLyEyNUy1ro2cLo19eUtAxese9hJoY4+P/c76Tv5IDg0dSvv83RuiU9GNjmHlIul972Mio3ByYVwvtI8Tur9tONidEYSJG1U+XR4uRnP09NCg9XIVeALguZUHzoLx3MAUgpoQFjxleBJc3jrLEP/7mzjAVRhotit7/4WRY8b+MEysIT+AKL32icWP25WDFmGSbwOkTbM6dX4LaL73dKQw2qcU9PVvSixPtY8K8Cy2Uy7oDKScNWJpqbUou2GzSoqTEaIlRGIA00o3608A0trQ2hadTaArH+CxsHlN9NrhC+roGqTcEbBCGKsLnzVO20ImoCIoHAceIfOfwHvUd/TySYkB/0JmIVk94n/SX6lIvX01llcIWMHoXWJsexEdTZrLQelRfc+tXHgfe7NEjtgnWkzkvIO8O2Mc9ZeV9mP5568jZLH2BCBTwLcK5I5GQ+mpvmDW5gHSBeMBgpJfTfTMUJa/6IVOK65UvaV7i8S3ZIyosgH9JTd8qczpVjMKzT6fGuyylR0Bis8nqItJbBspf2aFM+OP+q7flnicPmkieIp7M01RQFmYr7LrYEmmIm5ittMSN0Gaw4+H/CY5+7dNEVi7fjN1xUIqrgSS/C4fJguUe1BZfNT1XG5+bOyWOwYtAEo7TucPdJZp3q8500iIYRsrqh54n1MUd9m3/1zdVTJmjlcry9San/KBQEh8zHNhtlQgdFGNTGqhVbHMYjH33MyfXQo8AbnvKfdoJSkH2V/HAL/hn3FlAOmoEfm/leMLHoWx0In0qAR7w7e7MvWR0TlFLitV1fF3fu8nyiIYNS0tXO4GOuVlAPGXfhd6Iidh/W3Xf7wLdjndP9oK8FT5MN2/cch9e71+3x6LLLjnqhdyGGH0xNlliuO+Gc5mvZA/+GCMSOKjRWvymGqpHFF8q+Cz5c3pVvMbgz0/blCv7l+DNXSIWByu/OHoxJIpkBbNDv27r+L859mh3T1cAjXx7H5NSH/oeoPc/p9VFh7iRTyxC8PGP3S8uF5c6Ndq91c1QSpcLYt0YHIxrvZ0/N1+Dng5Mf2h/+MbwlxUB8leytMrvhm77xHju9d+tK7vRFLfpFxG29Y5eeNxawFgeaSbKD/3b+noI8nrXorBd2v1Tb+BT2mK31puTLEFFyhlZJrfL13hXKRRouYqvo9+liirMbCOMSkVA0pOKaT0OLAE6in0Lkmo5B+IFdIFihoNv0C78BeaypT4quuvTvJWi+22X0JeBGc31MCN4t0HGJULjErUG6o9fMayTbdKOTtderEV4lRykwD9iZyEo0E7MGChhXPq8r+H21+p1UwzTDEfb3Mbo/Qn+KXLSNUb8c+2bjgiYklZnywQbC8XQe5QSKO35GaCMrXjj2KYx6VnotP/Zd5S7/JA+JkE6VlmzQpfXZEfsqB1CFQ1eqX/qomYQS+ti6xyCB+CU7pwe7FLZUryLdlAdyRoEDSXw84RxhVKfRWD2fjELhmQOSHHgXkP/dHJP5C7Ax/hVVsnhI52+5E1T0kc+bZbwpql6MUVs9pAWnJp7H7KgPq0wHnU5N4H0yjFHkFC+CqRrwNiVc3RtMhfConrSPrrK00kxYvwZgR/1voD9m1UZUTW3LOZq+biB3BlMHw1lmmJNzLNbqQNzCyYALWSW64wPm0kU2jNa6zFNhwCayPBTDLPVC6bgwLxpoWPo8xxP0ler7/+fjukOcWhOCc056oAyKHUfAtenGXVBYmhbX/TEMHLN2g2p7lQOE5ac4OLMIYGlKlDyVR0ct08u9jrO/fakt0kB+HXBdDRQHKqTwcYd66U/u1T8q9G3pcACHfk72LDV55nquyu90MbBPNMmIACo2tOAL6DSK0nuzAacVG+ym6nu1sGOfWkDXqJpT1Hf5Wal+PuMM20rzFIIrXwo3FwZ6y8GykCRSFnJiAAdJKOlr3I+pH+2+hEEAMkAB9ZeOdPTc3jQ1xj17yctzn3IzK6V0sc9H6bo1AlnREaxSsVLagdI6kPzI2u2PsrldGH24+PWSkStCSwjF5BeAsr2MBK+TKbFU+C+1CQWO/c+Pr97NZ52eI7O2zEduIJHH9xA1FeXe37sR2Cw63spuEQCuHTmYPcJeSlQs/flw2Wl2PmvFage35MSau54b3WwE+Q340z6iQlvcaMoZU/MyA2pg/OGfZ9X3NogotHQd8Z4XGCiskIcdHqGY9xiRse2Cxcuq+gTfkPjOAI+P81A3tHTsslJ12WiIAfFfd5HxDaX0AHNhAm00XiDrrMm8GRd/1bcIDZ0CySkW0K+Bk9uP5QgMwOz2qinjm+CXlnUpwHCvoG3If/Zall0Pcf/fZP5w4UpUN8rDvzlZ6kVhl5SS+TVxFHxF/ezPJwJ64vHMV+FqRicuYukyABB/To5OZhgYLJg3wWVnD+aWHyURzEuXLqQ421q0HEAU4dxFDUoHALvtMCvz+ivyGdV6EE2MIYInZT2+g6ypueegi1t/ZnuDfmCMC6ZhgdTWqtt2LnC4RbchQhGOhyv7ahkOFG+o6wIXkpprSZZ2+azrpGNXuct1lvjT5LQ2USl9P0SqOpQngiTJPxcY6mK1mz9iqs9bB0ka0IAVRT7GQityQfQbs6Ca549arUScHZJ3fnauMDOJisVhKcnb/6/kBAuxX9A7n5N3l+RU7chN6m/Q5dVUSMLPxJxB5O8adKIruHokCobsooB2x+5qNsY9UBaCxEIK4DkyXtaO1ms4xrAkeFwapqDxZOR67a9zb2eE3HU3Iu74GadTWkTbX6EPP+4/CLn+SpACsCabZHD0WfudQtwdChFmr7JDU6YmVozQ48g9crWRpBPASLVefu/QFmDuNzPXjUwx2U9fVLCFxaC8uYe88krJm/5Uj8MJPy2ucob2ivTV47G2wUjdFVzedwuFPcxp/6qBmnQADI+Ssg8t22cctRTWZQiP24+U7ftXvh/2QX8b9HZ8d/eusrvHixjaYbMWMepBFfj0j9rNBthEhpFpY/PQ+XEImQmzPJX6jZjakH8zCtUwaLlGsT+iAHfGrqyvjxv+BUiFLeQb9nYk7P6IVwlJvVS3z5dvBMBgpvv25faeQJnldRr6hNRNW8DWf60lcw3tS/F/PKC+oXUBFFKiCdU5AeKKOAeCPkQ3+krD2NA7OfMm2LZnL4tm+uKgs9PUxSBYL3d4b87Hg6vpqEfWVWesDbSfBAYkoopo1zAmWn4jln+DBfbUSJGPX4af0MzuyP9cITHHevfBC6hdKHiw0TiMHwPlJ2YJ3Yhs4JXJkNOcUr3Xh2epDN4Jo2ohKZjxBG4GwKqDfkGgNBXyS7c9F+vEiWyKyxuUCIEbcijakxUa5qAWGpN3HUHqNddH6lxJUilOcMgqQUAGTjuTHxZRKd6eN58TSYjhFEgtmJuDkXNQFREsa5LBuKQxqEBUFoI1Zxhm2WWZw1kRFkoAB5umNLwxCKHU4t6aVaB8FNFMYrfDQBQyi8EPZJ5e6bQ5VNFPNGOUO4eKPTY+lwRKX2WTeS2KTL6oJe6EOKhv4iRo7wMU2czEo9RZLUq86x15Z/pKcEhJjyJlVWIIj+kgIAqfSRncbj4TsU6c9Mb/K0QBaE34OZCTcHWhSZEHQ/pKqg2b+v0UWlSPr7cAMAfDFVEXnPr+dj89btPIo6nAuPuCtYvoYZu8k2aL/hr7JCJOeKG5tIzrVCnDbzqCinU1th3buIdsNoMyGiSMgxzaebpYfO45C+wCDEg6H2nz2fg0RNAUDdEPp1WbLkUm4GtsRDAZc9IUVeDHOr7DNA9h0koaraso3b3UasKgdcYZBPdXBdBlXYnE4v2anngHqrvk8iQp6rpHsb2Dq9Z55urLFzOSj/rx96etKrx7q3CTBB0zMEmLbWtj6OX21+eqXm6hy0nqNtt4rxRA7/gl+yAv+QWTc8xhpnSLJmjEEOxlpafkfp/uCZUS2u/t/L/g69qigI/1/onKdqeXoxTcsjehhs7Bmk8gfJeFW8HOEctXIBGmPj/gG6lpXZtdfsWDLDYpYRjlP/UaM+OWri8OluBe0BaVr2MhBv2povkcQ1IyjNRNGu9ASNC31apSdkFKnImH/DS/eRvxv0xzaSkNxJGi4N1t8W4jtHLMtE53Cf5qjN0K195ODG6hWnMDl33+rzUYHflSx1pheerkJQWU9yhZNK5uG9LCisHPucl9XGYpAktBJWqgMs6aZmoxW4WAvlGpVb5FTf4/BgwPSu0rxnzL8duAbcgkyWyyvmSv6fW1ls+QCveZmoCIUVOrY6ZT/HKCXH2F2NL0LlTA3qG1s18P9DXuomProvwSAQsFPzQ4NZBeDYDVNF2/r5Nf2vcpPAzvrL9krGGQreqkF0Di5BubCE50dDyj1q+Nt1pfoohD3QVdas5zBE3/H7Df6+JNnVtowPP6qL/8ShlFjvfQsawM04wtQZB+WzSecQqv3dCzcH8/2eOuwzl9/LVskSr2ha5gVB5Vv5m29uXF8CWfB0XxIissEu018U1PGzYG9/iCipCBmXKQjKghksanCEvEPGfqrEG7owoqpPF7Sw+FR5pXhxfBVdwIPmC6bBejcq7rufWkkxYAnQMEmVEXuKzEc8hE6fJL9RDCgz0A6KobZMxS1wt+SzoEuZP5H3YHNAnwFW51mlyNEfhQJYlVaPFyNRY1S5MUC960+BNeoFn64c8zuHI3vjpYrIeMz1UBWgJB26DebiNTTobM7NtsU1V4VagEYx/bfQbOmYv+DDJDZiU2uWy803Q3+4YBUh5L15Duk8z25pQlb0Jt8Nhff44TWTQjMQjwqO5rW3rsuxkH/jr7gVbXqlN3ecLVuwbBoR1yHXj48VoUI9fwp3RkFkAzJUmATT+GVmay4uuu7JmcRd5VnxmKEsXpJmU3o2mRkQp/Ns+Fu7oKwTlgMFSpu9XsZUROlsmaLn/GqCooIVU2Lju+kdSgJ0nqE0QfSKzaeMUhhpxfhRZJO41upw3ywIpIdaDYoGk5kV/u7NeuT0smLlrisFAkJQ7xaqei0hZkq425ckABkFSuDx8d2Nk3DzJ8iLsV5iooP1j6uLO3nwwAF8a58HrLYdHGoXV5CzI8L/PrG1OlmD6w7VpVXM8rODMbGoqiQNoV4+owOMTomdcAnpQAvEA7vPP/PyjcHIhb8oh1GBHN7q0renaun6HIiT/r0RtXVE15QALmzlpwNxKtHenGWKlEgyzWTCY+fPqGS/gdZ+bRVaQzZ5ZPY4HrphcI65LkrILAN63Tay0Xr4NkOaDkkJC+R1o956kBaxTGxpQhc2UlMBKrCLVXWFd/KzxBGSIwKUo4taU/ugLbsMh+f4ZfFfASx4RU+UplLkQo2ar9I5njz7grkm9tRY+2KyQjf7b0b1MZ9URRqKPmZL8cDpiQWwREe48BQJ1aahDYKVqbhtvtx9aUESTEnEl+wbQZE/E+TWPe4J3mqdQYo+UIA6q73UKPPpPDOYdDmcQEK+6UZv2Nd35n9wNaaPVUBlw4QDh9cFbZv+6hD8+0QKaPvXZl1mfP5NFrXcrjUKlOOBlmx/v4kIrqf5dz9vJ9QValIs1GxUhtc7HWuIGnded10LVtOxiY/BIOlw9xSW8xxfqEQoDYUWggImzXZ78rk+O7ijTcBBaw1/ueaxX927i2OlUVKcZJyRip2/yudtBu56y1w3TlkhaETyHa6dsloBr22e3GheyT7Mthdw4XCHAO95Fxz/8jYR+UesUCfFFFp5zQvpQW4aaVXoPFehVBLODM30pvaVjKtvFECOzk/gu5G7tS/X7TLoRuwqQqxa2pA7eYwvmGJ1VzMQm/UqttxAbNyGujyD7GhZ+kaD8rviEYYAN+trA8BjNPSQA3bDI0LjLGA1mKOd/96obcsrXKq8EsADeI/LwBjuklz2np1BbOIWGR+Y5h3KrWg5yz0w3UY4GeEPoY1fb2wVv77FXSD6nnP7X/ebEQG78CvDrBwdE1zMuSRqajvTFZMgHjHhjDwmWT4SfvnfbFJcGICWx8I+drFegcHwIPF1AOzxPJh9HI8qViJ4T9N5iei8JySto7WoOGXlw/+bJ7ZHeyA9yg7JK8o+BID3qpJzfFT2VUX8Fw0tuiKAfqS+6u0Z7OPsRyifMWCMyUZBaZ/obnHcO3gzypq7I9r+igOKUHHJOoH/4Jvu6C6rZPzkPJ06oMn1H+bJpLQPY/3pukNQQWilYYmvbISgA1eos2j1OsWrk4aibQ0S2okfcu7gWj5g9sXGfBVWJYX0XEu8bjgwJ27CYuueHLmOEdXiVI+H+UigHdv70eq8NC2d3Ab2LzqOiJuLsR+0AnYExx2LC8OXI/uY/pwVhQiv8SaQ+0FX9KsM2DMVtp+GpLOIr8YtmMoXKwU4vQUpahoRYCKjlCAcsF50NkTsAUDOXcfNZQWyoWk4sD7Snxb1CZMqNxQTt57+t4rD5nPanRknoPcl+r1reVMC+awJa2mqxW3tcTa8pcq0xDxgZ/MwtLCKPhIM/Aq1ld+c4dHQD1Xg446FQU/rkcIZcIHXM63Sx5NeizviM3IYG4XRHbYdYe6b3HdFtnhNfmctbKTtm5hTaefVIQcp2sdAERZ5kQcAH1p5V7P315nQ8BU+fQEhn0in25IDSJlU5gAYH1scq9oCwBJdAA/BTB1/t2XRz6gYGwMzDqUqQHPr9Jcs/g647h0eJyuz3z28XlGSz73Si0xklsCa0Qf2YzbjWfnkUuLuBzjwINPwTbIp8QAR9NZr0VGkacLwVkNm92VR04ZO6k4hNG0Dnkx0SJc3tJa9hepj8BN+R9Wyl6uEsC7mt9/1r+KXBr5REHPTkYIDf1CvV6d3gPgYrvPfmUo+iiXyM4oxTaAUAnuJ1isRB6g67/U4qAmPZBGG7F2OQQiVSaTUei2794+81ZWEyKKGF/PIHcozY46qkN1nOua8Em7dcw7jFPtWfB9bmcdO/BYNgS6nP01EmV1NzM9s6o4Zb/6XiW2stxpG5nD3focZhkQ4YXmeHgYKwgO4FxxTsLq5ICBM1CCmWyhROH5Kvn8fBySubY8DYQskRaL9ShCXEF/oP6yMrKjwzm2jaazwFYKEMqHQAiMn163s65WCIidrCmpjqx8zzFfjyofygkQHFt94ug0FxrJl05O0mdGE6tFk0kNPNPawEw/T1icfj50b7iNDP/9/P5NrvYh/VAZLy3Z6XwfMCYLePhPV9a/uuB3sOCmeVqxJXhciwO3OYw2lRIAJ8Hcj0DqSY1uqJrfKgu54F2sMLVmF60/jDr9PiwNBe0wNeW5/puEmaYrBKVxIPrb7wB0elXzCR/1CX9m36H8fuHtWj3vvmNqrPXxRTegwLbCYbBt4TX27q0Mnpqt2isKp+or/iSyAmR50ZZYTSuo81OI/Vc8Se35EGFecuRqQRSlRAeezwFVbhSraI1Ij1v3TMWERme8dTikXeKXYIzi8hQ4bxYTpP7UITf7/j0j2jgolxaAWP+3ocP6ZLQVDptKFMgMuaDhfa//3fBoYuEzvJo6l99WNxf91JOHJ6qSc1h/3bJmTxq4zm4Gn8n4O11mx2YfX1jRXMsmvTVa66Dvg7E5teecEEr11aLAyE+5GpW0K5quUh9XR/Z5preB9AohltWTi4lL0SrYvGsobfya42Z819IYjQsKjtEIx+zAoBmGpDZALdnnlQM2kBION8W9cIBc1+WUzloAqrtIm8xV+CqzrKRNcQ+O6FH8VCiFtsu2bZNmvY3shl3S6/D+ZmYe/fnqqRhjDdHmlB3jh6ok+zTRGbzWSmsm6J/Uk4RaFBvBwt1aS1gbYS0bbbijJ6GGIeGwMJQ+3s7YVjtmqUzBply/uqQruzeuiTMCJ712lYRzUYXt5PYEB4mwaqg6yKFLXvKTNJeCImmDfhJ5k6iDaHrTUYKLr5HKgype4j8hWi1Rq3w1ujO1sIKZd4oD95m08hvypY0ds0gGeCh1Y+Lb56C/dObdrSGVZHX4vUwdSzTMNwynT+V93ME65TDymnGMZdRG+CQlHDrq6LxSajg+IAG+HZ6D3d45Xfcp8mdTtAGl3cc8rsIT6eI6KR/xpwMqFOuLhzHZnjiEgmKwli6ImapfMAPChA/M7lS/9jn4IRSJgry5li2IZBgk1CvjzBmeeY82OlC/9mUVI7BdrkGNKEyLq5700Qqc91h8ccrf4+Unoi/fAw/lxospqDrlGV6JlhYNct94AOfw29r6xUXLH7WyB8x44oZkLP4DzOfL2exIaB7WGda+5sl8ttoF6sCk6cUWcdSLbDj42IQmRlH8yq8aOBA4yaQdtZdmieJlumb9vr7+Kgd6Wv6wkgV1gIOUqGtTE+V8I23VSUuQeMqVpI1cwbOUeUK6eFb6jO2vdG2Yh84NArcDhjPWUyyFyTPfYZ5dvmi1uJH6W4WDzNQr8Z9XERbeh6cZgbCCepFPjeMVdnvR7jn9vOgsThGELLKBd6t/6BPP92CEEND++7nxKiCeCNREFoxkIafQTG9WmIpwXD03UjKdhMoxWFVUUQHIqFWuyLVqkUYmVdSkD8eW0YniZhDyjLymOqmrYaqOa/l5+NzqUFy3h82fIHNq1s6kb7DlFpIqOtVNgw+jXi0u0MaBy9LKYGx6s6NkDa62nGUuf6vejU7HC9Au1Wte875qsGafMTXy/Guc6DWHIpD1OHZr9UWofsNk2aLVxGtsQJ5VuiUTRTEdb8hEaHSTQP1oX2cBTDyhXAsnZpa/Nth0/IZgYwHFERQSdKh9uaYWYsv6ytybcqSuJT8VTsDWNPVwECmQo7jIkCvlx4jf7pMav0eNVRnUi8PbLkh9l7Mx7j0U4uTYtkN29rZa9sgfWpfzXsq0gBPii3P8hOAzVuf4aGBxo4o2JGZSzvW8univVAQbV1qwSqWe0/9zIEfDZV1373uWnu3oa/Yvu0PyY1R8an1aUtRLNBi2f+fXrtjWZld+puOtStA7dqXc1bXlXU3cCz2W49Wc+C4dlriPFY0+A6Ig7mi33k3wEwwjWC3p2a8zke8S2WzHLGow+0Ws9fZxN47KdcJ8WZxldQHM3IuWpbKQOp2z+LHnHIqejn6GD1uYdWEkSpgx7HyahyRSMlsFHGog99YEILHnkWHZsHe8DrbrRXEYUtWueQCrD4lgkBsA0fecZviapmpdrDzN3DWN9dCxcSFM1SN43/WACa6/XdbdgV2jacyRDiCBxSjvkYbw2EKGHYQnID/FQ4hYsDMQq7Ol99OHmd+jkAofAXyVfhkTQnFgezhicczM2m8VZb73x3Y8aeKb1MKz29Gq7q07N2SHCCP9TAqXE8do/rcj/WTBEb8THZtpF9MxUWIZcclvMJgQ8c0SM7yRqLMOl52iVfupJEdDr06FgPrS5y4hPvA5fCS06i7bodmQNR2BeGkiY/MWyHm+yhlO3Xx0XY0rpCdja6tBX2MruEXJ8aE/pbgVf+PfOjUUnxnKRPWDgWt3accsVDMlRBlEaRsClq9gNMJEngoQCJEiRWfH+fiTsUBhCptrdQRuxIRHZC6TkrcBftxl0TegmCF7vpGNZ0f902+gjgEScBPr6dN6y6FgwSx+g/NvTiYiyVjWZ/PvIea1oQQIxeK9GZjjZWZq4P0dsAK1JBuZciCtR0NcDenVRg4E7r4WFVDCnApD+9vxvAF8PBoaHJmqqtgnENaGY+BR8otO4xS2YcH8dn7juMEJW7vlFtOpHqg4tlFpMb1Oyt7AlIZY7pz85/07vvPs8WBcLg0Pa2bnnMLwSwbCp6kHZORd9HYrZMx1hPp52NztAxKsFMDw6O6/aGxrkuZno7NfD93HZzRFVTT2eUUBp9C+IsRu2NxUvxm9bnxzjNuvnkZ4KG9Aayekj4zXkfT56Zsqi7ZcWmkwazl/oEKN6YKH3Ju62hY/s73PVOBszHRw9FTM4v63LEueJDHK/fVvUDGOhhMPcmeVxpBfB8hMCz81aGadIJngbJs0ZDYQlufEkTF8VGBjLbGs0inmzSGx7N0eVHdT7XlAp4bsZlNGfe/kzGgeVtZkgAhb+6bqB1DVbcuIcSKMzPVTX3n4tTwsZ8+KXd+jDG4XupnNlBmWTD2nGIK/HUXeH4hjCnUV+NPSmsxRepeRgtflja6PV7wyxeoD8cH4igFBYhyn64C03YCMO6ztSz6NddSlj3VAHc8+lKtYC1eJ6ggEy4pS9b9EwZ/D2BiR0Ih0BMW9YmR/+rV2vR08N4U4ePWJSgRaa/Q/EfOJ3+g9c8AuiWOExHggsMMlQQW+qnslEpac7rjaJxWrqZW2jIlAS1wpYZ8st1zcAactoi6XCyUNGsjoGChkx/cvGs+zQHd2TM9lDlCxVxtXrTrjCeP57DfAQkuTB4wbexih+z+i2tAY0zl7BdtvmAPEbWTAHXRxoff5sv3Y4j79pch0LnyCHAqlyWST/ki9WkNFhUekFIzJeYWJA3YaNXYN/VKdhVj3mggiU/da4+1zWLW38doaJ+02Ow5Q3dGaLcCS76Kd48iJIBnLssF+81qce0IfBjdGjHjxSmDB/F5kMMc9Xf26bPLM9/cScnWpNWIcngBQmuPdI75fXSJuvuR73St8tGeJzsPRnIRfWCFEtpxn9mlfQuLZJ9BrbLZLfFkVNrH11rIW95o5loHIq4WeF2wyjmN0K0nkAwB1z4jix5atgNQqSMY7PS751YUzcDVE92aYqpngrb4y0VjUVM8HaJsxomB5dyTocOeCbGQ2FzE3v3UphCHJJUexbZogJjPZB04j9NdWaUs3g611W+waTiP4oS/DD9UyXCFWsuqjlKZ4eGcwCqYCMdyskpwwjZ7El60Upw6skOWG1ofxxe0/NUvqA1qswK0yQ9T0KJ+1lHxxyEjMOQXAU4wpRo9yrqpjrTOIOJg0gv88wxeDelnhAQhiwik67oksbCM6ng5IJJG+bNZBknBLSwbaCHFIN4v/2mAOmlXtvlOUnkDS6KKLRkxHzrx1ghnkqtUI69rfWoA18PlM7MvjwQgEbhIcY6u5YS3SBebiVSZw9QhctCLyebarmBSenc4ASvJz7HUaehzsFBt03fBC3GY6P8s9VXp+jrlWKlG9sIH796RM2lZz2IcX0lfOG7/USB3Jbu5pgqWBFowUSHPO0J3gF/e8eQfYAF0ExzUC8zkM51kXfTZXoSVigd9dwdXmvb70oezXu/lkOhoFtl1tqqfgGD9eya65zR/yctQwwdFHITX2Y9ggFoEY/euDRcIxnIkowrE8xkyDzEl/72i/ciuMNA0fU7QEYy6Mn6si16ubGCoFf1paAsdRYLmDf3WRAtbJtL/PS0ZW4+THeQ0qgEsvIuIghzHPd5GZwwQdsFi5/udxMEu5tDGrEsiFeKrwcM+3bAx3uLYq1y79kf8WvruPdi0VhswXrllxN7gJbXigArQ7yNn3XTkXWuagmaVVJuucfgTYRbUQ0rvIvZ2l3al9RcYAoOiVaRdvs+519Rz9EpILbHg00tX9KUCs/XOycM+NxaX0Yu7aVCy+UKf7ty0scA7BWxqyIP38Nl8Z+gYVjE/MpesK3uKoZwqb38SiA4HuTIwFNYBlSS3Erm64Qq2A5XQ+zBQDdJKBX1Q1s8ynsU5H0bTppHtNH6qXqqC5w28+TSRV/qHltwzN4cQTDpTdiaZkB072mIU7ji9ENwdDB3XBG1IQGiHIpUIk0jorMRUl/CM38v/Elcc5q0P7KntUwDaHryazXaqGF9xFOHVn3ICorHlLlbRdMiYkzLtwOwgieM011Nwsxgn+rH0EMliUa8/CMuO1VT4uek7gQ+zc4ylWwO3BYPgo7F0poyAxXAgKvYwCBiyVDzeZRBE0ycvQBojRpNInq8218AjsZ6+fYTjv4rgHNBM4eZX4ZTUpjaXwE/HfoxS9lxRuadwT+BREaR5FtMxyuA0JSVB+VNS8vg5UajN+RXcD0rPR+9DcxWzMuBppIddkfwEpWvZgjuL6Wt+DIztrUZl8oynkUykjGxD2SMj1YYhY5DhdI4Fm4K20Ic+EazfSUi56KF1A5TDP+T7QPfrCHR+DJYNuDmJxU91oYIwJaa31hZD534N1GNfDzQMVNdQa/SXlBBKKF4/+dUB3jgAtznZRUSDqwrFAEpmTOPUwm+DgW3+EMInfRjvxEbMd4LjBElFwfudDgOozsHE+wBRrXv48IQkpzN7JSDUuxr3GhPWvG9YihGxnRkbqBnhEbxY5A7vL5bVePWcmtkjJP/C7PE+IggF9LERVrdsVxgQMf5+0I2ktKvt/WoYBKBjo07yESkeXNeSC/R4t5U6Z3DymqSlyrdPhipXmqXK10SrkI0bInzIZG8dgTnrxZ22d3xAnNsyAkfmg0EiDJ1jDy5bZzslBXPQVtBv5Ay867FaM+1b/lwPEZ2X/t/bjDl69Do0czZ0mrfv8z2TL3AD9YYG2q7puYzZIAIBVFAKuWHQeWwNp6lX+KudAhHwbkgym7YlT1BwAsOVXNAWCtepMabbATiaEfGx2ivtLrZ21B+EVDWOAabXeUgycQin9IMKunhl1c9125fR+nRwihc21y9b+3oz5WGrv9OOcwEpgJlcshhEb7trrF3TBu21toTEi+ASyGBwWHnrcvFsGFByXUYPZDHDtVAx3rydDh5VeDSSKE+EkdGx3pQgVlvnYkQRnv1hVVk/mBQtuo3+L5UdEFP8tM+dc4/sMxi/scM+GSx6bJDkoblzyyHJhstK4DQ9WbSzCsYoo0OmTg81UoeIuXtbg4rk1/k92oWBD25ivq7XxEtxsrJY29t14wfeD35ECcKrnL829q/AIVt/tbSotzlvJl3jG3JLeZV5bWHfzuXqwBUZNJNsG0fpaTIpmi3hK8iRGSQHU4UkW8FfeJvVd2AEzSQ998pFkyv9Y0hGd277BCDJ+VzBAzViQW9rVhu7qEkv9D4Pnx2ddMmtbnUqrMt1+vrjXqtgUlrVKE5n94EM9ygqvXDoI8sQIPeSVD/LBXQLT9+6HjtBlrykIXwPGwYb8NtdkFbp57ZbK9l9/HSNdLZT4ORFeCli0GEEbbVxcecK8OO/nJ3TmEbB3fjmifbNZFHqZsXC4WeI8zqVFu0V7VZT1jdRMNz6LNpt5gatVW9JNPwn/ww7ghv7oMub9eBETnbgHwxOl63K8J+m6lhuTp1i5krNaq+BTLnL7cnVxdkpceLFnqJObv3kMSoBzqHuL2e3C7MD1McQTrZtv0lYmf9dWciVG3gFMWK17RWEU+qJqMu7bdLCg7eZo5TvVxfEGlEZ3TqI3sVxNAqWBdlJvh52SkKE+kED96TkDp3L+EEbaPlkk3caLgoEbcO0N1Gh+xbcYZL5lApJCaatZgxV7dZYP1Q6VU50D3PYLPfrmqzElJNXwae+BWFraEvpl7mFUKMejP9lKSKATwniBZuZonGT2YYMseKvgWxdpAyUG7iDK2MKyNV1WxNw34ltsI9qaliYv8ciQFsmsq4hDxINwsJuMErV0vrjPNqFmH7t7uExvb076+s/GEVeu5a/r9j/obr+2SqAa8Nht+QSgm/gSoxXe3brrVtYxAP/Lbn4WXiI17r5J9TKezS/T0AH36WHg+1O+d874nODSkCh2ZsISx4uEL4AT/lFA0E2Vu4D/3MJiwRT/rJedj00CsrqAEWMOHocKQzyo+AsJXjkY/7RiscJzNEwXmCurv0kCyXaXvDnbfelrVBJr6CQuha9hcsrwrWJDtlgZ2LhWoQm8smunZzOL8vYkByWkJvwB4IgQIk+K83/2jMOXssCdagLWMwziIagBWcbJ9nVoCZv29BEZkJFqW4KGBX4HFQI44KiPlywQjk4SixwHDm0Sj/AhJac87LBi5ie/uQ7c++0b2MhYy8BzNQs3mxxEIpLI++6/FhFftKT66JIm39XbStIkoOfuZP9ZIJm/fXncobVFNBS7wm8pfSD7DfR7nz98oOfrMT/385+IiqgGDWmy1okyCKONBK28wKOXAmAxC7qS933FT1B5mXmrgkUDKsy++QJyDxDFcLYQClRGoo0hHrDZSv3rxr29z4stldKpjrre1oQ+jbB9Tddqq6uzWXlRTuuWzP5nz9izK+nT7RXV60LGCOi9BWOAn565QNDEbGSCnYEK7Dp1k7XUQkNT7a8RFOIcnagRNPVf435HxFFsYEhyTmEsuYOtqwt25K5keIZ5AaqTMYzi2AiQN+Pnc0TrbtRNETXuaGPak3oK8YWQdGGiqdpliHiZ7zA0JLtWnd12pYOaehiXnAd8fJpOiqqVX4/v4RKHnxDvigHXp2EgsYzpUGbbI/jEt0ideVA1e+y1pnzJuiDCPkQQT9XE3m+XbPMhaTJ/KfA065n17x6I+cdnD325oAlumx77VZ6LM1aBmWG1grMXbSrTkxKXlRNB4MAmNXsh7LFyYEdXS+RrFKEt86rV5Oa0XS+U+5k9XTFWZH088dIpnfD341mr95gxReuBL3/gp3Z508/Hdl5J1Fv8BZzxktiUeteRCM4P1jub5DsSExI91FsfN1TCI0bPGdo6+ELwikutCmVg3fY/seTvCmqlOlaT62VrWUzM3kvDspvs140lCN0R9cFUZ3XxMjURt4k29Vqka1Zss4QkhWQYxBn4aaVaCppbNHXaMC1ddV0XRnD7MwJ27PtPNnDZ67d2UG9hjrzpyqzcsLBca/ChJFiXLwxjadCuKKzSJd0DUXd+eOgmsgqv7Ev7mGqneT/JwPF66gmnCSVlm1/l6t19gCRbrXebc/f+TCP8Kevw90taCHserTGjOpw4U464pXNLyNFRD9Bl+2MxkWUFy0tDlYShQepHWhmh91VihkGINeiipu5b24t2/9uU9Vgl/B1SYPiC6US+pOmGocqQGqOoMUQoIAqik0z2LnToglGLRia6W6Qakwh+kfGqRowNzkNEejgDsCXSAoddAiIcqcroepYl8I2RcUlSqGiywtFPBTdvc2ZaOmmvkbXmPtvX+OQDqvjUhrK5kPvz8VibDRgzjucrlI87NaFzJcip9AlwtNmY/gC08JLkCjVGTSbeUUlLqytiJcLlONq/z//cxIEOlDwC0zoGItqkpBSFUJinKFdqU0dW3rMp0USS2RGkZFMVmzIqVnVkKW5huO6Fn3TbgNHMW1BambtDfKB2nmAgCMdCw743B+vBQ/t6WCwNRelmsGbtj8+55ik6jylgTFOB9jlyQSVPspCsd3mAFem2dssO8x0QNlmIhsP5S0d3fRoJKEpzxbILQfi7MoXwqImRMqNxYa0xUgbvZiC3VM2FsQf8enRbOtrHULpTX71hH5wTKn8a1OZJsZ/BVIGGRXWi5nlcnxb7equw47WdwVPyVZW8CNd6B7i0pyBZX5xMO7CVfisbiR0NEXwjxXWfV+SyrifzmZDW4k90AvDXdXOzHMQTBARLhTpRNh38cdHSRzBq2bMqE4M1Lr0R6mTWsavr7k0MckeHNmGs03+lDUl1QTQHr8Hnh0lJ6olYmx1PAyEZKaDJHwvCjE5jfkmf04xocMsvrHE3dMDlKf74OGkxHj04D0y7CtbvQa4A6pV7fX+rm0Oe5GjN3c+DJ/ajwAsxdQ5meBXwXTWD+XEAMay9l9swHxYgoDVwwzMzJOeY3zHZPz/OwEI6lxsdSYIyh2PPHxefX1B1VgCrXKG7FR+ULJtPh9JCcJWEICy/QKPw5GK6aoILZU6O31fPc0xSrIVJexifs77NDIYuLi/pgzUA8KB5gTnAJBybkxw30na8w0mEdmVzwzAcYPRqnVljDBjR/RnDY1p5NEmUQjOcKAKfDaip9W2PNIXeNZVC16m26sAJLcbL5Alezkutz+Qxm72cdgtWbCZSSwMpyujKtVe/1Jlma/WYJVt2/Htfhm6tjPcDIW/trQB08k5M48h8x4I9e7Tx4knV5smSA/8H2Ykt0vOPQ7ezwOxT9V8XNyelWDvZY26DC71Hw7cVByYjP+E8ClD++ZZPdb7HLb20xtTSuysxCtHDTNu5Nk2b0wSLLqOLY08VB+SHkzfzcfV0A61yanB5E/1LCfPAApEv8QnEaso5uxAyDCZZ9L8jMtQeRTbWwY+f/rAyicjc7txWfSwLtrohwuDi+khKq8iYKehwVZWHE0+sxkl0JCEemu0wLBiVvzr4Tajc3c2JYNDcwGa60wMKw0D8n1fow7fDjeTzhCjLHIZLZKQc4Cr3MN/2mOcAlRDbo0m01IkwR387weQT2LgvGhsz7N30jmpRK6OYfWukZWnoIkU9MmdVVWuess2tIWWzwnUbBtvKloEokDOImJXRR3zBnD3O8ixt0hnJ5Nve8dAaiV8Ytgowuvw9AW/KYrkkKu5GSbOQoaAPnfxiYlzaxSfv76YPYN3htFTPUVxsTZAslXrk6SQs67wt1GbqlJumag5x+yLlOnuCf7aj5plRUYPWKvPBkQlEgQnWWFT+iAd9TnwKm9Im/FnkZERJ6jl03Yx511vnAqMWH6zc+FbW1lG9npdRZcGA/prKOKUuXldSe2SYoHeY2VuJ5/kBNw/KIhdWlTd7iKwJt1hfBgfJeTYjuKtG9mXndRj6I1i5tWKjM41nOpZJbuAAAfhk2cj+kSKXP5H1nNpCSe3XdF1vnhQ/DGxpUy8C3UTjykrkFNas7aJvnn0cMnsyRSX9t5GkaAITEme5ZATQlC09/Q4ID4d3xAgkhztEFlP3n8jnQSTGlKK2kiLx3oUsmEBiAcIzIoRzne9D/gjcSL6OlA0vvrBLEXvko+xZ9qjBKD2DUL7vF+XZtOtSwa627U2iQJvqdd+D8tMnPBZkX6Q/fks2c/NZ9/GtKZn7ndYNvxSBgD/zaYgiUoafuSmRsgK6M8HiQJzn/LGw/oNiNUO3pGtOlSDJe1MfQ4VPuHUWAfN3bCZyvC1krxjGSq1iuZjIfdYsakqkTQ8xdna1lTMAKM7zRtJzz+Q+Y6WVV44wZ5K+UKcupzDuW0lRRYsOmcSyNWANr0RPX3xd+NYywIQ3p4xc/GHsMlpYgDPqiu1F465HdUEXfSpn13+RM/Q39opSq7hCzTr8V8JO4eqStJeDmK97Zl3V5X5SfCxo+xtXaOJoHdBCnfxtO+j49A/XftFPwEvef4PbmNsOwpfW1Fd4Vq/KCsHOvffd2eYyqHDG3PHnexB94wOONR4iKlsu8sOTVfsYp7CJ7Wsyz3EiErSoBuz3lhlR9B4VH9wEYC1cCsFIKJzTq3okKnmmXLiYZg71uU18qTULlBLagJNvAcxT0K4kLcc4KGpPJHYGxcLbRE1/wwvFLH/qxSY+FVue2F7eFOp3yhkE6UKdDoye1gYSQbXxvyQiC0l4QFNTAfgTU3i8rj342MRZVcojIyfk8KTza9kZdf9+dQQpPY5UAtWFD45p8dKL//Dkgno/yTDRjVR1mFKNl2lRZMyMpw79CVg6FKr7Ruv4r2GTGIcexZSAGQIRUWSMciYPYgTwXPmuy0i3cqNtXlghlV9Cy3Vs+O+QWGT1dk7I5P4FTJIhfsRONH+0DSu/FOqYekfDXOq9PnBrCZrBpyvrhswOuA+Cba8hdiL+sAzW+5A92LKNbNyzsM2DnGgbq0w9Kka3UDPfyLyU50mi6s4LF0icRsmXOOppocyrmTx+2efU/KeGl1EmaWzd+eyjtnRTmWZfF8wuaRPkph2Eg4kuW7Ul3f/gwBV6rfDd8hL+8euz05Pq5E4/aKxC2u0gBhLivf+DTF5kk8YaJyJx4iWZmkndc7AmFWBIZJELlAxCneFZ+mNm36isPcHTnPY02dZ/G5DudvsNu5ggc9LRS4cQKY3A49powoFozM8P29J2w2cLt+Na5AJYVchTfOyy6h2b0doj+aGuug5z0Ur+oy7IqvPpFGIJ17vVf4/kv6vFtd8+Ka7X2LVXQ7+LPyBvTw8UWSMPRsgZ6vg4WwmHLOK5PH6tuRrV5+saSBUe5Z4C5fpGrxQRypmod5r19kjHKVUNRSb8JFQmdHi94h8qf4AlmvUj4l1EXM1tngyXSzD34VCi9U1hSRD01EtohxhL994eR/+OG7aa2D8oEiFWHktRN4qoq9IdvNfwO6rK8/OVU21nVn29pP8mUxqJos9/ib9yvC0rK5YuoZc3uWroCXKHvkZdNahzcXJ1vh/vCQbP7KTL4qncgxBibFr3ZTv5FcEwZOiuxmwUxw3cqQb+1CGiypP77pWwg9pD8nSDbSbP5esO27oXFw4/gtgPUhKh6UeQDME7fgWIXVEwe46pbA0h9AqU31llYKEAg6WyJKvOfL/PkkOZvyIAvyPZFzrnCed51ru7LPLQap7Q2QrT60U6hrZy3129RAVxcqJ3p39Y+sGwABjf5cdu5diiX/v8585/WDVPmX9VDiFY30d8ohx5lpDA8MjgmDuKNlpJ0dTBQ7n70r6udec4N212dmBfEWJU4+lxDjgLzRyNNDtFFZhlEywsbHBFS6b0YGzLwttgYtqY4+eO+aFz+QxJlaEpYiAMmwnJPxRJUj2xRlTplJp4a0vwdODPREr7m0IlT1y/o37l4P7R229ziBqN59IeFshU/KApifAOaj4JpiLE4e8aMkexFzcopTZgVcojpZVHnJ6Gf2Cl6bPQ/ETmytq6m6fFAZ+mxFmqOjTYLJv/DEAbm4ExDagz0AXAqQWjl3SLlpxWDOVpP8m64O/IM7aRZe2RqcVzDLd2W5nkdR62o03sq6XB5iyD6jwQrKiqB/psTOGZcqYksveAOK286ueXYo3pwcoD7tGXefcndmfLvRrGaJbGGPJrhy/QfNKAV88U25lfV8IJJcw5zl6wkORHyt3XKE3G3YlXcm/j542sk4myk4P22/t5x0VIeubjjeXNf/Lb22hQDEu7CNiCVNyn4brxLKeO1o3CpLxCNLqlC2cObWg9dAwlvU2+xjY5DrbEUedYdDjEXGdBESeXBR5yRADjhCQRELkRpjxpfaTqKWCk0E4M8xkvA6RKzqw1mtqPSU9hJvVYctal5DUuVZIzZZUmd1ImRW7SqjXhfqvCMS6FwtWndzi86tc1bhx4HJynzl7sJp7/1OuOcTqa+zsb8smoMXLIUq+8m0Lgwe6v1zmPRLGSA8+xnQeY4BgnvAK4l3H4OjVwOdvIjY/j6eFCDbbI+qk6AnVaGPOgDNVhDxr9PqdPyWSw6fcS41lZeJY0IkMOTRK5pUrw5H2KksgRK0eBT4rG/Rq15HeyN1c6DfGd2hk+iy+H4B9eb3IP0j7NhkqXS5uczgdB1VEc4M7VQvIXXn+Yz7EBifkzb3FI84P3nvwaOwxIPcjdoc1H3nDFopGTrfEycsVQZVV0NtO51aN1juqLW/1a1nSWAxQWXan/IhVtfRAAQD0FPYAR6nyRnZULgMSIdT7WwVwW52c8dFHgTRKz76CkYcDEXG93a4TvMTIsim7VZcGNiRXSm2BStVYpyzX+i33XcnxFg+AScVgCBpbJ/bcOvul/c+eqyFEe3SOXoOcxUr3UNpRLZsATvOYckjcstTewjRB2Sbk9/epecqDhjLo5QDgRlTWsUGNSA8D7un5RPO5XM7QMWbnpRaQU2a2JlIpIM3dc8o/BmS92Iycu72mfU0m58fU/9/QIxsuXrubdiP7/T8lQmmwQYhkVLJcQkA9J4jXMZVqjVvCHzwHXmu12Mon/6xtgMrFQs/fcLjDALhx2euTWQj5cYbCzHORtdP5PfLl+/slzYOQIkii9tL4aVsyTIChEV2teBYz9JcY+K8ylRnrEw560Ff9bTTnUcKxVm/lwRPV6PwgUQtRI3+UPo2k12hHLoJIZbRqv0jKQcVcAjrOLWlYsLCSpJs5Po2+UilVNcWVrc8apK7blk2keXVl6LS24X9Qn3okaFHRmTY0JvHhO6yKd2hyr3dgmoRfFREyKTlERQSuBLBZHFPX12eljqunj4bkmJquHwaVPFwUw1jV6h93CdXhqVngVXKrzDdjlEn+0luHUD2au9GCcwpes15v4hZocXYhtpTUEmpAQaHsp6ZKP1syHkv6T+CUTQYN0aiV9Ky6r8bOZ5CTbaTtEzgP+9kgfbU89FOFjmFkBsKj+xfMVH90ItqsdD1Jk/i0gOp//fL09p66yn8enyHi0hfZ1i7FJSY3ve1isObwUr4QI2oOnV/jW9ejJfcykHW9IxasO/LUwaUy0XXmIestJAgODTooiDXWRyFQk83oS+fIqepAD91fi5zqZB0Ijh65j9F13Vd3rfc/45jhvdpChaoTrA/C+dr3wg/GFqw4tmwwRxFfgu701IYDMA9n7EO/udu+SUzT1zMB3pckzm2SyvCy9awfiWYxGUhz0Bfm0HF57kJZFFZqTKXFt8xwADM4ya9rzWlfElkrg11fOQJcrY0c71hNYT7vlhnqgh1uYBL32Iz09ySzPYwCiaPNL+7UCyfT73GofXU1VuOGEHLMTyQz/iQAaFGnhO0HCnRFZdVc7sIPvXZ3RyAdW4k6eqHcY5mpNUV1dNpAQU1vcSqO0tpwGpMij/zHU4m02busWfA7P8vjkG+dpMBvsF1MZo5waW5OjAUpMXZYxm0l/O+S3or4iHMPivFXzLsAtCRZDkPq8R+pv/9TBpHDNM0ym8sdxFJSMKs9ZUmeRfCEXbIGjzwW7vA6J6fROWXqKeOB01tlwYIRMLMPeAHmSrJHb6NxY7vgF/z8VPJAxNsescYhmi8yuGwYvKgpsptPgKqkiS4X+cnkm+qfxjugis1Z5xn97cmu+FAolrXwzcz+8X4h1STsaR/t2ftcJo+4zr+paK/5VLxyI40zqs7atvBRe8+eF34YlNNhUa+5CvJ8jv+734AP6OWaOztEdJWUgKP8m+eCszqW5pKvHtlFhEQqWOqdn3o0wOQv8/77Fffw6IYqJ3dgDmqK3xKurM2nirEuKriqf/mjaPg/CebWwucpMBac3fmxntY5lgdUHyTVqDFBPMr4g8QiZ4vo/DLqcIUiMY2DRDafgJVuYOu6P7F5fEQYMRtPGtht8HsZFB9tztsbiXMPuksVC34mt/I+xQjqT7lt+POohkt4sOrrhXGWM9H1lKk14a9/V+cJAvfSFU5iRmOS9M1SXytKLwM8hZd27ELJTmUHsd2W3QTQIRd0Cdeu0qf0PlOOv9n49ij8YqmcgTW8XD8zk3054VN7oKuGvfj1bEqx3rV+6OhPpGn2m2Bidga0CEl73wEHe23M8PsIaLkhNaEZ2VWYdAAI67L1NZXkAACCrT+tHgYlnIwxkTM/Lz1DhK4YWT5yb2Oex2ukrjEh2Q9ItR8PST2FNldZj2bFyuzbnxK7xZGdYPK5mnzXBLIf3JyS9njtmAu6wkJ7V7sGrxGJz4G5l+2BhZe5BnKCF9uWM9SXrw9vYh7AFa9b38j2TZGheFJ0XWDKZ4ZYcD2bck5/EqtibNWato+6l9JnofNXKr32cuJlwWO/+YC3fGbW6P8OW9ArNYJFUV5Y4hEEk483K44lqLo5bskUZzseTS5yMoRaljgg/TKqIKYz99vjsrvUEL+rz99e0KdyBdtE5cQJoqKEtdunfNZybH3hXTmT6AUFa+roxmlPkDpKJPhuZT9DUCsqNDuP/qeJLUQnl864hFu38xZ3ihoYcudEU2whLQya1hviZwvUBdorGtHmv9stNJxXbXO/+M18sXsqewUTZVLjKBA0218qlkRf7t446gi7RzAT4hj2YH+/VbFC6oi3V3kMAt8XM+fdhuPfVZqR0DopN9iiZHtGaS63YXqrQvzxk/2mxg1Q6Ro59mLR+IMD602V/2Ce3IrUv/tp+8G+Y77wD4NLfw8H+ZiXBtIzdrhtKnoghwsO7xibkCuJ3owQUQSYINSV+sGbv4ZdGbnFyLQhCTeuUH/Vb+UbdrmvyTMyxjwriWR6JC5kThTnry8koYXvZmpGbkr+HzMEHHhJ/5eWRREemCyh0BZhRl1mccDHLsI7ZeVOwgYjSEOCd6K6Y4iWl0VIM5XnXewL8GIA4rXBqp5D2ZQDpA3qHMxzwHLjgiJfY1EqZvcU5/SreEIchXh8hz+sSCdtheGgq1qaBxL8ct8w3AABc7MirgNYA6T+zfAdNabnins9rra9P5J3n55awcCCfPcn0J/tPnB74GSOLx7VBJKFwXmhlNlAZrRcfUWvRzjdWICRc3ZtW82EF+0Ddnd5sNb3QowsssZQTwy6tjNV9hLFr+mNzi3vo4BLby95VY5QDeb5TNv0rzF3GawkcXlFndOjWrBqOAO9AX5EojpjateaJ0ftLljVEFhcwawoo6f3aEVuklu/pfqYGlnF2MIqzga/uHDsOV3wQw0Q+afZSDgBYjWVfhZkojDX2yoh0p9LEb/3Bb5uSK/0ZZ9BmQnFUK+T9Vk5q7UDJt8uyG+se8u7SyhnludF1drtsJGZcHO8+pAs0UxngD01cmckb6+SYWq3BkmJtc8A3eEOCArstAwjtSLpscWkRzFPg+Crn0dtUQb1+0q8/MOjGcJqD/2VXgmqGgf1IlmXGZWUEYQioddrTfI+ONc49/Wwu9tXPLPG5vlfIn7QBcu+BVLWv5Le174h85NXhBRMkvfzyIgkDEBAYQnIXSp4rIAzE8cEki2SkPZMOXyXwm/NquF7Mdma0NRbmEfo7xUo3b0GVmxx422ic3BnahrG9FEzsvUardFmXvENB2N0PxsbuG+CQDOU6w/FZmWFROIZQ7+q4z91pvYNnpTK8+YHAVCdW0CKbgnhfzs3mBybZTDaRHPlozH5USKK58gXK/xQDAIC5Mlzmg78hq7+Gn/redc6YIgwdEmaIDbVhwAaLFrfDPJC1uy2gGbvvn/u/o45HwPTUEUY5pOI2GWP14IcL1vYVA9COZsRDFueLAT96i+rwDGppmcbBGCOp283KLiLPW3JsPzDSkO76XWFE7iXVVncPIHrD1lZcd56nRjucEVGSVFWhCAQADflzHFOjJsUNrOvFhnHIWeltAzlZSA5z1mrE5T3bTxIC4aBkxQQfc+I9wHng0QG+I11LClffLyfLc3wLntKZVMk6QnnDqcPY9vSovnH2I13uZgvSl2txodN71CftbfJSNYkix7XTQudfHb2z+Ha9v/PVPUfm4EDVvNV1CgAGmODBcicfOCmimXL/ZB6MqpkA52cQX91++gl6Cdzu8mb6X88nYBiqIJu++Yxa+3QJAC4VoIP8QFguO138DZCfc9KWOm9mIH7nv3Nd0gwK8qSWua9thX2ltS4RP0RYvw+F77XOXVfaiLka971UUJBLwixBjBUyr/8vFxO2S1x/kO6vOOSfQV9Lb4QX/nkjEn0DmvWl5nRGICB49Cc5pE+A1wF6WbMo83fWDvQKNNJqMcpRyBJWVKyrAA/+priQq+dksES/BG2ZJAEHr0CsssvxRCPWgv87QQKocNSt+JiAAS6C/I+Jv2vFvm56/mBDHdrVAOTRy9muPopXeadozHQXGBmYT4xaFEnIlFhAodFcFrbpvk8G9/pzG/F2abmZpQPKeThRwGRF/DaxY+3LmPvtnhm5bhQUCpyDMdBHGmqzW7WZwrbGKYfo9or2YTwjobWXzBnr8AU9p4tFiNXGB1RiwXfAVKv4QHnO/+9LkSyuBr704a4CoWzkRTm1ZX7r4OYzjtAqxb0tcpH3mOm09WgqbcSCFO7wQNlM3zAkQR4a4cDsIHxYjSrXLdPK9+ZMaZ5AwAe+W8nfxva4zYLf0vcKMI4F7LLHVnk1OrHPTraiUdckknK85bg2BVAmX3uCr9tH6mPAwHxygTirKHE17dLyQOAiVQnc/LQCtaC+K2Uycf3p0eX7amlgECL1nJq5yVYV1C4JiDTe3Tx8I5P3EfECqZ2YEs89vvnm6WA6meAajIDqE4C5A0kJUzooc881XDxh8PihhyIX038Kxf9//1zlM8NcPLbJcBZajty28FgceBrBU9kXlX060wgiX22v4qAVE3Hg2LAU+e2HhZzYC9hVNzZSF3uzO6RBZ+1rIK9OwZKAweK+HGJFLbsoXU2sKQ/B62ZqrCfNZqTgqEZ/5I6TlkyhWJXCdXZChN8Ow3QhskrzBB7eXk4pE2Lg9gb1UN7yMth1RDf9hZbvUTABjqYk1E2w73XZus1135GUCkd3+l7aU3rpJqkzeAkMHqmEuUzdQU/rxMQnb40UM1ulY8GP9slIq08ZGpUfT3saA8MYzyLheDQ+Gir9Zppd4w+MbKEZqkuiiWGw1bMwHYwpoCbe1NRR3JGUyEVop7PcuLUkGz+DM1LxPJCmjRvn/CI/lJUTMxi2T8SGMJJHbDaUsjHJjpryGWuWM9qUZn6x48xjV7xjukke619PYLC9QwHkjEOh5lYpg2XD8YN52gQWj4E1iqaecbOcIeMqSmxHXc+pPJ0esZ7SFgrKvvuUTTPEhPSGo7VRJwBnTwyJKxApMzrgb7wJTOXdwPaAMY1EAqhcgyP3exZFXShoih5JFXFZpqqTLFUo0GOUfKdrNy6dJQAB52JwG4zIzXloflJYlL/7DKru7Gpd6tKZZN23pOiTSPczGW8cwuH7qKGtANIqc3i9n1AegBNp/hvCeIadne0Ns3sLvAGlb78VMao8pje2W2bfRSne89Cp+olX8eCZrPPpQdoDZgS/6HKhPfcqx/zQME/nCa5w4mkkoE/b4v2StyExbPwnAIeqqZK1wgEoiov9jJe+DUGbC7/skoU2CiyQo5gaywzKlHxQUifeYbbTOgTw7Skpf01TT2BIcNH4LK83BqZYQRw9HowwrKwAouWHThMXFu0D9mWOxU4ibsewQudDFyyT91StDvDLa29/sXhSQOy65vEL72otW8NUCuwA3RfWD3OwTNtQJdTFoXcH5p6swBK2J35PWpSv8dyfb25JWQTuawqt5KZPNexWU9xvXwnlTcN6AijLhqG1Q0g3Yx/rwNh6J5DA3PdWrhUZ+lY7BlmQ/lijpjvf03eUwEpmjpR3Y1HhwKLjUbWGAUK/FRTKwoh0T4uDJDV+hhts5AZ4m9CEW3wDG7i/dBgXrd5rdyV/6P7vIupiSrRe1z8j6LsK6rOd+OM7zLp3v9gIl6zgz02aHp+wZR+KsilmZnawX4+M1fIrqXdWNQs3yva6jEV443Cl3HRpiPVZWi2zV7CdJKeoSGXEZxU/J2DCSkUHSpbPgu0rlGsjRhg3fu3LFdbiPPtal5gQR0xFSO9yyNc4lSl06k+CjuA9op/bJgaqq8SVeK78i7NcCktOZCsiK2vmjTZgdlCG0GU1sisNOrvzR9zrpYS85Nvauv0XJZOmFnrzqWQauDOv7FIdRBc0ow4LsKT9GW9WTtSM4nf2PEfVpRpDuTkBSTGApoxS6p8TTDbltkoKcQk3KVuiY7rf7bvcWr4wv/YAaY8yljrmMDlkCb1p4s68PqPdLKUsaI8Mz3h32fa6FHYq4Ef+OhnvSkP4KHYIeRprW2hpdOtn8xLIzB44uYSdtvklTL85enoryaybS/+D8QAezMBobuNrjELfCOin28LvmYsnSq6RCOksokIhsKBEwLk9RgM0O16tifrBiBkCEys7QYzvKIHlYo2wVFs6ou0XEY00Zq38Dc4TmfqPYD6LYgEW+prSG66uWkNpmIfdlb5CmmeM7eqYjI3riJbahCfeRgDoVFnElsEtGztcfonCB9vTMOFCfUHE8ghqYifimnoQILJXBTh8oGOnwXmeSigRavZ3Fno3jJn6K1j5PEPW8dkWUxblCJH9MN0ZgF0ETNzAy3br+KCs8z9le80SVw5WUVECslCjY8YQVpB7UgNwDm8I6hMMNZBdWBS/saWyN+OXXUmCRjgPiZLw4NPn2lIf7IjyrsWu2cVnL5GGcnTMjC8ZDnzffj/D4rt5Z7Z3y0h/+/7ISY8fp2/96B9U+HjC8rSt/p68LLaO0CNcUwwRaBNA4G5igv4zu09NsDNpHPbET3E+1kmC6Moj0J0oGtFf9op+RvwPJ8sCt1loyeNlryij5eDKoiCB8Loj8bcINpyjZRv3xiKV5Gz/pdf8dmk7NIVThr+o+vOsox1sAJOv8LA34dL4IonfLcphdftmflzrFM7D106IJp2/6QucucM5iZDAbmCfLLO/xoRZYrwBg+mPiGIziJPHpAWJw42NRowcS/cZ34597C6Nm6gcfceOrkUr6iaZ3MK5N3LC7WP4S8sNTrloJbW70p9svhs1atUxlh/HOgMztuK6xRcbbrih25IFjntlLNaTxW5qtIr95IdHQwg4ZrUofUIbKAkmMV+id0o6zwayERZhxgXIC7zgTYgjcFtUQWk0qJD2pjK8bMVjWAyJ8OVrcUwevq00HyL9RSfd25Na3dMJ6iVaM+0EYrKLWt9lfR3o23lwNWUOPOMkSHBXlSdO0a1Hrt60Ck3BmSOyXaVFAEjoAY7dY3JKaaG9r2gB6/9F3Vr9Ne4ZVkxfMmDL620nKX9rYbKaTCuiI6Det62ULVnQDoKthlgBrvHYW/1Jy4WbfN+bdArwMA6WrZx+DctqmGgT5axx/vS/ErRbEcldFdyjkEf/SPUWJIIHlGVulfZwX8DLFMDWmt1MAyuOvhfYkdLC7puF6Wtv5vVStNNFRMooNdXSQ4k3VdEaq/qPm/aurOckGi6aGivl5Z+gvTOfTtyzx6RxlZRbPTXYvr3GD8a0nzvDOovoPZCh8S/7glwC9SuhdX27VXfO6rOfgd1hUdFROOYAvOF9LbbT8DeIx+LOXG1Vaq7gAVSIIJJFzcyPhXpJivPGkfDP9zW59XhDpzF7HNZjZJofCb1WCJlaIjFw+1vA2LpFo0iLRyZOstdK+T91LMNIxCOc2pW/zJxRyIWUh461P0jaBspj6hhC+NDEjSzOfIOkz8BBuBrK9il//p7Np7ivdQ9h3aJfJuxK7ZVf8xvycRItnqWhu4J1iAxFhhajsna6gk5ERGWUvwtQXU6q5NhgM3RStqm5vYJ+Dav7kqG21KXNiywPgkvH5S0ik9lU413KciclmHYKGTAhepOhK9K0oH1mGciiezALJNh7GsoBdBIyfMFF/Mquuif7DfrfYCN3BrmGG+t1kLJdZwieQF4dBGd1HFwYwhWVDqG05GvGehuQQ6S3zkwseB2FSxgn4sM0rjW75bJ0azsmj6GJEarDIy5W8SER9wG/cZuWLWp9eYZgBhPRCkil3aDuqCyaDq1iZTwS17SZNDvaqDadYiTUZquZMQccZqp1u740ue2kFKmDUXFTlwoeyczXJIW4I2uLNVa2YLOdWZuzg2ID7O0KjJFqoO40CEIwJOJUVZxiBoX2XdSdaUaw0UDrJ00id6WEVPL1/ba5stDO21UHlxTiPs13U+dxATGHcflOSrYOFI/pL9oYJdYf1/S9fyQyvAK8j6yLFvp5uikYQCIvYAWAlaAOTpSiqYXYuW9Vv+YS7ea1+80caefJYm5mDc5H1SGSOlu9NNODejUHVVDKGAPYRzSat4lxxJY0oLtKTT2cca6QA9PnUMS0att7m7QZfZPzhgWOBC1F8B4bs5ZHXOlhrY8MsqtknMPrSsMmWrmc9f3vO6nbL5hp5nUgps8HBLU4M86Swf/l6lkQOgXDm3H5ECWxD8RnWf9RXyYt8cLuBN36pUveLERCTTEafbnf/KurZp1BIPQV9b6nMpWWZ+TAA3Tvf7mJfOXEAt7afIEPZj3qnLQzjqlezxzusbBMyzXssoTIWJ9bcvskqzE5PeCmoxJlNa475MENKGEZDzqrIhEA0s5XUOA0Ex4pykdVb9irBzEcbGA17B3/JPs1gfEDnQdBv8E1cF8yE2GGYhJJQ9z90lBFajNa+XxfQP8rmD3oP2Nzo9MdWXKjwzSq9MHX8o+vsbX+kD19FkrtEEeXCaglJWrQN/KPvfvpet49cCe7VABXek+lfv5rS6NojLF+W+oINAoIRqAnLyXVg6qt6EWbN0YvmhLCWKevoPDxozUk2OmevRiKktispDGQtfeXr+q+JnlD38UaAeBLOYEFQdqEfHMNI5eGkdJd/YdQ0U3V7PnAtOHPGiFpBspvFKA8M3CLSnHrJbLEin8EICilkkAdWmxkxrMH9Rp8N+dmeMAAyEjbmYfIu6PQ1D5PwWioLEZuvNUuP0Ib8GUia6c0MlsYAIXwAv5jzaLCWbml52A/Yr9LKIsmLgoLh3R9AzLasHuDyHFijcQzgBBXOOoSgHo1Nx451+cWSrnus1AHXM4u8tZ0gU7BR7mbfbDA5Py7IFNomVy/iHtDBsmE6wsS0ugszxKwPBVVZAgENb7xjuY204yVccpNHNwdy4q/ocL6ylGbGP6XD2qkqDrPT759naVGzfb6zIqJcXFinM6/U5hR+cUYYG0cYmHuai+Ak/cJxZVlv45DwuYV3XqvwRr4oETs087U2JQjii0GU4xv7q0YKDnQut9XUQFZ8Gkwl2heodj2x/yte5QOvVfnyEHs1ATSN3RrFppmOla+3zZtgIsCicBQwzUbo/tV8NtehybPrRQGQuv+ID/VKjrcLm7TPavH9EyDL3S0UFJOSHa0KCyU6Lq9O3Yn96343ISWIgkcYU8PRT0mF+GK5fOEqbRqFEVgJBRgchqFP0aSHh96cazn9ext45SJ9Wbidq8Ov4kiWQ3azB6h/UEaoWYuIEqS2tGe7NWOF6AG16DQk6gII593GVOszuNO87IB1DXOZvVh1nCoCEFNio9uxA2S9kCuii9vFESHWMMUfRucxvhzfI9l3hM4AgNbK0BkZ/apmoXFAy4zffyLb8tu6UU4PZytT61j9OlbMb/Sua12lQEDrpkY+l5UI06mZVk5tWb1LAowrSJpxWmpJVKn037WawGjeQnokJZZLukBa+b7OBQ1UBn6weyPFtzQkTkixMq+ND6+hGEWANuvij49tmBAhOL/7njRmIYc3jKAhrKg4dyCCFcG48pPQHyyzVSkumCuW6US2mMPQv+m0OiXpt7M0R0nmUXa4Z9ImNk4fBdvK7ky+K6CBCXUmesFpJ513RUsrldUfpmxHtMQmWJrn87GXMji4O3R9wY8+WRivTF8tUSaBX4Fiu0kXwn+Wo2RcWRjjEXDIHCLCdU6TdkaiSUkOUYf6rHWxGJ9ZwVWUB/ut0cx/GfEYafpp/7xxExNjdfCggehRAncasJKCkICe5SaFI+rRxsWu+7Th/PDy/DlfGLM+8dxTF5AV6SsYwT7XkU5/JLXon4CgI5XdYbE8W/D5xC569yCzSvWvR7QG7o1wOk/JH/SpE8r0PUqkhJjf9bhMEp26er2YuMjxiy4zyAIdUtpa/vG28uNm3h+F/pKoCNG52bUxnBuc5qs1A9P1SD9LXrN88+A3NJVL2LF1Bsugkig9GfdqYN6EaMXW4NGToI5vLxtyNVqR3Mc7HjCp5YIxYAe4WZAX6m9vE0ZQpjEzR124OPfY7NErmEMg0Z3vs+ta7sMjIeRzNH8225pqi8sTBjQ/zOlCE8ajyF95TnPJzF/KCgQ4AEn+nAkhjofqV2MSOdVpBEs7t4n+IPMONNVZ9Y75QOz3ct7YqIlaPef6GKyKbSspHv7QHTwVifFopa0VN4QPwQdfkScoWHQS9TFNvVPr9/GsNz/YzlXiQfCqnMQlyd/iiPV17+eOhHLzDkf3zTUzSG74RHAzNcIQ9IW32znzUeuXQhVZ8xPu12/WtZx3CISOohwEWV1iwMTTJu0WzRTNP+53WjPVxNEOm3k5ultVK+unmBpoGz4Ox+s3SdAkTaZS56AcS5a4VCoZTCZ/n+SXkNIOD4P9esUYvUpHh+U87hkkqZSyo7mq47dmQX6vRmQYIY5M1J1R/tWG8kaDOf+pqA1x8CWQZ3gjU/laSEqD7vQv69Y6tCSvfoAppb/4i+tKf1Sg63UL/RdGTmRWUHaLaZtcjSC22T9zK46nzh7WikI5AMprSSSfKuMwp91W/teXkXe2Vhz+cJP5Lj35nChgvHuR7vhy55x5Hx+NRqkSMbblk+GH8Vx+Veo87d5tehkFqe+rVEI/35uIYYbZpU4SsLRwJlyJjuVxP/2sMknylzubckp5HY5lzK+xbXh1zBVwoSAkKZkkHmcOXBGqtPe0llHDBWk4BvdCDDUkh+GQLqNER4TKccVZ5BF6zdCbGNxypc/3ubJ/DA8s2OjPqlnNJlBfA+wcAO2+yHrvOrurW7FGeFGRwayn20pZE19xHN0HQO1ZIfXjlG+O9zqx+kkgfqJMn/ls4Tp8jINkxMR4mL2+AONSHb0pMuSLrZ3i+RjFE0UxfoVyp/rtv8RRaAk7n4r343TEdOX6gVV50OQwlvmDUUzewQH8+qqIc37N1CvtA7Nkq999OsuVDgMWJyi/FMwGbvchCf/tAJOA+w9NB39vhVvvh7E0WoACNWzGbhtAxchaWLNDB1rH90RbdNqjlZ142qpfwu8cnFngC/2oslzeYJbDC2JYtlNxQEsTwE2XUXnuDyqdMHQVGq6+zH5Oiz2R9vno+IqfjPQjt3Lnu8369ZQEwq4vRPppU32eKux9wk9J28Q0Wmo2Dy5TzRmMX4llFrGy9WcAUtKh9fRMLQOUO5Iaw7+t2bxgVHnVBbk1IykS3B/qhImOFVqjaoOfC7Vb8qE2haBjRwJvF39yOgiHnOWhVVqfkq6HKudn5rvSH87NN3M30hh/IGbuULsKhxQ31KxeTzQS3ZwW6oKllsx/Vpl3vyfHVSgl8Ce7tCI5oEC0/PBqVByPhwGkeho4QiLRkOLJaBL4LWJY70DLEHNmu4tb/q39bbOTEqur5qtEAE9P6/ASh0uIE5Bf9s+13KxzIP58m+BvtgyWsLCLXN2/MqAPZR+OVvXvx0g7WFgWMhC3RlQGdM4WXxpkDXT0jGFGRcjHqI3bKsuFp9i4k8gbDbfEYib6AuTxmYGY5ZcPyg2krE9Ljn0cv8MWBYTmlPULiqcK3+XWCed+XlVA2Q6TNFRPq8ItzVFKL8gBdtmxin5KArqUKYsFLwUFfjMZ9ILaEOf4QbKxjqKN/xe6LylWpCFMEYOF+MxTVPjGFXPtU9FcWwzTjVTHawCeUeP+MBr4BDcNltj0f+Tq7GmcQQ+ahlQR8XCUV2jlYK9MhBy90DKAEpRrhlqJ8cG8C/LPVsgJ0St4moTsqRgKQY1OCgD4SCdm9DqXpUbXXznNdSkLkdYo8ZlOEJR8ril+e9MMXqGahy1tT4W8U0QfeO7/akoj4kMDtR8MOm82XiyigKVMg45LSD8r+xiErQ1fA41I4lLDmpP/J1/rieNwkwVBt97O0W5IrpK9+Fu3idXGX4BiPqBRMJaTVMenaNyKLzY9q/XW5RYT5sX6z8iWTKt1UWyd2rYPjGFP02OCbXfgnO7QeEg5JoZPbHbadFfXF2KLQ6xviGTTsZ5AnEigeuo5o0PyS5rrUpeB9i8fPFVIA11HN+dmAAFgl6Nm6VrjqZxughZB5iYtKC6O0Ge1Fr21A8Xm+8XzBeOhyHG1+PgXKCAyQz014Em8nj7QrKOIfZw1cL/5caMpcQ7NdbVTmhAID8zaBQCUkRSnm/mr+aXjnk2mle/+eQMkgjWmOMbLcLCMXR1b8JpTozWm8Eis4goBeeb7inulzthsXOa+wOboPNqhbRFLegKtjU6fqxykteqNH02yj2i6AmeNwXEs/UX1yn6NFBV1tjqpfWWUFzK5ylYU3LV6TvemRo3FilUmevi3bXim5Fc2iEDVxol6mnPqYchTUb48YbeFG1AfEndV/w1+mTk/2HeBKHLKeC4J7qj4BfaNwdnevf6BGEYT7T71Ih/G6xEWGv8XMUP09deGSOL3YlUtcF+1pnAbdg58WSjORaen+d8E4maFrKBUq016FB89f4k85+bsBaQWX9wsMyJc0fxSA0Q5s3ZoiSy3Z6xtVXcDizYi/e7P0kOmeS9W+GRrhp+QcX8Mf5dkprU05i9uOq78grSFoe4hMA7kPRjAT3OJ5k/XWrpE0AUs3d98DK6AmuqA0IKEdc8HI9e7eY6KMAawAl/xuM5FrXKUfos6NYhl3wN1jkMVAQaZ/9t4DNRbB6LOqxmgU9OqQkD63jHQHBDZFxJvST1ElVowPaIWUY3VWp2E9Qc0xTYc+Ig5jyvJlpK8/xEYM9xyTxtmLFtgHm09yvhkfI8D9u38y8zmN7RNfYWnhrZGrIcR/TLZicUxY+Qg0pI5nNI3UCPwRu1xHPzzLfJn+ZxA0Gtpp3iwLZ1hVShFI+sSgJQNvJBMZizXwz1H9EZtFkYzzLWfNaPhCEP0iFYDYAYVxNiAd5xLHJAJYCCJ0+zCH+gJXdZofb0PYXygAAB2YJlkCC0Bb4gMn3EmbixHghBFE7GYy7bSEP+l8vjNsszj8udN2nm+dl0gGiuhDaXfTsjyscXfLbpD+IACvkV7UTCbrB0Bch1Upzp6Xo1Q9ai1H1QhiQZ9TvKBwy6eXrcrhb/ys8Nawag2th2r+StT447pOHtMkmZg38KIs6yRKKAZjZs9dG0dXr+sBfMCeu2+pxpvE51PVaZxWp9TKB4QydoPudwcOgtI9zBkF8Xi/d12om4S054to7KdrKlsB3Z6wiRLm9P8GtGH34PzCTAV4uLSI8/fUkewhX7iYstQYJmTV7Gxo95/HItwPVgaumeA7O/duSWfZVCkOTdXExJfn7zOPF9fszj+AG474ZIZl95ALojpi28GYv2gFPGsERmb5wR/p3b62VfoyrHrxMynlTDXN/EnfqbbYaTWfGKqX8IxZ4fzqEsl25+yNWuhVXz+zug3OP2g26UN9Fn+PTmLG+bfwZvdKQ2yWB+UOwqup7X2RjBfHGmvfKNdWU6yC5og2AnXSY4l1+XDEOr4SUqBSEc8u9y4vfl/p0tSyPbNM9Lw6MiTGq2r7KBHBzsPnvu/u9V8dvLLW7EhL9BbMPUYWSr9sH+VdPAjIohClUkDc1R20unAtOeiRViIpA6Z7oaIx27K7q1t5IorBhKzYJaFt9m/Weqem6KvbUm3MNPzSjDw+08mejsYc4nobPXDFW3/B5rx/k4kU93k0Mgk3JwB0tfRkTaYxdyz1ooB8cTMywlIy3a9cFL6zmZVZUBh6ICqY/BFH786GgN0SUBwrbOX8xAAvr/ZXhQRYjFP+6GogxR+z3FrroNV8CbwC1usWgE1PNosiGKg9mx7i+gc5Yk98qH7fq363f/+rUuir7O5GetSCdaMiPQ+2kRTzNngQTM+5pds7vHJ0C5OOF9N/OLJYQLaH1V/Qt0ZgcXoA1nz31eG7bKwAp+feEEPLHqde72ApoIyuiBIwOGpkxAhbYj5WnMOmZ3I0479x7pWH0QkWgdDIaibISQA2DJqc5mUZC5XE367WwxIxDrkosZDbALE3zrhT+gfD6Y3SjT92ylRuEfCNJ/YAkHjuD9yalMrtkaCaaPUkVxvL0YCND7obmWr4opDomSf289fNH/xs4xQurJbZ1pdLF2bndeYO0Xv5TPW7jjK8gcZmbw9mNyvd/l+Phq+q0diCKp4le9mUQivO2gTGGiEUR7B/5hvnxNeW92mgpS8PeihISiKySWmR7ySe9e6ixGpX3T0OXG9hU/hPoxlM+Twe5+V3rH91kSAsYs8YxSQGYwe5Qjy2OzPUjwYXgKbdCw2TEWnLSg3G/eWkoTkmWyV7X/uKKDlRr/0YhDOcY598eVl6pRaUtFqS9lueN+Y6nMIRKsE1kXAJwlNEkAcIqO+m81LhFrtgDTbe/a7i2om304bybgA38rn9c6m9c4xwPBrTSjHuLy1Hw3pPM3QnTiVDaRCgk8UUGjn15I7g0sccKRUBrrJprEN/8YHeE717Pkhs0gHB1Ft1UsNxizVGLDmmmpG48bCT4absh1iAf8/D5juqDI/8qizFe93NSh8FlQpGAE0PhkNJeTn4m2yJTOezT+zh4/3mJ50jqHO2TNEz9xj89g0RtJlfoUXFYIbG+JvQlD+LKncglKJHywOg7ogskUSDykHll6UGZl4B7yO0dfspJ4z3Bh5o6fxnzJLGDjNt/8W23uKUcnoDzNm6R6M0TRZQg+VTP4VeAzeleX08F3ZTpp9Bv+zHW5TasWKAO64a1agnjkwx5ICg5dDU3WLRlr0pTaltgrYdZEEMLudAZoCb3eIjpqls1Q/+YRK4+f9FI+CCbrrCY46Gxq9dXXluGbkWfPoqghiH59DEBZnPbZzO5+A/NFrbIRw++mQZpCpUL7dRwlX6f/iTyNwuuGwswuTzof+yQELpax1dW1mBWCmpYbg+GeAtZPR1WV3lCtjoALXiXuveYf2Hkn/SRBlc9NmuqnTWLn/EpQQ50iGoPXqX39XF2y+J3rZSYjhN1qebjmlzyuZGffabQa96/c2Hf/+KaJIziqJMDxPg2Ez2KjR/BSuudgY4sW+tTSoFEg2Gr7kKqiLHooXAjL74xM7wdNOkHpMDXPdQ+5fsGOIzrkdDe52qZDaTXr1dkri++9i/JAwZ81/nRt/qNV2kC7XbKjKprPyl0gT09C8idmItGkbF5Nvy73Nf2015C2HUGUw/FcqE4VeqzkSKOnMbd1f5AKf8t4J4w9A3d8Q47QuMUpSNmkD8hr4244vX23+eRghw1eA3wAhDGXnDYPJDY7osgDkwJ4AHIbsa0EXxcGbf4chzCCksTEZppevtpTv63k2SWUoksyx6dU3GCbwf01zSOMVBtK75kkItFXgOitViaKb9aYUC81e5cl6x/2n0WPym2Q/fTfM6WV6iaElNPbQfCtiwEq1Wim1LaVjVVkDl9ShD9dcF7TwitXmrzJrD+lYPql4hnXLlvEjX6mvzp/Btt/jSd5jEYq0rmnFPscN0QLgTr62PWmu7F79FBXvQKpHaSM7gbCbmCUPNDdcKPM8CtvKGTT+wDxep6/3tTS9UUZERFb7hfjDL1lgHYLjobYXGxtfaQKrLGN+AfHuLthirdxXgYUQz8b+tQRIrSAnauCfB4MojL9g/2Nv0lFHbsP5FZxWtXyS0UVGXg548ZWescqXUVJhotJcCOZGhjRClsr5QK9eMKgPGUR6WTBQA+xSblmtckBsld6SpI18D6Soo9EjQQgqDlnZQSaU1TE8QDZaY+y+gGZp6LmHdksXCQF0xHVqS6upubQ7lg7bZiCWO6FsApeHuFKmg6TjoSOrIC6JdqppG+D0Ev584VsLqX8WSc2ctdDm8uoDO6GFlcxSu7nm+1suniYuxAt7EH1ZU3FiBtU3s5yMqg94DgJHDrsXbTfR1krfmUKJiULx+4nSwOVLmDi/qEPk/I5W3RAj7ZxPZ3380FekxnfCXXkScHSW69fSmgfTpW49ccstaP7fNvadVehfrbqb+QTfNtLC0tssnzC/g7j3Z71rFun6fgFexY3LimoXECsG1JnvOGx6k7XNKLoTjZjRyPRmjwYVEtD98DzwvM+8HmXgjI+EWOhZfpczZcGxHUa+dQwob46sDwqx838KXTbz43pNwG8Hu4bfmPojQivraNVp56kKcAyxNPaTVX3uhuJRhp9jbLg+SlOIGC26/lkOW/uPbYZ4dxCUtz1cbhoGyAXm/3us+j+rGrE/aoJ9ESPS+NGhEVSGqvBk5yruGNr4WvHL/HXCqqlQ23qfRbZQB/dvdeUi2v54pjxJGhj1HwpnCS4wF2fmQdHIrmllfJp7XTBEs78I5I4I/KD2L7Sy+vqvYKCDXUKnAg2H0MRioiyFaKpTMaTp83yN0VS+GQ6o+AY1BTJ2dXO7xX2kHc9H+ESeeGDAWUc8C/sU00g9PUC1ZwTtqSzH2ChwX0l7gKSJr+Ajs4YtXP7sQeB/LyBDlDdT3DpDH6FHQYHEZKP9+cgWeRrXrm5fSCEMM3iHOtIXP5/Mah2GRhhSj+K5bVzU0q6dqcp2NzmB7c+qcnYAWrdW4861q7FsitpXZj11trwOucdOXce/cco4ThDXYHDZBC16jiLW1cGar15f8pObD3hvJKF5m2WY3guHPFP34JeRwN8QYTu89eYFE3/rnQyx+rLlfLS/pDOhtUnHVttexpdNFwSCZTS1+OhbmPaCpx1j5h8JWSIsmr/eknyj7/OwRAhDo4MlDbKowrJZyBNhDWZWCmbpDZkFZfDqhG4YiXNrYl2002LKYy/Fokkgd4dwSvcbJFw0NilE30CIkDGl2+5yVkl5kCqNfF5GJ5WDZUypw2VHOtJkAxVAgX6bsN4MtINWSAesTD2u3lowccnXD626VZiW12xk/anM6WhLnz4XZOhbms/pbz1fYnlWoC4HtGQmkLrKgD39i7slTFBpJFFDuDv6OmoKrE4VRQC/AfOnKCGVpJYnj2rm83r0rJae6GLPBRa9bsBEp+Avw/sOvNFzDwq87c9SLpeFrrojb1qvQmSKkMZQFpZth+WrBB++2v4WS9Mbmf1CwO5ctJKL74bNCAb1n+OKCl1p6wyB1OdvnOnMkbvnkBg2u23rSFyXN9Rw/5a4Y4Ebr04PrOxZKANDd0bCyANBYFajqpJS5TokDsBrbxgi+2gbM3s4OAmSUh+36XEAtWHf7atn4Dg+PTqXVlJCINFLy8mDz33OMEInxnP5NwiC3DEWwdK/o+p8Ea+n/kuU4Pxf21GN6UfIU79Xu2wKuWxelNUzT5rPFObaZc0IBNbNeGsmNsgTB/T9wEmNCSaIeBqpwwU+jtzZY6h6hrAXMLR7HD7xn9ZU1fsEk4Vmutx/6cJb6z+CWY8U32TZUn/94sexEuxOeupOWs4z8Wv7yLx5XAnV0LKrHtg0fBeWQi6JMTcRPrEuX5Ie3fBcfoIz6W5X2FOlgBOy0deBJ0e+bVSLZaaPBrodh5uDE5zD5Sjx+9lSdWfwfthR23pKzOyrrq+ZKS9Y5oxUPtqACsMSQmpcuY5f0JKmg05yqb4CSevZENa3T0enwiNqRE/vHjJXgbTBtFcSYjgC7SH+QyeVpUPdkZZ8clo0+3vInXLOasqVeHPqEhPBiCcppYWY5g4Qjzy+4sTbTdptjyDimTw90H7jKjex11apDo9i3FU+tDy22vnv0R4yyQZZ9gCK/7OXqaSVIgJWon0usn2oZJAf1GqOpauYXOFGqr03GmULmdXrckMGMA8WkqKynT62CMbFDXn0Ir0nv1ssR+ADK0GXSpmu86iDGOcXZJZ6Fem2UFrKkv102HjL0lPagoiTE1O5hbAQvorVGniz1HueVLg2cAis9Pvd9tn1xDGcDdGnWXdNwHVwYgrUw1s//f2c2eJGufCB6wfOVGuVTdZT17uLEgmx0OmecwV4mWW1Czfgun4w+MEYY7hUc52KLL/Z3N0eM5EMg/1nRC1n9ubq3Z1kqHMB3brrK5h7y1LGjbjk/hvu7hl5fi68PMXvS1YWNyozdHDk1mG/2vO/AWTAADNN75faLTVoHvsBnD6M+glm71ns9692diudyG9VF04Yj629mk4opeUFn9NHdiheMzgTb6wCDc+R2G4dK0WqI7SiM2a//yVpVhvthBs0x3uQYweXy5PH56pAIl5sgweiuWybl/9JZoFAzADMumc6S5pL5J2MHIOUGqnNp72pCmzt/AS5YIN2pMG4HVS0MoOMc44fOGdf825aFzMTamgJGAh/SbONr5aiSpoKWovxXoJZNjPhqlo9u960Wf9w1B+sohedx/1ppHnubFalo6oXPZ2LtZxyqgqEr5Krz4lF4f2QG6hXQEJe1KtR0Ca4LNny6BTQZ6zC3RbDERleZP7SVbyh21kp4C7oMkAZV+dJUdAIYdw9HqMyEsnniKc+iXNU+8ssMIUQIJyJ62SSp3En7wZvqi/Luyn9sWMdZ+BfmFbERU4lAOwn2z5GN9craaffkhvuads9R0u+eWDOE9LZepBKbM2sEs722qewT/RwZE963DPap0Vq1XWE9dATNNtggRaXvgzA+qLdrDdIlrhKxe695wTWzoYd/jwmqXFG0FfAMmtgZ7nUj+NL4x3jIIoORbRH0EMd1fkWFe7V9qicyzrFmmZptLtU3YaS/ZtmS30AuMs7vgEsILETrL7ZJuOZVRg85vrqVxur3hMHJarDE4n1qucIPru7iWjJb6doNB45F4WM+qv8Vm2o19arwxYu/fL6+F01ByOtcw945M30wGfDmxuXpL+6wBon3Np4fTWAWWELX4BgBWeiJLMy5inhGNrLkEvwgg1nYcEzGeltG7rNkpEQvGUeQacm4TjLaj8hxQePFLrVHvrqYUrYuRZ3WPnl35+p/OcBE2rADMtWQoQ6GDAvCEbDBCSmStw+sV+EI0tAR4Tmy+n+2dSb+6LTVjWWg50oj4aj5HBidpBPx6hnSCgX0t185p5dAZC4kR1gTdV78G48LKqyRTqK977ckWRdLIlX7hXjnom2YNLJtswGZwLlLfEnOfpbJXiE913vuxMJWuqxkIE+JHwZQGeF6fi2mw2cWGyNU720rRLBvqBuwxbP4lSjf3yBp01IY0wHVvaFbQV3Xr2HQB6lO6WgcBOgMPSWazUFqV7ANIq3DkLVwI3yfEmOZRy57Jzi9HmQxwtQbNQXuyRlxdCcH0+cGzBZJYnlCzAz3barPyw0SI1wyChIBlf2XDqIwVS8dcJGDSzmQNvA0uJOroLfwv7r+2Xtns90NR6NiRId3s7mTgkk/MzcDwLWnx484NlrzRfWibFLfFbPwJJThIkQrfwZzP0R/J/l2e6nvL1z4eNtEMSXBaNyNGYvKsimakrfQm6RyLfdczTPl8QU+XvlxhvflcymImCVQhCcJx2Db0j6ZK+vdtkJQ289QIRag7QHbYrtJWiF+/NXd+QdNYsSlIZdca5jYasAiSax9F5V+ClB24uTvzZuTdZX2a36iil6MHSII46NTvEP8F3wy/bcqoQoU4OBKnt/BltYwacF+lOuMdc6GnAGKcZ8Xpd4HD0hcNgyaYSzRPADXWUsu6VevsjUHIAzrRBGJp9sP6e2P5xcbbVepGB5WPgEONUAj8Fv7QZX9PkByHvgZ7DFFlaaKOmK10wnTPIAhm/EmvVgMZQAA48Ur/s896UKJYo6hFn2Yg5VFLb4xaBh2/kMuxSN6DM8n2//7mrTXluo7Ph2bNTM0+ENEzauMgKLJGUsD0DAfXituPyG0mhqzDuFRzaoHyvtKiJvusbxe41y/I5PvRHy5gYbHIEkvYTiHiGnRAB4aqDYilBaq41QUw5loApZ5J2AWSQ1obV9QVk3jXS4rD7XDgPCmR39NSkaU3JTPHTSCmgZfEcFbBruHMEVy/WCkoaY0Oww7hz++NbqluDPaiOKMJIwm7NeIMtucnOlpbTI1F8CEcbBdl8cLXQi8T/yHIhkwzjB7ELH3gDucVe0t8VpkVe4E8h6hlsHoEfTUQCZ6D3kipyR7rmRJx0KfbbKeAtMTGrSDTVRgHL4Mb1umpPuOnwArmVnCvP/MtVxYutSnuK6QEwR0zURlDVCi0xnzEu7jeiqf7PgpCSBMBV5uLy2R1lzWZNHpWY963mz3PI7xo8K1zPUWa3yIeL09G1eQkxtKcmUjcStMdPDNsqMFax0Rz5pYqxG44GdyUUEBW//SNCb6eQSyNGIbM5J5ZIp64VKZ0sFPODVCGTyoVUynMkbouE1lk7JIF70LbJfVSnJizPiZV1fGXMmIe7O3bAHWR0/m51/fHzBZRXL8qYk6+GQ7K+RzUue2JVtvKTYh+p8mBijnQAu4SjN4wteIhc4Dx22R0qwLkLsPP6UwJ8p3rErt6fBOndRqZG0VLxEU0QF5K1+9+KNMAVfZALsRAvJElK1EpdJVCGoncFKEjha/Y/fAaXs978/QwlCwRZ/un5t8f4aMLuBLmipcPf4KvqzFk4R+kJZiO2biXuUPBFBheqVfqihY7Z3Bc9FVSJn4QPb1KkU9nFbUe4/7+GypePKawSYvZsHzYMElcsjaNmrwIA/vMZuk3B1znjsq2hu7+qUNpobpJLuJMK8kgkNnzQBmmAeuh2gLQlymqvvpipSrPBWHwNpDpWPjaSYGgW/r+TgUDderlM93D8X0EJa6+7PPMp/x2QcYBB8GYnteENaf36MgsDbSo/Ohuiz5z6n7dU7DkmRZYJXAX9kLMZU/xFVV6LoUmERvBCHqR8zNVxohBPcBle5ZSs3/sCof7UWV51RJcPU89PJ04xlzt+tL55cerEwtF7Bws/rLHzG6panMnj9u4BR45OxnAw6oO+xEITSCWRf1hIzOP4DYUSfbXhrPb775nviEFmIKG4BK/sCPg7Cozn48RHeaTSQa8pfiGrygp0zvfv01NsptsujKI83g/9W5eukadSEANmz2nmM/6/dk6y+llJDKl7wHhm8FZegWywhIadk7qVX0aVkSRlJ0B0JNV9Y0Fh4a2alkI5h5emKJ4Ut/Af/4pvxmDu8IEhDlMsMIq4Z/7wVhEl7ei3BFnp6y+kCkGNZo5Rzah4fsG1ExVcFVPtyIVzAiWlD7pMcYToihgI2MXeD6cYopZWpfsQSF6EEOLHiuWxEdxxY4qZsi5fJKzxLHDQLULbYVZUJLgnGOP4Iseazk5vhaW2hau+GP9JOx0URqh5pTEjadfn/8Js82e0BYHWPAKD6aQ5m+IMKsNFv22wZNDEvxajUi20MYwPtyukaPty9NQ3OYykwfw7GgFPh3RgWx9RAdZceRrXP1zTfYbu0R8UQSJM4jSjOO+8tV4KSlHZEgBYjvWWBzDieyzD0mOAATcOWIpL7IHOgzb75GWzT/82NUm9Obkbz+9iySTFoHstDqUv9/UdOy3ZLFXzV+28EC+wFuxWtgRZhn04pWJUOyB2itVUtt3vOywBaNm1Ox2t8M2kG88ldtMhidFL5wzb2TgqXx+dJI8xDxouXqttjW94cMLgyH7lksdX88mkzCTLoAGUcMK/UZJXTrrdQN1FYRRa3Sg0sGrtWTG1eFUD3R5/zC58C2VVdPKEYXRc5IsHJGQuW4iTMXSFaN8ltsnZKMLrArTfzlv7RYtedB37TUIfBKGII+LDRh94mqjlLOnmbkkijBBsaxLbjMrBIYJ3a7YAVk1RnU4tL08AJ2trzpkqSHA58lLPPip7ARgps4FGfxuY9PGg0+9U1vhOHfHfdgkMK3h5Tb+2JPRADn59Wr+5KwxF6DTgsbPP/yIYEh/B6VDhxFO5fNeddZM2zo1RqJ25ZXwnLUU49F7Ci8C6xIO/gqd3/FEIX1uj7BUEt0Umsvn070NLwtSY+RFCOTFYYDzl60BTuXbJVwEFnFkLT0Ogts3bbqaYfIYZlQPeAT8ZAb3K3jdla35UQK4i81LWWyFH47/P3d917wYaFZuEVfZz2ZKWxiN8kyKW5T63cW1bf+khNZMhOe0R92O34Gp1v3DhAd0jfL6OwW5VXkgP1tr3LHALime4pvireCZLocUuTcuK7duZolnwHfwrn9QfOKWZstYDqLeMW6zMCxyS83TDVy+quWGKrTWDSxhgEOSLoqhN9IiKM4u3pkY7EmyDliYyKCfITw1FlrP9sfY2+sN92KZNtzm0FWHEtcbyTxOmTYGN2JzY86BHMce6HhE3Dr17StX4ckI6B56H7/5tBKlmjkg6qhxDeu56a4jS69g4bgUzcOd+OUpyKLCoergqQURnzE2+hz5Xa3WdtQ7kFqov1JlX2c3kRqv2n8296KxUI7MbAnrkvRUfj21s7DcgNxDaJ6xO7ThWR048t0D8RMwkYVJOnomdJ5fzTjftCcJEnBTG7+TunGOPcpV23oFayoctY/c+nqfcMjgtW4gKN94jljP+e9pnnF6gRJ+emgS9Xm3966d6Nz9BAUzCYjTC0tbsuOkfRUY/0L9fwYcLn9qqWslKjkw5CCUOs71ZmIWIaR8vFIrGuRDakUMOh25QmNqISmqfI7834C14bc+vJiJEQutSrs133ONNokxlAhW7zXk3AJ0ORGXJ6oEKN1TZShMaVL+16er6iDcaS0pgWe4jsaPWQfUgy2+dKqiMyciQZxsIGWHxY9C0z2kQ2+nsbP5lDD0+bQZ7RDyQ97374kaBpGhTDULpRUGFESSYOv5MqEboMmlHKeMz4j6KPVQSdlZKuiRs9l9Ud8KEacUarjTGONvKtCHrnz+M9acYk8+N2VOmHvYa/NwaceaXmmnSR7o/XUjJac9U96+gogpcWAiRh6Y4V7gmfYZ7BUBVVo0tHJ6/fuLUU6aR3uJbMzVmYRuBQbAaoaBpU5cs1TjcULamN2GypgsZrbcnlR5bAsvfFW01HPARk/vxDg4ck3IqvbkWNQ0R2LCZX6K1AAOtbKz1Wp7LizpOANuIba2QdBX6YOKfi+dsl8QFhzYnAMxHRSr/sgZO1VZeroKXG6NdoBsCfmRoqefIJ4R5VOX+jkep6r5sOxUrTEU2SwVJ8gdcWbNWqAXc4k0k36xTpXtOsVGC7umJ6nAUyv6yvOdVmJULDT3bG+UUkUujGeYnv+za3dvBMfxuuIUq4OzEFgJOWCDAaOH+2Sf/YEfHIXZLpkGjOYC83lxZvHZ3SczHZdn49gIoJNnh2fd4lIfEjiCeQ63gNHiKq3PHkr+qV/0/8r/JBWCC6lDX6jB3sriXrzbmKrWMkElTr/m8gR4WTh6pZpvnUpRSytmzRHxxdthxh1u+sVZYeqF47HiEqn4WhADmRW4N0ej3hg5EkxDoDneUZ5clIaNXeo44PSz3saYMJcayyZM9/KbuYfxWfSwucaV5cf3DdAT2FgqwKuzalh2tEPEqS9aUWXPGlaoilyAkclpkD4bq7F5J6M3aSigdhUJV63AiqxBeG/aF/dIdj1QC7CdxRwnNhTpgJj2eCF2LiG5ZBv0ryFB/S8tCqFaiFakEOpUVAmjFSAKWmzmqUf0GAOXQ0WLMWHMhZg3UKClC6s3oAZa6dGbrwSWFrTo7WDl2vGYSIHWZB7cOidrv8w6pdxnGUnrS8SBNiUkvngSNDryP+6lgt9Kc2Yxn1f23M2309wQ+EM+HZDLG4Wn1Vt91VsnkQH5u7okWJDjR+6bfJjCc/+3CmHaQay3fRg79uG1tFAvsm39E1KUlAQsPKXQtgw5fYLjn1yG+OCrDLgyuhc3lXr8RrmySdwoods1Lwzg+XEBVtqW/Vjq+IbQaDksNaJS6e1PJC1z1ZE1KFAtySZH6N5YXNY/rIDwzqBkEF2b+imJmEmfFpbSE9WmE48mYmYPAUtJOUag1F6hyUu5ajGhfK7U5Mq2xwCEH87LeDDYcDyOyAw1EaYgbXor516c7Sl+3pD2GL2RhMSsG2E47gWP6iqU1U4rGDYRscOrDGEjcwX6n/W7iugGblGj6949MyIETstexPU1fWap83IyJS4g4gNPf7cy5Ba6w8CEZ0qswcsfDyEJU47+CxrLZwd3EIVt90JhM0LVTH+XRUmOyzWyw9fCzD30ryU7444S/6fgeaHozUp2rugfRxmoezo+73bl/ct9rE6gQb44tnp7soWa/2BdXEQluzIGInDOQZgsQGZa0pZ0W4hbPANRMdIlDfce3NLZVwTd6E7jzj0b+o6nWwmEkj6RFk3EST73WrqnSiSXhX9PMWBntMQUjam3GIKIFTzVKst6wOOwMmFvvSGRxDcHIyoKvHpoJ089heprH1V25PQtMbpFLpDYcHx6yM+riLMhAriZUvXiFseMh2Bhk6454Lxj7b1nS1JqDv3GWtPSHWMF60p+kNjLOlWZ2/F+aQ79K8he25nibrNjbViLct5/UVvGg4QeRel6Z8+5N246PSPCJSDZv0fvAKMcQcy3PuZOwj0e5NWUEH32XxZgHfxVCUN3kutjOTG0xUQIqZigCoC0A9Q7YhJzft3BCLQrUqpt7JGjKMjLlQQlkgFHbQRjsCqkIt5Xikas23MyafP9yz3Y+/zxijmEi1fqixQ7Vf3dWjOqywm1qZgkWMZNvZ5nU4N7xx2zLdEoJbVBUV0lSXsPouFhv8Zbv87rGnE8ZkRZf/OZ5/ssZ6/s/1S9lxKpnquQVqSKxS5LATu1PYXv+DPL6DAF0xZS/P/ga/PCM5vlSrUmqZZQGea/PQwbTPrj8s4OCqGPazhEydy3ei+IqMkswElGmOd+lVRVMHF3zTBnCZu/EKZOI0arNNNCiyQmKxqfaN6CNlt+AXROCx0qP7LYp5jsvnwiUMSkzWN3KDA5MXuei51j/OqqmffyJs2TYUtUnryF8mh6iUCUO+wz5sp7IwPq4GoxO8gst6Kl9A2SZPW+yPNCWx1hWXfuq0Y2W/HE2gMQePcPmRR0dxZ3KsgDhcR5A6DhuGQAp1WMAw7BT95GpUFAYPamQs241JO4oFCDidyF7yKhDtQ1D+Z2d1tbta1TLTAz2FSvE+w30HrsimGttblOFn8SQLLZcCyGrS+MnsVvkpah6U4u6QfVeFZVoJ/e1vQ4eflV9Tb/usLpK1R7YewOc63bpdff/g7Wmsh2Zot1m5/UW9J6oGBe65tmAZyLyXqLFh4lojfsING+I+Rooe/Dw3fG+qKH29Kjxj6dLRFTx9QMvrLbHgM+U3O0GW6DseiZlzfE/vN4j4nz2kQUswB+UocPdGDIdse0vW1H4CYEe+yS9qYBjd1BKk6FGeNHWCS2qbyIEdR2dJshZyBrNV1MJ6nXI4oVXjsuQUWabduqLaRZRKQSptQdDqaeNufneBHIoJvfmqIHEoeSgcnPegtq6ADyTV2kvmN56w50egpNVH3fQEKgpFm8tfVUg2nsFz9uk8d/oZs6oGeYXHqMdHu6CAEchAHDJvlT5LJ+YStjGxncigIu3l3vMIPy8pSH+7vbdK2d9CYiB0y7xZbilSNjL46v609g4zJckKlb8q71rushYEGFMqq8nbGhm3xVPTMUc8jelXejfN1bB8j3WhcGn5BrWDJFCnTq+kvdtzaxbEDQxdaJ/ayVkyTRHc1gZIDsWPP+kcx/P8nnmV1ECNMcoix/nrGf+B5p/M+qzJUhIKD4JwMl39m0ZCyslaMKIfHnUKVtLxHocfGnYJDgBUpV7eZ+1K+9q92mua1Ulk5LuE5bOHrKdYVLlAWz0H1wrliwv/o0wH79uc8zJ1cg11eHGk5zlbpymy5hqp+5Me472jVefE9pUV8r7QXXrb7r81aALyQ7vyBYdgJVWiUbguw7qaPtCDrG5nmTq8E+33MzixI1I+vbJqKZseD3QRexiHr9m8ycY32tJ/YTZlt9aX8quIU3g42VnUO9Jyc9sEqcje0rqBAAalwP6JMbdV9y7uBsgra/Guqhz8OzfM+B4h8b0QztvpUV7jtwEHrP0ry6662u0uhRcyIgXixRnIMRGoXx95N7DTR83IkqXIL9KCA858y3yrkt8UCeoavDT0LNJB2EFSTcLT90PlnuPs8dLiloePPtmHSTxIO7TtX5d8UUVbt22RlUquiyS9CCgcjGQpmRQjIZQ9H1HAWm2WEvzAS9r78xQhyRF43Sfyd2s8gKhq0BM+W+fjn7iGKAtLeVJdEbu16LMweda+jCgaCqqJFkl4u8BxQWO8Vy2WdDVDFFglFnNxKIsOVsr5QjiPIjt7YVaEIHkzE5g4voqFNcenYjEIsVQ2Wp3pl+HxAoBPWQmJ9Rica6NjgtMFpm91FuA0Q8jPv/P0E8CtLz8by/BRc9OChcEQEDvfDYje3MFBjUVCJYq3310jByxEgaaX8WyrLXsEzfT24vXfgJnGWui0hkeqc/uUZvJEgDi3Cl54msZcc4hHuWqcwuoOGEPt0y2InW06/9Lpyd9tLm7y/IPmqVn3qG+MVqd+nAMoh9LrWAJjfa3IXsDsgaUKJGO+fD5zMQlcwgYLJ7uzT/CnSWPpt+BWJkIgKFTMlfhlhZCib8G/+Ckx/s+cT7i/pzAn+jLA7UpU5y5JO8VuG1Cc4cXm2/nXyJjsb4NGSausvDTGyw5bEHUYJvVTjU5lOewAgNjAuF128ZMfQ0o95/nMzZ322Y8758i+1UdMh/aXq4A5tkh8tavqOu4cmk0pTUP3JFtG+d1W627fabmRXEjEb6idTYGiKJjblHHEw3ueCMEbvKv/I3uganPz0q0uObE/gpa7eW+ou3cwBQGKfqDVV5VF0M9CDrLJE9Mnvr4zntwo1HYfaKe8l3X8aCqSTJkyCa3KIHaWsiT8b7brkiZwx24sqqKKLM7fjlHORJ0AUPFkeusKoMF9Evy0MOsICbvonz0gwm47h/g4ZvS7l5XoJ+obR3Vf8hjTsSlhQG7vOuRWxin/t303KL5aA5R3ShHtHYFZz+m0Ez6rcbXQfFM0kKqUFGlhqrD2MJQv4h1Q8GmYkNXmn4EIndmrJnaSertPAl4dnstuqDGtP/JoNM/8IGviYoqtvc8nBRq1MEYo9fZP6k0soxGDFolwqCJe1S15tXnhc5zrtVzbn1ShCwA6EIjzW97QtoZfbSKkU0ZhlJ55YpQ5VtTeGvwKcqKZlN1504RT6ZdDLu2hIl4QOp+G5FqGQW57lPJ9eEDEriU5/HVEBSgaMVpsWrmiELvputvXSAhG6JL4SvyslpVmjZXPqSEQ4yQ61eh8lxZ0JQiD6o/yzBDgZgg7yihD5djxzn+KakELjymZWBrxgC/ygrhLK5OecXwm4OaJvuvAteuzvhiqy19gs1/7tSzUnwuXaSmMtlcVjytfUFrPO78uu3YMSB5rCK1WR2wm7dflFQXGZrONq9w7bfyThBLSudRRZ/TeMYE0XE2sLEmm91VrjzozaqE/+AT8YZqb55PacQh6uqVtVjYn82v0H4cMQR8mr2b8rRUQpuRtbyFRKpZR2dzc/3oCtZlK1leELmL9LTojewzh6eGdRzCvTmAK5ISn/Xr2FLIwD2rc0oDku7+09PtnvxRNr+DAxhFVeIdesTyVHk6xt4SgOygaueusJqyQjjAldcYU/pmXq8vQAvFQxyXXXPDfObMFR5Q+/Tl5On0sB0e0oU6JTRbASHW2sUyrUUkzD3ExANGQjs58ivK2jniUuuX07RNDLkW/bzam24+AnPk3cxMlrKRZpRYYZjRkaq0eXInpJomsd0IFYFTYB44IM9NxTDkMK+RHnGR0tknHHaCnRFBW51IK8VNqOJyJ6yUObDVYqT+1nizVJgCSZD9u09XMuKSu3y75Ie6bQ3FgQjoyNTSvj0ycBcfSOKd0s1UbdYQl8ourRpKhpBg0SylrE7izbDB7bincL+LqoYIr0nvbKs+i/ZaZ2rRN4LnwVvOWJ1R/erfWsyd9itCPt4nJA8X3ERpWOiNuf2Opuc1iMAlfL08Oyn9wLBZfQ0NRGFdt+zEqSM84cRn04BBmbtzSu6QElBVcgwM7XbhVbmM0VSAG47QW+bLnxTM3J+LEY9BZsXL7YBf/Qt9HZiIysTVyxo0wS46/zdVM3O2ioBrw70MdV5hyZu9e8TwV2koTJwGZ3eFGCPTucmKLlfpmebbXD7qB1SDz/mq3sDfS6Mq7OetG4l+qAtpzI/yVhdvkmw832tU8o4CT+5Nl1sk4N64JzmqaW0rDlNx4qeXZxQ31V1JkCxPPkEKvIU8RTy4HHUIYnmHVh8FE3BKyAWSAZH9xbar0LFzPEVBYnM7+qy7MfJ8DguDKRJb/YxwsomHAXno/pN7yygqksBugGd+YsaLRbVE4cpifnlfARU4E+57UXZQhvBilyCjtqFZhLLTbFmPTppDIMOmCdynHhx0ecwRn9t3yXxV77NDTTb7T/oubPbxmK1/bVZzH7IbvK476VM0gWkFU1S6jGDqc/JmBuIi/6UaaiNYf+dmN5PzKQKpCvp8lxC09nn7w45jERfO8VPQa2UJo3gJqfmGpLTc2HiGrW+We4OkjgUrjgnP3QgYIOqwK6m+xafeF0mb9yHcX1noZtaht4oFIxRN+6sAz+ei9GBk6bboF2X0q9GL3+LmfUpM3dWJRHUKJP1i//50+tudUyMfzhKSo8qhiDLCmJQEqCUPiOlZdQhQcF+C/XTknvuzgVP8R0eOocEDDFMPLNY5u5sOp4uyarZL98ehdfGxqSI0eFZPeP8e4geqNCgROA4ToJMZZJQK9P7V+WMHXtQ0iXYFBgrZzpk335mzfJTl8aFt89vVfJ+cbdEsxA3Ow1CUjRt0rPNLPoYvbdqXhat2/Pc/OrDMpHC6DC4A73utwPAhjDknjnzoEpREbkjNiEE0+IPnJ/Jq5MAlOyVOefDY/q7z+iWKoFwlHHTWPguZjIwYNTn/pMDnqMLbHKCStG6iG2GYsZ8Q7DLvnq1d6HTAtgNZ6E2PrjWOkpFl00Uc/sFEID/tQyODbpgGtsfBpdGBJQF9Y0FWYFLb4g/f6irVftAhVqM6DChIvzBRDRmRnycEccMMBTwneeHEViw6TMrRBPicFF63G6HZoBS9stLd5whkgpFZhHTmiUO9Sm1v7ZInN8Ug9qiU9d2KqIXkxvqtJ49KDS8qgS/awUqkLKei3Xboswwb+Rv3a7z1ukE0RxXxATb59pqROaVKqQJWBDq25AXSAKoCZGQRxzRBeJhj94UZBa4K2Sdw7NFKJojI19G1CLNKettynm5w0lCuCmpJZ0gDjl5JZ8xq+mXYKeXGy8g4tdhxr1DihrHhDJ18Fp+9dxEafOeI7A3cRGyfIlICyLUX/ePGY2jvIgQQ9KA0vbTNUzs7xV4lxT8ZyoiD9vKbN/XzvaG831YZXqTbKbqu/4n4+/wxHhUtX89kiEovVOXTbHdx8n+4shjzh9Fuvzz/vNPh28skG3jfqjyWzV06TDvvNhRdeHLgjqd1JANc5YkG+QwTzDThS5XI+lsSw+S0WAUPPGTOzJc9JLio3Xa0Q1cB9naIr/B0sxuflVgDXjrp1/n8istZGWNZQo1wdLd75N21vHitDJqu3MpO89r1i968nyXO2mDO8rkVjNU4BwNj3pNYycFIeIX7QTfJej4bnxqbeFHZkI4CsDl9Rt/qAy1YBJOz0J+cVD4CIJvtgbvs8NwNJvJRa5zsWQ5SlAlaYZ2Vq4tI08M6Ujdnk07X56noxNXDTUZPS9VVWP189BJHUeOWyp0Rh2KrchX/QqdYL76z51xO0jq4bUD6G+4AmRLq4RE8mh/hdHF2xX01yQObctQ/FDOpjBqkP4hQICn2Y90OwqwgrNAtMy+10WsLvfjKYmCxRXjRahpl6hu3XdsGg/VRQlH2dJrSq5/75YhxFTxXM3NA8Fl53udWZCa4a/yg6zuLv0K972FrG2QC57mlneQ5Fg/L+C/SjtzeTwSB0lhsidxQuiqr3zxvMbB3Fa08puKiHkOood7JxnTgyAQV/vJOFWZdJi/cZD47A6P8f6cbqWRFpzPwntaQ7vGWTmmVUnkMFq5yopnzg5agygBAhscRWysyaQsEO21vcBF3oQ4I8JvMbNno4AZcnQKvuRa0wMcJ/RNFCmwSfEj0lAWQMd6VcYOWNXZLAlXni8Hoz5z5o0+p55jxWqR82vfGF+qb3GlksQtp3p2mgLigeEEH9zPknsDghGDVMUlrRYbEpYyhTqbK6kSkpwN3TzaTyyB1V6IwxrNbp+E7U0ZyAagVSVgWX6yRjEh9R/Ot+eykkKYsRhEG92CH+kL1jYHXDYhuWeDkcSi0ip/SDxh/GN2v+sK8sRg0dOewMl0wbzmXqTkFB0ZvBYdKWMrSPvnXvzM0Odoay1GQnbBcKG4Khtu/P6VWQtIIdQ/l4F2DwZ6F/RY/i4SHaSR2J2sGnhqNjIQNjXwZfgTl6zu4dG6rH4Kl0BJQRbc1zjroG8SAw3yAuJHSItTKxNDqNAFRnhOtKIjfT8BJgTz+4ZHu5s2tDRVL0dkGtnQWqBSg2sHgFwtBdbT1Tu0PxoPKgG5TXtUC/dZWAXg+TTezImGAeoeX6pcXfeIZzrJLTeygFMT+7tHKuUB8p+WWfbZKWlphSd+/ypfENyF4RdRAv8z0UPCTL+e5QymQNn5jg7Jljq40OlAv1CzXeCeXyANOTGahanXPmzqKGxIW7LiZhLAJHqftmkwoJw2Zn2xTMuE5mZuhOhXs9+85bUnPy5tenW/VsRi6PaUd/7ZUYCpRo7kFPl2KST5jENDO+s41lPZ9BSEi11ClUGedzq8M6X17o6TT78HzHJXv5W/BEfBxkpw8UJ0z71BUdFSR1nBcGULFbwA+hm/j5AN/gFUEnJnt4RPkgWLFje+LClnoriX/c5mjb0iFuLSunQ1njik3raPJdHJ5MPQhMQj8LaqOaajM8lYAVvHwanQlSliGapT1KzjYnN3AyXWiGflnMbr4JMVTGjClXYUemIDDVnNDeOI1yUsrIJQFxS1PlthI9iVyEXJ/SXO7Wvk9nAOLQ9ALF+YyrCy77E7CvPjv9nAvYFAz+h8JSo3hX0dhwV1FVUu9ugcUjm/15qHsnbuDoh02JwixS+KF6Lrobxd0lrAVOMOsKY2PBmSv1jUPTlC2meahF1NMEaF+hbb9LExSpqN9C0/FRU0HIZwmmvj0SZ490M69tdu+qkRwPpMkZccEFqz64pKgmd+c4DKF5+y2TYNl1Mwe+Yz2qNsShVeaQb2GHPGYKvj53g2c5/5sFkpfgMv7GfREcEixDjbznxH45krYs3409QlslcSVsRlfMiLLpLNNvMJtI8D9HUFonhUun1bYoSFWA//wyu7L9+iUQa1XvaM/CGq0wcNO6tlaX5YXAU3XoCidsQ+WgrOIgyYUvkvNJS5nSCcmcpmWb9zrV0rIqubFjOeoozH4IL5GVN4310q/01DWRokvdukeAP19pT60/Ajwo1MaaYt/vvDzsBPRI7T23dDtq1cgGKm+6r+4D3wGKQYjnmoip5vOwV8vSRWKnlSxtVDZWcpdd/5xhbYpIItxmF9dD3Cvum4IpYfWYGXgkTt2Uirx7pdrvaaIoBgx/mwz2I1ufpOGPnF8oqgrRlQY5z87WM+tAEilIisvkbcBShXjt+jIJ+b6n77uaKC0SbJMwcfZyCKOjpWG1DvwgqIdT06cnB9HiBJ81aKDe3igGmo7870dyCqL5DX+NBcr7/DvLHgaQ5d+hChzmmXAc+0rWrly7KikdH2yNHBxAAaRNlSXTwmfeoFdvp3vXD14UXJ5xCfGWtsL51BaNeNZ+qh/oCAgdZ54fOfCv9PH+aBZPxVYgrxs7tHkLFDmjLT0r4a4CaDmVC4yhz4OqRgBWR5BH+rRHJt322DpFw9k7jrUrnkOtzgzWSsC1AK7rzemRUHxQLa/H7uMsJCljkXDdhfEWfYzq9RwxwEfTA7622G9SA1EEI03GsC3TBzfcUHefFv7dQa8SHraMRBVUtHWNGLBVt7GLk8RHESZGdPVnujBVkF5+jt5cFYTE12K7qIhKRAUBp+gPCMK8Tmqczz5fPvf1Mi0MiCIF6uFa1a3xy/za18C6Mo3wsq0ftthvsVDntYxE9t5x/hH1H1oqwC20kld9hMDLL5a/UCIJqd2x1wpBxMHx0HE736328rik936O2XsxDzw1nD/+S8sfAvUkr5v42v2DJJCfpjct66Y49cCJl8dzwuylCKMO8cXv3JG6GeD10oC3IvUxSWlGrDM6avV5u1/l4Ip06woqHkR4lmmRNiFqP3sMVK8Chkh6AUspK8L2z9p8D+y5frhQ8TZhJkNGTOdGdmOxglChK19eWOWGvtjUtAhbzyMfjAJs7nKZshSgQocwhH71WqL+Cd9SLs+NFiv9z0A5a1sPPjt1ou7AW2GJUOszsviS1DW0kGjY48G4CctA+B8avFoFInmEyQCuuPs9A8fZ/YFTMM5Vyp/E7DiDfo+/UtzfFCrIyILg/NDItmzhXWSzlP17DzqccmMmB4yyPJPukM7iJMGVde+ZxzdGefm3iuD66IUxrLxicxZloON4MAuWWrqWX4/JgXpFAA4H+UldzF7RzBJuXxB4eLUYxZ5s8QanyqUxfBesU48NJN3K68EmoSBUCdNKAX4uA0zaeTdc6MRJTde/gV2S4hXyOzezUkZSQDEvRjCTOy+4pyBxT1YWWgrk7wHus4xdaw/WAuPfBRUk8ofoJ3FN3PfKlOFJuEHV50jTiddbBrI1sTfEZSNZSayebXI+GtAinU1YISC0ZRUtM7SbLeaIUanSj8ODplSbWOZu5N9oCylS+HZAkxsFxeHx/wZrC/xzZk/C6Kt6I8IK7MocUZdK+ciBQmjbgQcAZ9yL3GDr/1sPx3/UZ0QajJJ8gwu78/0gLScmb0+OWw+3pMyuc7BqD94lUubWdBa1Wlpwp846xj7x1M5ayp+UqaN9ZeFWOVjcmsnWHX/sBfd/rbnJ/zyWxyukE9CBWAKtGcXvst2c6GpWCi9oPHCIcMqxZPBaXrTur2v43kFJeE4HaNmauXyIr8iwZyw+2TKXKv0XWJEPpYV4nM62Hqp+qqyqu1lCoPXG3b+uCMn6dAig05vtSw0X67Ona0+ZzWpQQ94G7LhGehdyNriOf5X9RLNCuqW/ilVA17zlmiVQfZhI5FUjqqhJFUqo8p4365EDN2CrYq+7c7d5L3SiwC7QHxCbyfJu/xDQ3iqph6hbt2xIfcFgn8ASPeUsgaEORFtMrof0HHxvGtjczFqUC4G2iMuWhl2T93PN5KBrlfj8Un6j+vCDYIChs0Q8EL/69b7z1k785dDYanjhm6BUX+ngEKMGH5eKYGYIsjfdTMnAsYpDr5IM7lG6i+WE2W6z1ZijxjIecpHuq/3da0ae3tqEXjerGQBdUwf5JZnVrXUZaWIbHHJ1bcwgsQDjhiWBPNIVgDzlkXfxEhn3eahRS67vbKTn/lU+I8/fMx3lOlNRNTEdHMS2CqRHGp0CN5VHUIjtQMuu8dPt9zTB6V1DT5290D/xxcgxQUiggNcQ2d6+Ardeoeok7uymmKxCMECY6Cw9570DLSvQOerFi/i1bCTavGO41oWbi2nwql92NTBylCga8BHGGpZHEBx4BIJE330mz6/3UtPZF4h27ywLqHEU9Vn6PwXIzbo/ij34vsbMxlQX3+Ttd7xrIS0giWdolQV9PNLzENagb1MOAMjKRPkgrl+1W4o9NB2rdXGe5wz7cYkC73n23aaok1imBiK42/e189xoWHowqIIoOSGRJmwS/ZgY/XjQmP3kZCKCalLXJOEkWEhgxli+k4mMb2rLadj3xTh57IVmpT3jxHMQ1u82SdbZ9yoWoWmpdYhFkm31WKLYRCQHhFlRGJsuxLV+FMAXdFQH/Zy4z//jSGOO7FSiZELEPug/7ksMmM59Ln4/TatgFJkMA9PK0PIJEUkX51Cx28PKUXFNHsyYKYsruTw7Gnv3W5AUl8w18I//wVEorzkNqI+k5e1BoZnwarGiof4dJmJB0qQWRYmS/HzhT+5WlLUkGt2xd3+YIaCTl/mjLOQy/1P+Y/eL986KbydP7VWSZWupe9f6JW7+ZERe7hvCGHmiAJgoS8OVCjbk7XyCSuG+ZfGREQ3KKh984FTOrq8bOaQraWyOQy+YZUgzeyWGSEUeGKiMXuWN5WuFSH4MfN8d/R3j8ET8ROS5hLj+coMCP6Jt5o6oJjzDAHn6jeC8MoK/Y+46ijvzpoxd2UUOftIws2rNtxvBu2zDB7FDtYDZLrV3o9meDZRbGTIQj9IGjJ5/vpWXWRQuHP6fLH1rblW3zSVt7hrx02LWLQD+H4yMMuGq+OrVWWfUwY32F5kWYXijhMb6zVp/3G5e4jypd+r30OzVoDwDymFUpbRsnbVLvbSf4RcpLCCPqsQKHoBXs4JEhOplcxtJv/9y1dIT5POIrPjweJmLJxL6AjEfesupjmyi3j5DQslVsplQm4W5VVPhBNOX+upFSezVYG7tCfx28FtvAfpoAnSof4NaWBje8fm7GmkqR84MtjWcaltC67f4/lkfuExwxKGrIbDxn3VWwL9RByf6MMZ4kP6Mvqu2Rd1vBD92/Hy/AdY/6my8S4GmVJa2o7EiB24oOls8G+TTP0VLB3+Cw16+/Icg+LzEPT4Vmul+03z9pqyoyczInb20eMQAtLViixrq3h9oOYlqOD0xk/ZqB8FbrNIMiOkxJ5hUH8QSldLUSW4Zkp/1fMPa3UlkPkSe15jcJkc4XqAXZk+UbfO8jID3C00OWQIuNEXEkrz1zcK2lk0yhahZLVywe4nx7LmBf7yFQwUHbF4hu+B8y9SP99mEyMYtQS+g5SQeU5zS60NHxt0DRgk9t9QgMZ+Fd8wMsN6N+LN23UboxqVgVXhSRH55YQJACYihgDs/wS2FTkYEvO3QlZuPnujJba+p+zikkywqhWrjxFLhXJC+qmlrHw87gAQ+2JsLQq/AtozczKBoqNpgoLNGXbE5Xd5rdRQ8LXe8MYo9tlZiZNQMwd6PNQj6gnarILli5KSjJEgsh8Ctq1lao933TELVvDwE9pII+0qajsQ61WRmwBPaQJb1JS44KB+L7fJPG0i5V6zXBO1ghSz/pTDqCZodfmyLBrNL3Jkmaayd0/wpBkbAGItpj8EAFYFkY8bAxIEeYGt4b2q05lqY7yeCORLEaatpHl67HMw+imcQd2TlNMnEQfQMwguDvS8c3T7zzsYfktZeR+G5oB+XN/D2S2RPBiUy7YDmRF8USQFifLMKR3qIfrm1T42WekSk+2PZG5TCcNCJGUcqp4jU3G0uony5s8a1x291QAP2ACcKk0eTzxTPTrX9RdtNK43GkIniQsO7vYFQpl0pXehlBZvwPHzksXexMbiJtQjDooeq6joctRUXl0hnm0fKLGbknzLfodIl5+qrZSYcmynrHH27fahJ84ljplAcea4EQUNb0tmS65RvKOiBOmCvAVPAFR1JB5pQeq1QLjHV6dEQbclVqhXwjWR1O1mitEt9V7+SpL+88r5yYQ+9yIyHbt7rSR2GcCW4QArCkMooPH1lkbE3C390+dmXCi+DEhC/AENAwafhDyNq59Xx9cBMeLsRFC7f3JZA/b5IcDHXeOk7QHf6PiEuWRjm9Oq1EGUV4pPYRsLmUdlCxGwk3sKDskj+trDycnymyJdPhbG0TtPFUBQGO2iqJB6ScDWeXbPfJ63iMs4Ir8uBM5jexad+v3oXFEyKBHJXTm8rj880f8MTuT68R34pxuONim32KnEmWf5YHWlYAfMUUbCF7wRlPe/O7Lj4A1iDqmm944PmDBf0iQnMYba0jCehK9nibVrjyhNVNY2yqsShOZ6Pr3Xw+mq6BCqgMAHuzRuuPzf8NT4oTcojv/bHApNRqps/WNDeG6W1bV8fGJvhey6HgSZBkDWYg9tcJx/zJrKHaLv9dgIQwLy0uMO9XtbDvAGSgnbFp4qcfcTKj+tnvtLcrfU18tT3fo4zp5eB4GuY2/S1yIKDjzwt5RrPAfwFEpZ5rv4KARrr++Kz3h079x1fcrjClDaREd2H5qtYmVOE421BdGfQrPy9d7Kn2y0WNfKBnrPalVFcIGfqlu6uspgPDBy9KDBNK+qt/iQUuh+ANgkbIUzFq5LJdmwBccixyGdt+wAvIKQqxJ7Z7yHxt08FhpzTUh5fGjXe1Vtn/OyLqf0z72wueoJFzBK0nT6mukuYDANXztAPQf10rZl/dzbhFRLR8TgHJJb5nt2nLQftAkngV77sUey3Io/oootLNQd13zOVWyPxbVTwXncB5qH5UwDFdRQ979R8ig7Dhm8k6cke2kANKsDolXpBcjoB3lb1D9SwsAoLdcZnLs9Nf8Emykt4PFnQ/nFWHuLVctSsYb2oVlQEaTnyb0byn7++PmH60h8GYgXR5hmbpDKjiWOYLwub+2akkHYLzpcyIx/FRch3a/RExRP84JGH4r1FLh/N+r0338GpcYpBLLDXR4JbOQSbzyb7FHzw1DXctPRi60XI1T7e5myzesV/8xKB/tYtBiLdauD5unA0gnsHTWT0Jq8JRk1kZjGIfspWGF2jZWhu9DOV+nrNtBK+t0kRtQTY17C7dkFfTUjQRG2zqqeWudi3OqGYIAw3W3WYJ1+APLm6hN5A1604zyLC8Ot3EOK/OkdvKPaMH7XaB56WaHVoVfmMdkzx9lfkmIwwfFw+VyEi6su4oCZn0FFZpQ13WwtGlC/UBSG6/dSzSqPpQaz745VkbVOq27VVfsxEAl+u110+e7fRpWRyTPsOwRlAda5bQffhkGtIK0maa11dM6PF0FSotRhUkyskH7btSjrrRNf2AEnhF+tIhLJpnGAGvuWf0E7/r6YVIZ3YHz87zLkC3OVDBnWpava+wFH5CcAILDvELT3lPqARMjMlhCncy4afuXL75T0pmb15jRpMqE69gAQugKcLpBoWX+gJeJjti4tYHPFnrtY3cPKJistwDrmWiBBKbx7J/MCGvJUjsrjNYpBBQtp6UJtmQ4+XLHQt5Fe3JYlbG0ettTVUWNbNEnqCcaCac6RqGwIANLP2vmruQGSKf4EiysXz5cC5wtC+i83l8SX5vE0fUKxHdcQkITdcdwCSAhcOv2YIINb1ZGQ9yp8y7pi4PUoLJd/EPU/xMYeRW9n+u4WHVg0F2zOpdV97dyz92J0ZZAXVlGvoL0dKr2ZUkwSgLnt0GXrz5OJ6bIQrDrLeAqdapVuaZ5ZQnQKvxwOC9amF7nhWta8217oOd/WZJpLhJTvapwJd5u+cffg3Chg6VEBIznMZQTklrrOyFwRdzQ8B+LxoGkMK8rOQj2JYyhN2ds0Nu1tEw0SvQAnU8h17P2GIo0qpKh7Yjn0NxzC5kn6BDp8RowkSws0LpTRcKouy4TgLLXNwC6tCXNasiHppGTUgGIrW3b4qzW+i8OinV6zxLCLphlJ+J579bE5JwRtv87fL36d8JMUX/y94q7AZ6tJXGheOnfJsEKw7I3MwAD7tv5ZTjyhYSBzKqzbPW+rRHpWwL1zXd+UrkNJzKgM+vMUZtcgP1vmPADy3pWHZz1aKgwquCz/wQ/TfWS7OTid4R6EyoXHp8clV1IZANcBfRO/2COG1oZIPJQ7RMdrjKIgrzRcwtLKoHtNV6QptGMUyvBLKDURfQz2dA3lyT6SYUghUDHvqTM5Af3BKsZajPlfY2sgBIGYxOLqhgEgFg/x7RSQm9yPD6h9rSg9At05yMADBaYOf/q7o3bgKjkzNAsNsOYfWCul6hlUuPSuCvPz0p6k5Kk3TsKMZ8n94IgHr4a6aqguVo2uKQFHoXbKufbxDjDww6nr4an2rUujr1owMppj0u8gknTdhGuHmDQ+L45IZCECvLW8orTqNbzffmw+z+mgesxJTfvjm6/EwR3AqCzviP75afVdSK+WsWRtsx3qt1e9BRAvVTmVjngGQVUr8tnQNoCXcXc5nnmxXcaHUXdGqqzcIBRo2BQICnyj69dMHB6s+caxd1K2JtaK1Z4si3C/LD5IcPC+XwKPRJeAL1u/4OzA/xdXnZa+CNNg1qmado76lhKPI3icrdEei3XEawUc321fUs4mz2yIh5yeyRAl5SDTbuk8mVjgPvmi+P5roB2mndxiKs4ohquDLDelckOL42KvsprqpDu87gEYdYJT4XHXBMIdW9QxYgv6O2WzWcVCZOdiiqtvcpBqSzwHukCyB2GFsq+1ukgLgZsCcpk0+5ZoMbyKRNfkpbGQGWYuomahS5pqOvaWPGmV99UgKLuCZmdIvSXx+ZaJmEnc53lyhQECFWLibjRBLM0RjEroOhM38MXt52cCOhWmMwCrz+iLkxBUwugbY+U+6hrEWKYhgCJPaj9w13VS+8SveKuhV2QjMhssd8KVLrfJtc7ZmQpMMowfEMM3mns64Bu0OBSu7agdJr+JhtI10Nxb9k2KwIQMkzdueA8caTzld5pHjjvb8GA4WwOMFfgZOjVbFgPYase0LURVj1y+odvGzDMC15vjkUc5SHMcpkD2Dv15lWWcVnLoZBq1HT/ibs4M9U5Fryf6QdFo2iMtG6vQs4qtVjKvspnA/ReVi4LFtq2xixtHtO6eHHX2v5JBb+9e1lrmyTAXsCs3L5qWZGmXSmky3mgG9Y989BzcLS/XGNmDSdxIWEW1dojwFRNUWL9iP3gLer5V835LLdtefBV6UrIfHWatnSWQH60PuT0T/S6OUVrO+GN37X8sM6MnwEoqkDgXYNjXVTlqpCh3HyzlHKqPxlLBdEBW1Ld/owHdN5Z8vFDKmdKrLPFYaAu0utaYPBZs2NemO73xYUONgLN1PSKkkeyv27/FAV4+cDrilLbIBkPbSLa3ZMvJhHbFFoGvA2xpx9rG1B0CxsLgJCfrbaOITGTA0A+uezZelQu8Jd/1BVFEec0+nsZgiYGYdpogPm1JjAnU2jvgIrWLlXQ1CZxiL6Uxgx4+nbHgFTMJ3OthgyETHXAZp0kZw8N0lL5LpDJl2sOtmRObtLxwDL97eESoPgveaS7YxwCrAJZ4BrVeadOMlj343XiLfdkJTBbLSt6saf2RgM51TPtL4mVhmPijUEZZvCyvrpcsnbyj1VEReMhhgFuGas0VCdoJjtgKkpWUkzaCyG6RbyfvFZ02E45oI+vI6PdNL3DaeXWdkNs+n/q+is2VTMZ89ktmnaH91u/9hjV6lrOYDrb/vgS/bfPGxpF15pZ4LBT8onFCRm25BWMrUNQbt9JKscBf1RWlZsArBzbYFG05qUmqDOLeUF6E2REjqC//aX1VV5X9ZxK/pF5tvjiXBUxKt2cYULy3ZyOeYgKqAPJiwr2jqplX7EUJvG8x4Zfip235L/HobEcKWNxWawiv05JwNefH4j1wmN3VG1eH+w9mtZgB8xOS1IgcMScOs68DwwesXrQy27r+KaLSU6NNLq5BsjAm2tO3yuXhpMGpsIHDguDSmnGNyHa0i7ZPSmXVL0PaIcjQvGqrDQaVVNRnA6OAHOqqOw1zXUDcxc42YeXemQTMPqgupEdzoCF1PKUmS41a11SMPiGQE8yUScEWIvISDOXarX2L8MDLFOsU0fLUygpyuU67U9pprZLNIf0HmCedVN5H9p4IunNleY4mAo4ASv9I5idrZIcrjRuHrGZD8+/T/Fozxt0jgKnwpcxKUBWvCZozyJhgDe2nxjx1Q3vAuspC3K8+5syT/JDaXysIYasPCV16zHd16D1x77khyg46BZijjGphRJ/26/HAUIVpue3xfkWYdpLocNNYiWVS3EcKj+UPTlCajw3gh1X+0CIG7XDKAmQO2lg0wsW62Z4DalN1+3GGaGbIH9iovvtlb9ejPuLQ1X29UERJ5WpFP9CFEkl4MVK+FTpWKUWrz9UEx+aEpiIHmJEGipoP7MEkLstNuyGvURigsYtJeuDoh6jwjhidZqvoZZEkZNyGqkxYz0UjbjoloD1/z3IBkDz4ts3EPS5hpDicQZQxR8EkVWS/Pm1WBx72vd9U5nN1SrsciVvSJZ4cnma+mLoGKnbn+Rhjc6BBzTaoO9WWTuNo8kFrxzTInEgljpGQ0BpEHbU6CYHjPCrC5c2ZbRYZqlFByEIC4NW2MwCWw5jlPcBRnhr+VJNxCEF8kCLnTOrXW+asAZjKjhR8Ldf7Q/Q9QdJA9KlAvdrjXID0WOK+LoS5M+ChwRnkH9wp0l4qkGRLnimwS3WMwUcEXhayEKwYG4miDpAhvpxzJs80Jqadl1k01lKn+Xl1DRqkt8FcGMQfsNA7VBI5u8pRPJOknCA1e2geB/Gyc1IrP/pHu1+H2H6hccvpprvO/fg7v8Ah05U1vfeBrgBfipHIGMGWIL62RjWQy3/pvu1hz9R9bd/op3Ndd5gSOgN1tShu9Q1YkrjNDncaGzUbq7QBLI4aTdw97RxB0hwuGF0x2rOCnrrps6oXBQrrPUgSvXn5h1pccDvIVEMaDkPCBpa3+Jq9vkKVr0oWD7DFJ1Z1De8KKxzhh8uQxGBdFpOMWqWfsmY4s7Na21U+I1RRNFLBAUIjSPBnYTvrQNqUoi62iFx8gUSHOD4NyTKjp6SApJxz8qHhyMaRYxaaieGw7h6ywRkvW35vjPofKmMFxWrd1gmWK+w8ZOocvoH6cgftb6yvfk5WWnXvYyG+Fmj+B7K2bkkXgMRcs78OGrffM+rcSks0P4uYbDR2fieGHfHa20mYFbO0aTj92TTSiwEdqSciPwrArpV8IM8ifftTxzXWFm1aaNNy+SFRZARXqqVth8dFsKvK45jFygl9PX41VRU0JNyozRQvyqMueTBg3NAgWyDW8b975H1lIAJgc2D1xb+9tW8qBoYk25clXNpfP5sRwdNXtUmMHwOqK/BB+2ugdngXkRsWofV/vdHvP3j1M/6gPxGxDpw7xS8gHlbs2PNnCubsrmxW4jiCxqRfUxmXolornr2+t0gdt5zMj0VfP67GDqfbnlyL/Vn8ZBpofD15qanMBqz3wRNdOuh/hpcLNIUZMD9jsYZxBPPzQSAZrQe1Z1dsS+whkqaODFWGqL4j393q/uWvGTC+ES73wBiyOTd1nJsqiMl4IcCilfu6s5aPNeT1KXrOvJ95ZozwOs3+FBpvrEOs/glgqZok2g58vRHDb5lwRyFji02Ior7XIFrKYGhuWAtDy4OLZypgDcaXbRQqhfkVPTnh+q0m0ZxgKT7tLLig7Gsg3OxcY5YSNi+UzkmmVKs7UKgMOqbkZmrtV5rHAXXdmjsutZt91egXwJwrL5RCUP112ycRlEHoeCFbe4D/KafmT/35P1gcHufvorlCR4+7yF4y+vKORvP5I5wuNVRFvYIQmE934gCalnBZrEppJuz7JImpmvtcFse3qpHaDVBkVOy0apFeluDGmKZBV6cdtvWTeQ3u4cSoSr/JzX6tmpZtoJaQ99+s/JlXURX+0JFFenJnJkc8IXSd00ATLXXOtfHv4r5NoeX8FJUTviEotG7BY/r85/iqOpkDK2LNoyv3VZBtlPdX+Yke0XB8ua80Ym07x9cB+mUyVZGXJivRT1PKs8xKbxVFiwlBCzM7uJocSEvEc042fmW01gws+EhVCSObsaBAOW0l2PPvKBkx6JlhBkf1C4v6wcgt54PZr5onVxMqx9yrWo7CKL5epMg7F4Ho2zjGhabCB+cuW3k1c4AX3Iy/KDB/t3H0okabOgDqeRS3yspztW4+QRZ/ISaORw/pLRcmvAERPeYuWz1eP3uE1/8qAjEknwkwx17PWwSAPBC5BAWrf8EJBkknZvRC9JeFcwSsSwrkAEYoEadVJg/BItezNao4OZfqzTWbuT/sao0UQsbDdm8SktVTJfX2S2LnhwLNqCwuOzQveD+pvDMdTTJDzBB6SpdeURWgFJnwkFY8vKTrLkOQnrFrdBmn/ig5naPr1Ks2ZHyGkVngaqgMoxyQilbN8+xq59caqnLpcrefbyS7hnF1FlkMgMssUMLxGv8c1KF3f636A7UgQESPNZ5lM+6dLXbYq0pBd30b+7ezRWV0mFvMxC4BRgLhjK/G8YDxzyQNkSGw5ewVIxF+O5BVHLByQle7camR+RNBjTMB6MzKgxL7/6fOdVvKu6dvEKQNEWZYbWTze0OaT9HQLJZrQFfyLNmIjuLdhGY3IFpY4l55ch5FLUIkxeVkjvQJMuOZs28PoP28Y2KY8WjVMYCTbZ4sbsrEPMvafXc0eWHB5UmkA4UDQHqOh+VZhVsEyUv1bM1mNaflm6g9YdXYQLrZfPwL6QzPY44KZ+eDk3MxL+6JbeKrvsMrQSLbauBs9QC99HL3DIbmUf1xF9Z7YbRfPrDLbDi46lcytkG35Cg1diqmsYdY3WOJBLwZRJs/EH0VnJzl9ufDFfhb6dEyuok2L3igBPtLP4pv4RO/5+FYFPpMB/k0QA11auTZQ9xeQUx5MldzoFMhZ35TS/K0DvsZw1TnuGKLKm202/KPCySNmdmaokm41ZOHe8EhATvyvNFfHibzpMcJUBmVpQT1kSZvalQbCCngYRygm0l7Z0K+vmmRLeDzIYXz+KTzDlp/1ckG2TDRDuyCZYoBE/KMokH88isnIV4Wka/s9hPROQgSGdoP0C80jSokgg8DO2Vgd/UTOtNJ6sm3PrhODAVkSsr+Ccnx3+IkCnUO4aBemf2oTd2MDbmohV1TJOCDkBiaRQvgIJhVJz5v5PgqTZk8xPAiIqC+Kjy1GM0hAfNDv8b/U9a3lCCliMMJ47CBC605IWy0SUpQbuBamU66qTLAdBw7zp/y/GsX0tQPAdECVsidJvm6z7dE/NjJLQNHN5KA/g/wG36qzfk+Uc++Jj+f0cdG62kcuxjshhx8gONg+zpNBBmK3g3woz8qf2rP4tl50yuMUdGlwqP4UNliQ+uvcOcJ+y/gDFwueRtofFGM+VO4yaS989wrUZ966IwzOSNFBVZ+f4UC7NMm6anZoCSxgRMBJTdfgr+ZiQcVSJqYCtwP9lGrPJ3isj+Ub9D8oM4rOp52CsJIHDOkriiPoV3I6SNOQzR5fpkpq4+vx38TyyGkxfM02oH8dhk9xbgnsGS1I88f0yWUGpUcxR1Qwsb5zFIT4Vc0SR+dq/REEAkXd4PKS2rAuTfnwMkqIJTCkDcBZsbYcW9b8n3OPAM3jEgqeQK529ZitIOYgVGnFxOOpfJoUiWrXnPT3F0vF7Qkqc3Dnyo7x5ojRsjMAx3xB4rsbpbd3oK6K2XoycHMoxhlf+1qd/+yV/4KzUHAHAfgchaJD2fICQZ98bUeTZwN8/b/8Ngy219h/DTy0RNnX/1CqGovJV8BPQl/8E2py54CjTIxQhy0sKKtIzL6a6k/oDRpFqsxnsQhwxfItsdHUyG2cLxpuvIdmdcycl68yrq2TJxDy6XG1AX4KZPVJiONSxVyS9aKC/glyk5UMBFk5OUCTGOLaKuKoSQdZHMFYmmNUGTEw5ZpztnvZqs+60toZ/yWA15+HY3lv1KY1rIOtoqXu7QVEjJ94BcZ27f4iFoaNDcEVz68kwnT0RE6Xc5vfri2JTsxJsp8RobqILWAPFkdBpQQ+Nf8p+Vg7FpJDxf3jxqVk6qVWcNi//nlE43BhhE4gm9penN1Syfe2o+bErGG6arwdja4vaDOfL0uUo5RDCIJsFIgUWVzH0oCB4cXY1urYtxiI1GIK4+NzJ620X5ngKfAzFWxClpqo/PcZWckoLPiNrcP69FXRAXWqC7CnabIAxRkydRAIV0j9pFhH9QsuPO+hVx3BBaj7qUxqH7xECyiWNEjaCLzFkvH29oKlX9/c8eGHGFR+kYMfrgq7xbwnY2T+jfD3oxsyJThWELl7Oh2B6UCb6Qxf4zjvc2VPrVNJ7Ub99adAcUbdxoojBaHGTlacB+KMweD2CXibnofCUIwqB6/U8V1GV4uOK6fN/fdCwMqvtK0TmTnIPZC+Zs8rTiagexVpaCF7pvK1YCO1iijDinlxcW7LAsw3VgWoqI3CSgkKRJRm8snfwsCfgUPFu4rUsZtKvCfFUdQlO8OtbgRTxJIrz0+Qx34PTwROPy76YOMKg/4qMIJPXgcvIuyfDIzZvQc9TUxUAPrgSHhYaJJR7g9dyiQlZJyjxV9JBvdO6UiTCbUbtZMS/U2OHGmt9H6lQpIhMGQRZESFBVi7oD9fOf0icpdgTAogxhkvcb/ym30ybbnYwTsYfWVFGmfXssV+FaaYgwzJlUu8nYNAgzJQ29QG8b5KAgnw1e3X5X4ag62enxSkRL5OPDk0c+BAJwsFyeCOk8MC3eZXYX5MgDF7scMYuC3Jqv/5Zr4d878aod8IzjygB/5cueOrd87P3bN1cDKSiY3HYZfFQLgq1jsZJxn2aPw6K/cTUW7EVNm/vvq33BpgZUwJaDViYkMjmTYchCyZhMMEPMwYGiDfEAmrFYCCKe6FEHBrJ88Q7PadfWMLEnHvejPtnSjzyBOgTMip1QcaeAa4jqU8q7Q2OK0vdVW/jZDtTS2SCSFxdJmpWd7Q0xQzS1ratPhYlJTtfYWRovWbV8lNzle7GLlRQn7u0/q4RRSwHGbEew+25doBQe4I53BYSFfvlcCuyyk7NeeRLdA0unSDm1LRifG6TZewiAimnpqSiWD0uPtNXkglsJn2zT8ocE5nWGNAcAmwTPwL255rYZ4GBlRR4ft8H8287u/RzhsULDtNkXt9rZYgfTKY0x/UA3F/F//QwYQGmcA8WyPDfUbegyLWudsQ7JuVcOJ9MiUJKw60yff2BZvH1BhEoHTdI++iwveX0y6Q5Y6Sef+3l8RyegltGMcBD2zgDIDBCH2AXr/zIzeCaqF7poqnXk9aN27L1/9FAidQ5Ah3IzM9VONkVmJA3JL4d2w5TKHTdY/OpQ+/kgJaRqVFR73WkCn4AyRs0enVcGAiThKRh0y5KXBnHRZm8W7gaj8JzfG/jNahPB5r3ggsR34fkB09gtLkDm8GrFeMBFlGDCSDLnvznMx91VNJGQfzzv25CzkFQ8l8FtxX6KomtfVYa9xlXVCHmTOZGwc1GEAn6i2s7djt/fwNb+8N6qRJ7I2u9em0x7WeZwyHfu/Zj3QEJMNiobvBkh3UvcougyMPTs+GHPgDsG6x2zyZQZtLy86llrBxnvxZKNK60S1sf9Sem6r7PTnbQMHu6gUyHuupQYgbuBe7brBRWfqXqyEeX+5wV8yLtz2XGVzkn6m8DTZV6infvVSZfjTpOJS1LaH7vUMPc4blP9cvPfCNFdclnj1E1ICd1hRkZXtThlgCZpMAsF1i2UpQwKB1NSBfxCA42+svC1nv+aMoLDxvovcJ1WmMXL2Ag6UN4PNw1V9VaY0u61+DP2kLWJ/4jkkDv2SStPO35bPqvruYC0VbO9B2bQv/YgYOZQXJRqiLIZgpDm6XKNp+Vhy7gQNNHvMbAuUqYISIYWYEvpyuyaQ0G2b2iHpeGBxGMDNnZjpJiWe6ZPL+Cs1PWWi5XqvLeh3V8RyDagKwGedtLR7FAK+ZLF87tudVZAbdTaoP9biTLJAfSR+90Dv2F9RUgBKQNEDGOJKxUz85bFzFfek2qUxGLpx7tZj5f6MwBM3XyVx1MyrI0bRJvgqnT2pK4pmXy9ZuThh31vueIJB4xD4Ja9GCh0itRIRZJ1wKFKKg2BnujsSAxsqW/tWiYibZ4yfP33LlqdiSzeQ/ECzXG7KVi62gERUR9gvMjDXHi2Be92mUSLw/svB88Qh2akELDlSC5rBML12UG9yzEIb656LaR+ufYJcdUHu1/LtULTFpuICIXBQeDsPPD+nD9t78RUuUmLyuV6kFCqALAebdD/Ue/BxTp/bdLA71TclSm9Pdd6O8VW/6F6G5rrnMFMQPYyCm1gFI4pEXenbtfEbk7xlGGezHMtgjkKRBzfPOVPk1YSyO6xm+Ke457gw1YivmHE88eNMG57nmTsxIDbi3IItHvYzIBYnYJqOz5SuW7asWaKYj4IK56vkvzyQ5iWqXnXqKJD90Bon6z1Mr+Krp0lFYZeA6AC9D+WypOEbaz8HaJ+8D0l3Jvhf0561qSdb1XmDipfa+BbM9nsf1TYxCzF9WyCtD/sz+QiCnxRKR2cD/I+YgEj06uahBUsM8ejNJoyxwmby8GfRDSjZENAXOEAPUmcFNHX27J+XHkp0hooFJdRY3hwF+YUIRtVI6vfvqt0hOK6KeNyl8fCIzmWLxYaYADkOiV/NLL5VD+55th3gfRqpNak65S6N+BMjvPbBNjpcVq8ia+4QhIQOgxUDPzyqFC3R6AqzjsE09UbW9JIfD+iN9vr/kAHTZzGx8ZjYy3y1DioI0TSIH6GhjvZ2KP/TxB6/LB0E+RXMNVtWBOjPiYLQAA6NMglSZeyjhzB3PATCHyTMDtcvcVla/SI944KQ4kT9Cv4ZMjga5cSnRhrxd25nL5fuaVVH2eM7cgeU6pFOfEQYOpT950CUS6lfNc6CVo8AL8zK3H+ZbgHFojOreweaX6bv9hu1MKas2dClj525uqm0iQaqK4aUQQCDY7JccEaLsBEFzgdEAeHHwqA3EP1oX3P2olfeHKhHF8581K6npEKqDHuJuZwdTOnJ/iw7UjbrogpljvqycRCrpaeywEeQwSgDfQY/cPfNVIeaXj3lHhveupR6rZs+h8wREjJV7gwLSjQ4G8fHB7IK6Bzjudg833yK/FAX7l3QRZ3ASNBIdk1C/ymnsBSorJTRBz65zY7IuE2WOmLVrYMwuCc4HN5W06jMJ9Ah5AaHh8U+H0vp1Qalr7nzDhr1Shvk9KEoK7h+Wr5KgsCBv/Mp9b7GnWH8HcwPjO1hPyP6ZugDVge3Ekyo7SuFA+llW7iwNfPP+6kqWud9+1DowznR2JjTfn+tVqpq/Hk6Lspj9j+kDRx8fR5DroXfEo+10rcJARBvf7HPAGDycruPXa/TBhk13Rks/VjZ8vDiUne+yKxZNphrRQELHlBRcSrYZQEfPUyc8x1UyEllYhJGYSGdvqC3H5EPrl1uR7DIalCrTh0RT8uTRd8RBFKn7dmG2JO7R3vBearIKHzunFb3MsgY7/lpYX9EybzIzGpvPHrgCOzdnHYFN4T8kr7mFiN6mpMW3QLrMbU7CFc2qWJt4gYkxg2Y5yY3aiz1BAOqyrs0reAnLXyPdoIH2KI6pKhl60MbN44VMMttU4ZmSpox706uv7P7GUBrWqRgyx/9GzzfgLZ/Zp5ydk/QUyySR7XnEXffjZfdVPf+VvFISkzRrYdsZZulk10JPjNq62wo9vIQVh1nKZpacrL3a+6e/bvPnYmXECQPmzOcHMz7ner0WNAuR6EGIic8OXqjMthwOQn1YsAIIdxM7zUPBLLIz42RvYh80WZvoDicaOJn5pLnr5Gm3oArDQ1bWR8/5qKLP6vjd8KQXah9Ez9A/UXMAwNl8GxNYHI7/xPmiWXEzbMfnoObW9Z3t3fTDbQUtNPhdS995qT76UzmqkrGYuQXEJgZmcMk0ASDtw8S5ibGqIDuJVRp4CF2Lqd89GCId9/SpVjN0uozOIYCq+cCVs2DZ1pT8n8pwvi+iVlAOoMUdVdANVVHMK6MmTysPocZmO9mcWwrIaxTTutPE5MEMoOdk6gezB7eFC50uki1s67YmWtYE2FqXk+7MMTZk5LsXfOnKqx7nLsZbqoypBKzFYdejN078BmpeLP3A5fJcKyg6mLXOsbjy4wai/+HsGPuyOZvDoEEDZlaxgEVKE0L4GpXuK+jD2gm3IJHfuAnZMuNhS6gCrPDW8pJli2DtsGZ1/8eW6zb9taFBYmvIqYNd3e1SSgpcq9fmE/uS2jACzCjhhRU3AhD1pKp3BpiU0aeuKyFWF7L8kzvlXzKVT1wA0ssFlM6RrglkuihMP4Qa+wJAof2dFSlTBEkd/jD2LNCfTmNvGEv3F+5qSdLwuclZXj9LWLRuFyNi/6RUkTAOYXlT0pfays6bAeIljhaezxMToKb4Txud+cyLBHTZJPUz+zsLSsye1wJXHcDnqg7NEbpqxb5ri4apiKw9dB2wbByo5+o128zV2blWcay8OVPE5Vn5X2nLyGTSS5lQ612a3p8qDpSr+ZUdl5WWVa+IP0z6J+syO1qV5XB7IiEWcqylzXUwCRcCt3XUeeTEAorTetKRR5I5rjGjQa565Nvll6S3HhAhnhYdYH5FR6D5QpQdlBZcgHHbblwh/7Lel+KRmiOpakxDAyZrioTXpHzDEsNonO9szom6Bs7hfrxODTKM+5ze9m6rM6+2/Gjak+OTCsUlubibikjUxR5nJwNM5CVHxbSqy4AFJ3s6pguZVSpfQ0OgdFFqSnMdWLx6HNCHJVYFXQ7C0Uav/DymctYMUxyzXCSW9hhe61ToUj8cC/DZ6xVDNR6XJ9cajxPzWSaRZLMjuNHSAhGn6gNVZED00yZjnv4LsxdTGpP2cTzv13x5T6f+kIHorkwvygQEx8NaDaQO9N+P3Vb3nbMyByHMEJ1C2dmLW0o6B3LKKC5MeLgGMVgGGf1E75NrUn3KJZUcex1fDcooD3mhUUT674Iu+AVFg6FzeR5YZtr/iPH2zL+ROXeCDaoDxqrHe7s8Ss3+x7lleb8/nxa1BWzIH42jF4VpJGJW/7OTD8yHaNMpvrw4bjyo3KmUK6F6P42bvUVoRFpkj6KcsSovtGhqHyd2eD03B88f0V7GXTp8yrZOoVNcWHtQXdljPDFXyO95EmFZFUr74kzLBO2il247QJjN+oM7sLU36eYKsyHZ1wwZXNiUe4Y6/O4G5DI5TCOOkOBuBq9i0dnweI7svATz6Ot4X7T9HWim8Fh3Phhld8LvaJuCGbx4gdcg8SQ0ZeQWHysgMl2QmN2bumJg+VIjgoiAXXciRIvSVvCvQvdkEnd41506f2Tu+61SbIpinCtzG+rvyzVoEb2x1gRjHoIRy/KSwSTssntgDpUKSgpORDpBHvYRbJDwvWgrJnNeTUzsNmRQjbyHA/IIyanltQdRsduhEbNRPgfrF7YGVk7LDe9KR0vx9ZJXRnGNqyyiaJ/IA2xay3qORHFp/tzRZP4+OodL32XJNL6JvQptUtLihEJg6uIAMqSZAjUoXABLEK2te9OmDKLaGLEFY6eey0XQQssc1y4ui/1n1A8wC8t9b7fHcMnViINmNiBi5J+cwWIC2sacfXGuzYRhFuaxFtLTEct9C3gRBtpCLUqMwwAQbCdp5QDMBuRPVmMqgRGuuBsqfxQD4G+R4MjlnoWvWDlwep/ONOD544rmRiiFZjYjVobZgWQej0KOt7tx71bM8z1eeEPBkH2pXM18O4dnxeaRLoeCA736mc+5nmJnyahhLbxd9AFMh4SrsRdP1/ANvgQcvt8OZzrvJduweqG8w2zGJBNCnAK5T03jreM32zFFpZRe79fwD292dMZDmd2gydH3oTW/PyQhGfWkm3ZhraKauiYYG7QP6aNojRWASnNqM+OOOPNUUcJXpXoOzpRU/ZQp7Q0kwPwtoTQwelHSCf74RfJZxR8P8zqZs+OdpWJ0KJfeew3Q0CidcgGzC+GvQrReQ1ZYL1qd65bnO4HQLVhOwSY2cRt3VBuycibvdwX0a7anT7j3tOw/xTfrSBfDVQvUP2Qcs3h8NdtO35ZN50WwRlzLBMW3rjOAiXs/lpCOvwn7+idsYaBrVb+KIuMuPfPl6pZSwUDQajZOZlTWDbRyRDkJtNjJnq3B9vFKQGKTClJu9qbvesnWhsMSZtzvMxeB4WhJ8H8q6321/gd0Ic/LiXacEuHjT10ZDkDWoQp8Ege9P6emf79hTj9IVFdMIKyCNrDy2RQkakppVVxwnY9TcXDWMSsk+/d61qGsHnPlnCuk1fLV24R4m0ZrhWmmNaVhWRTIWnwcK4Mx0MDSg6gHsqHBkKFtWyYmQBOafHvKZ/Nj7/1g/EemP5Ck1mZk0AJyI7FnSxd8dzG5dZrdSJHjbe6BRtfdqBCb/lfa104ywPMQSBEPtbWL2ttYhTH7G6pKLZRLWPGd2A80EdO7kY69vaVHgbIJbfQeXLw/r8NZudHP/14fjLuBrgay69yWqvOjDdFnzcOKAklIkLclDoVprt11aYqvYRZKzfKPHoAjwZFMktKZIWtjrD3jGM8/Hjyq2+4SswsEPAXSDRhdd2VFoD7uVPulW6Q8gpx046gPAwjai6opRQvQqmP7wCrQcpcqHbWDYamkWC8oprO1aTzHqXmlQKO2wnc2DvOPOUnJKS8imx4vpO3vmlby6xCbAy0hj6dYSdd1VakDXFOsv8zwNVT4ZeqtP1IxzWaB6NG6WjHZgapv13PHagjTT1v2BccnsO+YZPXtCfAI7d3UfBPNj9anxMJMkA18qJeMne3WfOF+W50oYKS0VfZK8761ZQRQed2aA1r70H7qXydFYzbhWQTYW2RtXX/ZE01Y0aic9J3ZxmlyOTGqTfNf9gErzMykhS71dyLtOOIZltSW74wPopPQ/pjZ/mPDD+Y+ORGzaEb8u2ZyiKL/zLxkYfQ2jLILFs1cRuezqahn+HicT4Mt+kkwuAb+Mnh4QyD2NDw/1Qg/2A0V+49GwMyDjKXTjY2OKM0dJyFHwmT/+qQBmbAMxqWoMWT7ZxIvqzQ1VU14CXK794uCPIoeoAv3f5L6tYA5cPfJRGdVGb5ipPLnENdrvc+DXnUDigsS67rnwEVrbGiCVl/72VTtm73K/defk40972A4hJ30t6YodLsygorV2wtgDjSvnnCWXUc8N3f7m7NHsX4t93yJXc3m/5MFwsSSJAsaEEZsejR4jFIGaldcU6I50W6nfQEmMvFTmctecLaNl/fIloDo9gsTRw3odDxiysL46yyNw46QiOX4dAPi6EuHAkZFEo+GGcWNXFsHtI7KZvwz7OcCkGV4QRATNqmrsMSBAUiBJwwzdHftkXv4Isq1YBvsHDuXJKedTvpmSDInWF79tj6uGg0qaRCx3k1vPOhEukPTid83mgKyLCnzhKojfW7ns8v5XTYQrCgbddzicTv/hCCSaHZ395+Xs+vSmwdDUFFCkHl79az5+TZgAtd8rgD+HGHJXyMDQgybDjXFxg/px+VKSp6esexnNb62r+5FQIAxfRAFxBBcf9njyyWVcuIU0QZmxzOmcvjJZLXvOXbJ/oonRf9Ls1jgheXbkgCecxD60dCOLCIhRmsSYlZVQ9xYUvSAlZDKf1B4J0wh42popsOX+fUzfRS44fNZi+RJlDFhtcqEScg/Swtwa4gg1Wo1Ckngh4OmXNk8HfkAy1ApvAUSkACvK+5WjkfttNpXl/xPbu0FjVnNqXRX/zukkm5oGS8cKNSN0qS3t5DWBBfl9DmUZWsmZK642+HiI1v9UB2JeVHC+Pt5M0Rk4/o0APjIzV5MRSQH2Ez90h49E4KeTRsBuVNFQWycSk6GQ25t2XPpDM21IV7Rco6ctRTQlZBoxVHFcCLk9Y1pTDgDKdhPaEQuUMwIRP8uudfjjdx+Jv6NzcKJC9Ep3tBYY7F2dkCn/yhrR6aW2c4fO/7TwlEKrJBTVkGdUDTEKY5Rytz+jxyUHOeqCcUA7+X/Nr3MTFekN4rZSjwpEOxJowKFmcTsnJdf+ffwHaGcQiMWcfbwzKFEuxAElWEnHedH2EU9ZO2EIjKjY6R6I3ma8IBmkPRhJAbK8A47CIczhPNO4PrpSqxMNI4LfjRFRcDDKi3fIJSswZQx5nMjSLlHTjxQCmZooaOGiUT+CuQzC6T2BCK68uUQg1UlbHGQNXMLOmjRrCqUIp1cAvmHuuKo6UXhjN+UIQMTD++xZ3RHfRQ2kXV+WPjVrYDEd4CaaYfutmdoGZF1cAW6FUsFO2zN0v3BaVfe4Ag0mPtieoaU22Sq5rm1fNZf3iS7U0YIy8ER/5Li2cklUuZ5zqJuWEn1NKdOj8QghjmIeHHEuTQfvzLkvwem8rnDk8qmOEY+lV19si/BU/V9CsPIsmK/XFy8h+vhtscTpRKTxw4EXsOnxX5uUQbIydx+62LVbjePo4GVw1teXFzvv1XpBaKa7FiLLQnR6CWVQMcQOsto9HrtxHhIeG06pHO+l3TOdOoHXrMOKNXlcFQ35CdcPU9bOnnxvALRDsWarmzeCnOGBzjCnxiev3BKS1TC8LqNlSwPm3qUY8AiCzDjciQY22ewm9GLE0qCHTUmG+5XNK07ifvtWSUyUxDKwrvJc41kNYcUuiC0rCL5KmBve0EDP33D4JNdYy/AkO9HXaOBc1JUU4F5RSvMStj9aKE1rg/dU01bo2GPkv0EqJC+JoOY6bnI4FJhAKl+wMwdhUDcEWV1SctHJLWJzv7mv+XutGfWd9vZ6DxIaw9eN3Wyp0GMNRn/qD1nk++FD7NXUsW6K5ZJeJZgIfa94X0Uy/CdA4fcb8zYtL/KDK6WFgAKhs9c5cDirq7bjT7mlW9E61BL8+eIIZinl5YTZniJ+bMWyZWhhwkIuhCMvQFbO1eQ55teNSLxRNlTcVv1Zhe+9VL2KUbssCtXEWf8YWZcTtzKrkh9OM5w8eAEfMBicC9KFAlH+elu5bcR2yzqROO4KFwnjyDWxeMXK8huwqDvQaAPHjXL9E3ZmhLfHYZFfatoLxaXYGHp5KHYFQpWYtYn5f63a/QZlYRsGjW5xtt+IrOhfs6LaYnPf8Y9NFJKe4bhgGkU69uwOrwM+g/pyX/waEpxZQSuMNYsXaHxbQdnlc5Zju2/zZ//Td6EnzkpRrxAi4T2KJOH8XTAarRMBTaEJb5mnp/9v/b6SzAPHiPiHQ0tjfbVy6zKDpTPkf5HVWLU9tF8I+rYOLeySgNJMcHaIPGX6+WzFa20pCSaiieGZwRs6ryYfuYoAnPAeeD+KpbFKH36zGe3bU4L0AKmvCEFcJtg0em7rwazfk352/3yBZZxc3GTpXBFCdSlu7HM4t6+TJPmgv5d0cw2KqbHYByZzSrJWbhNYD3eCB+vddEYTNDiaCJDkYPWMgCAIPzyrHufSVgF2PCGkVydaQ/l2PWY3y3EhmI9il3Wgci1licfRtJm+9cwSi51pdsaNQQqTs54EwHBVPqHCWXHwBBi35FHa5PROfrFlwDZrYrcPwIPkyJ71XWl2TH65F6qnAKcKGRWEzfM3SRkqbuQuDPmXudkwoq1FdZsZEYKjiY9MHvQIso6xbcTWLZEkXHDIZ1rC9EwN6q9+eoMWYaPmbZltdE/ygNT0wlHF70G1s/ER0NIkhw/BJ9Zv5DUgGfY/IXc4EcMNFsTFWrieOQT+ZxMXWCWzhqdtEiDQ9fuH7DF6i76ZOg2X8UKbwj+rt6Ribgl+LzIvYChg7yK3lcPg7fHgAMPtIKv7bAFawvXmJJLJLbpBcGT5s7AAXJHEBo7fgFH+icNHLxMBcdG09yNSOEpXnloZS0QKH8oKIEDA5BLKSHGhSlZihXKD3ByTqHJ4DmCfwGO06k3u3EZXj3OZO/UUqubYDYd8FLzWAgDKweTSdKbJI+uUGg8hDIQ/mYej3ri5jN5KKB9IFz/ovUjpaT53q04Bsn1LHOkuheN60Ezpc4+d4S4fr/ADTDa/ecQGqAKMwv9t+Mc8pRo4cIdzprYAkX+H0xKrW1MRwe+kSvhOskEoJ73K6Bf8mXMtJRH7eLsc2CnEKYvzaE4mQ27kE/wB/Om6lpMb4APcGSJ3zsiGS1qd9Dm76XGTk8y8uoqT7L3523EpFNMb6yvQX1In354qMXUmeAlMngoq9uEgy405yMa4Vb8uh7F3Z5LDe70EHcAmz+Us+01+WG7QN8fb1EkRsmEEBrbHTOMtVPZGJZpA8hIJvBQ0eA60Zy8zVHwZ9R8Q+LtmnaE8ajcSNPQsumWKtfXucW0WOzc+fDQmV/ItcYvDZ9pdQOHTwhOzmooj7PZH9DxLUAUzbdHW3I3TI5BQpCLmoybTBFNrnGqojkreNS0TK4I9guuMU4d+qMcot5295BZVcLnk5S3K2Bzbzc7ah8N1ejw2VX/3WTl0BaTjB7GBuuHZFsspRDJLxE3TTAV//F0bNZdgF1TdGxXb+VKI3C10pIhfWki8Ie4cvBmX7DX7Pm0iDRSVNg0bF8xQVxHc5ScHt4sOYbIeDy4JuxlK2p3TJzseBnPFLuJMBOvcWWvbJ984EA94L6IkM/2tiUGGuQeBrl/hUSV6vbT/qktWHF4QLwX6wdKTPjZylboXebQQQEQF2TgHUvJ92gLJqCHsrwZMPgxl0ko26FIa8XLNpXeHKyZi+W9g0z+iwjFYSvJ4e4ocL3Wh8Gd3ArAJPOYWcXCGQAF17ALg9O5n8/xAMpxlGr8g3QdjNvy96X3g8eOEhXWYVnxJ4n8rzjCoK4QaNxnkt/XgO+VGtxeh/meTgjV2LsrQ3LiXq9ML/wf9okqejcJJUN90CmkdSoEqb7bD0o7IRRIIECpNGOof+f+vEYycdIADhI8PPl3nhQKqo56TO9j67PBPdPp9xxXJMDkUP2/Xks8Y38KsJSD2maonHN2Xh/8gOLYW/4IYnRueZOTmAmLeGIbT7JOY9ix7TuVS3Gl5/JdRuv4ES89DNwmLkF7j2ccHXxoyi7tumDLfFkpDNDGeTSRQdarcLIQ+1dIf1C9hjdvn6pWS//ARFLZMH9W5Fzxfkf1oGo//9UX5ZicyzKwRT6Bc0c5jWiWMSBty2Ockz3O64BYM0WhGXBMUX41UvZWqGtO30cOEBY+cPq+vbWsd7A36lwTHXdcqkVusbsdSLDCqj3lJrVHKBLA9wAfVQt0V+tZ1QhyYWBWV100YNbZT0qCqsvImOceJOFXGG+nvjJsLNiZWs691wvl1UZUX+E++mxJOLCOtQLZYZ2hVyInb2UnbRfuZoi6pQa9N50fkoo3ExxkXb2op9Ns4I4ljPO7xplbFEPko6IIdTNb+3M/UM3sAeDXN7uvRRsEKGfV21SUXuDE6tj1paJlueTnSmPqdyVz95b2kVjfMgInCoAprIoMAp+qXvRnC+KTDD6HYiKYKrIJBVZR11NxNXrQG+4RZMLY55Ko8Xw5wmmsZYqNLMCKmkkrRiYGW/MzCUxZpkXg+rssUx0HKVd+Ix7/VOXX5INT3Yhv14rkhmUahRmvhKjs+tGiuTEpbjf96HF67AGo8SWTMvlAQd70aZG6mSylCMFBnnAyT2cQYIVt3sFMJQSkOsJV20B/t3lIJENa2lY6oSJM5Hoe5fblX+CmqfCaDbA00yEDuysqnNoI60xkVEv43UtFJYATIGtQV2348HWklec/S4wV2L8hpUygfAfKdJzmWLjnifazXlgv52gprqZmXNCH+T4Cepfg0QhKqZNyt8fzoTGxQyuesnkQewAhpZJETck9A8uGSjYoXUeja9VdTo0HGq09tIrL9BM7TzP0syH7KU/GqBBMSOvXmUzdY0WGwUaPa9UkORYS6x80dVwPreF3uFRiJL/xdcZAdcBl29P4Os+sZlLhdJl/F1N2J77wOz9pgkWLXLf0fw4RAbcfgFpUKUcOApCTTcHFq5zQ45mBNLkmhqSmcE+8yL9t/srSZ1FscNGLbbCbKqYtQTiuV6g8gPuuhXqeSorA20FeVG4yqX3UnbmHf4BJOwyUQOs1gNtxoV2+cHJCt7Pvcths6PHuMZ0Hiqs+wgkM5H5qV7WpqYQ7MMaAwBpfkMOzgGBMY1Bn2g9gOMIQGG1V2J++GlZFPu8osiodDSesS2S5Iv7reDsGUnhPVnf6dhBfn4ZVycu9KHiq4Bt4j9U3o0zEg993GkPzPgm2JMExSvSTuta99gqc1d5KehHwycjY5+qRcHkRGO1y6Fxt2NWrSfe6tW9wJs/TOhyrZ/jbgpwdTkc1Uu8zvfIWW8LjuQEasbWHCxrzUHiCc8Or7QMSWbrVQ3oCniSasiZyrRW8MgINU3JqElVnvMlW5gBQQFFywrX09VU0lyPX1LNasNoiT+YkpR91gTQCSbhr8rNxKMf2pqxEhmfY4O61fN+JMrDxuez27oTSqoA7fjXPfQZKAYGqSXYURqiIH6IpwDoXiBsiUF5B/KmXkcUehCjMVw6EfkGpHlUd1t92CxVqkF1UK1yhiclRR1sdbGPM/6KmmA0eG39BOkQYxB22kqO42K49EZoD1Quilx5XMlJF9qeUwk5+pGWAit+Pk8Br/knibOEZC58QJRcuXe/1NdIFcQ/CZzycvDu09Dq0OGfogTc+XyZqm/Ud87xZxSAOCqQ66ue7zioCbN6jnta/cz537Hpe2E05n/9gBQIBs3g1//Y3+w1eoKot30p+OZv4sA5mSBbehxSLFpjxQ2OGg9s5hLvi7cWSr06fXHlj0iXE3HMXlLLpL23uqIJKYNXZDbXdo6t8Sms9ARyYuyCFBhl8p4KEkpV9+QxNVu4rVOHTjgBAQL5KllcbHCzMM3WkdZey7M7j5tuiso7UdEzLUfn4nRK6D1Dp+5hTgdEg8DpjtDqnmu6iu8xvH5l+PONoOYowebEeEGPFEw71oGFtZuOxzdy//wuq3gt6AEaDFbIxwT8fy0Y5be8SL2cDtjadDEfu1GRZWu1pACGxCfeZ9l779zMkqB11p10ek8GU2yVpbohHBmDXgdRByrjJTewegut0gRCR/TfPkZwT//dZoq0PU1P0MD4h/wRrKFv09mTFEtC/mhy0BZGOVnQRLKUsKTxnCVstIwdnVxaPpj8XK7ZjE2BX0x33/6490zFuppCapFcy/ZplXMPTejEwtf5uk3/E28lmdJzGWH5wONjmVJuQLxm5lTKHV0HZSFc6GggwWmb9abp9tGDW3aPDb06wWfC/6PXAUeFK2/fB6dFreymOnbqhOhN4IFvCn/NSo4ExQaru6ElHZbhXhFwyG6St8owW6GPGNjkgKzT3Vf28S+0SqaYCIfX4w/1i9ARoSkB0P1HPkTbi5aNbKP/S/ayUrCNAIKnnyJ6WYYC6n1S9DOhaq6+TvEVeTB1v24/aRgLUV/oy6IrRO8LzNlTQ7tA0Qui3krasxi2NXi3WhRYHMLx73R7pntM5sCIV+4XoLw0hkp/ngltBGafjn+Qo2Mw1tyXlZfGq56+m8hEihOMVzeAdztTKFDEVxtph80e1d6Ljtb1KKKU1yzHoQsd96kHtLs2EpBeh7yV1NcyNjiV9bntHl/HXXFDtX6j9SYnzIPXGQ/HA9pOOfYhGfEjhZD8tbGBBMgpkgXdDAzN2z9naA6CVssQfrzf/1dhKBLs24NjUqMk0KKTxwZJmh5KDYrOqtX/+jigBVrfJsWFCHlvbOAUDaeDPTFtADr/SrBGCW4KWxmjozNKAZEP1pUpapK7qi4bz/K3wvCcIJ0tzkIyxHqI7Qk8VNjJJVaxnIvko3DOYErJSXSchJA5o5wUr80jVw9lQnxvbymfPAD01vsr9euJ88skzciN7XBno/EJkdxqsA6JBgLslSjywaZxzpiOBmEDzWb1fmbRGaXhk8hVnjGByQKlTd+s8LqYFtxzsrukPe2cLpjF262Pk9wAPjxYvLVF7Dl9ht4pfGsz3o/H6d1Qj2naR+FFPlx1t0c9JO30qCmribwZDvtjQJVFCny8g7t4WBsqoAqplyT0xV//386/S165U6fnKDgR0DYdMYnPejqcu3eXYzGJI3/WJ3FrIJNoIltIIhESew3JfNbaEqPcqDsUYszwX3Gd4dBd3kwcBq+WS+AzsueFjdN8daT8ovoqpfCqpRyMXt6YCI1o76DO+deWjvmHZcY9ST1rJqkfwooq6d4fbakAAUe5GKEZ7IuXEYulvcAFqvRHgrKO4X3uzpbKFVeF1+/qlhDOsjb5wsEJwkv7rLTVsufeDz8dVmX0vbk60sU0um8L4fwDMkq0a6akm0l4U/TwA4Weyj5GQUtbHeeteHJQN1NCpkJGQu1uxSQbtjgpI9QCrMIgkgeprQgYTOpkcjTn3bQhowfMvLx0G7ueNByP+Xaf6K9EZ9jp+diGett+DfmVh1cqQxdbN18UWDeA4aD4XV+v3z6SX2HP3Lh2JqoITrfIhk8zTNsqfgO1f4sp7y36VPXW+DsRbD6ULYP8GNLKS5K9tvFDKZgY1f8HymtyspO8d+KfORD5Nu31KIJbGNOzNr35K5w9E9OMvrUJKAE/XqQwc//0/Z85Q70Gppq5WyXLU3cwF7MjWSrfLrxtXkMjpoFJJ0D+8NUtsUiGV6FIIhG4CMuBiX0zl5MV6qTQYbxgXl0KPj3Ft/y4tGJr4Nu0nF7fAMpn7D0ajxKJHN98KqFqsAL2Tnnz7yJ2tAatJqMQKuqbB21r21/O7QiXs1Ta1Y0dtzRX6wHanB6N7IQlwILZDoPs6L3a82jmCJ+67glx/vO3fUETRbBd82ipKwOD19XlksY4Q47ylrwn8WfssQvgZRtES6D8S9LiaRCcud8HeBKzvFn1IH8rzfIIpw8yHrTFBQZLI5WSFP8AVc8JS/dARCMW1L5x+2YKtmopyCOnLmA7vgAFHTDthzFwgHAAIJbdlIHLCNDdqGMqlKK4WiLdtSvzzPlVOMMjTrIsgiaFqeXSwsaaOi76u9isk48IYi9JDwNE94oZ+YV1Oe6QY2JUf6Q+qjD/p496TFvF4R+lRhz21DGOWgaSARUKAnOK8uSIX17/MxvIdBvFf34jGS0p6aIa823kv8viCwhQv4mK/YgkVsSe9bUenFJA5E4f3vXuclsJsOEJp0BZHHYXpEwnvkUSTYA4H/XWNqRMweUer31UBtMdSszgWRlrOrIhzLOKBRa8lhL2sIOCfq/l3foaas1dsjiANoO3vqAjCNIFquRP2WsRhSN9MapgATtU3/SKjntWvjXHfy2dEbJeX+aZPZv11eXa2OjRJ055dgxclBZp5BA+9bo1az/rOBTAUqFWsPrd7E3h1Hh0GMaYlZzkj9iUeuD6m1woTDD/Z2QZsLTBzgW1ASElyNN3drycVHKzVbACGwfKxW6VQNT/FqkenVfLm+4UUBr8/v+CUXZF5Fm1vcOgS5fdqFttfgGvvu3dpe0vQVTRfljC4nk3fLlmE8Vf67EP3DtBuaY8Ey+bguuMFV5fH0CQ5Hgz9qNiVto3WPDSRiosBbQHD7/5k/Ma03ikw8HPsXSdxNGjp+wzT44CNV2tfcaFj3msG3EYpgro3X5PD5DeHxzQm/Y2iCvrlg+VSs3NDuyZm0BI8GRwlkqgWj4kpREa0U1bbbnS8qCiAAyuty2mYjuoEmXb8RI1XV5+E8U1T02J8mwU+2YzIASZhbcj3T97mVLiG3UeVhfAftlC+43Fi9q1e2gAMySINOwj3r2XIOOOeAVcBy+1/cf/WXje7nIT0GoQ20omXJGlIMwAVQ/8jSSoMzXVvKVp4BS9y4/2T+GM/F1c+lWlZs20CWXrUU0LZH72yL1bdLfeajFCtOVDHE7v3hNo49oOp+6PDYMpl+6CGeZRkBzV6xcixup3Pr9uKQQIkowLRjBVxMoe2ts1zECdOyeM1J6PRGqc++N2t0XNBdFA2bCOXpDMEVRi2uccxFNrgl1mCS5PkcN1wL+3Zqm9L2bwcc7EggrFe2+45uKViAzphNMcbwAkRK+rP8h2IYrTJoe5n3jE1/lZKRvUXLYhhnpVhDQe5qMOceln/IIY7uEXOf4c6czKoIWD1/gbV5PHiPZDxMxBG5qzTTmOmrq1UEd8ShddHacfTOyeEn+qWmT+KgZYRKbdgUTzk5nj73Bh1cQ9W2VvHbVc+xo5G8hl8+8YKtXAlg8DsnEVLMB0oKFB5Gw+Qge+Rpcu6QG3ASTzuDGwQw/mO8wgRhDqZ62Sx5BBBL5Tw8UxdPiQmttPAr3ytnx+sH/9G/MPtucDu5TnYoSk05OYmco7bOIJ6/ciuDADrVLRuU3CVesLxR9zTCvw2IjrWcBMNk3GEWbghurMuBngJgARA9kjRd7UyK4WNtvvdKzntFAmYPHeiGUthTsJJovhd7o2RJNXBghzer4BtzsUBLoLiU8yIAdVW71r4zoPVZZPSIen9dP+MC8ZSYHDa02MGx+3x2V9abB7+rLXyfmtJv5suVpwcdGuDTdFoJ8tLyUO2SYnMxcAfTNOsFxaMuyJ1X95Qv1GbrpL3FQykxncVwOq3N8HLHok9SDcrTJDWtPr4d3Gl/cnC7W7ZMUo0j9aoZDqvEOXV43rqYmCpJLZYnNgQXYWzaVQFr4MkZbsqN+o81wnysn+6XC/bBLIdkdUqs/Nwh2qPnkr5GPeeBfpR3xo2Yf3goldBznxhvnp3ERaJ3lZvp7M0qHlnXVTSOQFX0S9EWYh8KKKIjp3ESIHW3YRpP88hdrJmNCq+3GTubrPtVf+GAo2SYXBznhKBnBQgmMlh/Ku5sWL8IvpxrOGMtd3C4pl18WsDFqq6tMfFpdLf5AqmLrFO9scMlRoG6TGrHQheDqoJvLAi4bnhGTA2QzmNPlzkkP1omQJNRrDhSv8Am1TS5NTlTcc2Hfiqb0EAlVMdUNV1nIu4Mp2wSnF0QKPpFTpUyY1BvhdZel04pto2MNCPUhhGfNCCT1zlKdCgczYD+mXTDnIbZnWJUGqq8HTomGHWK+Gbprr9tAcksFS2Bmdl9B91oHaM2HMCOvAVmO3vj6RDTuw7TedpU9Z+pkLfNnmxcSO5qQu5++EMbbvFR8ryU+bDxVqJ37UhDjt5nmg+Pf9PXb2pNPC4c6iDs7YegYt7wVatrofg/tQgRpBef3v2NcMTv07TeHDh/K7cb7L4iLuOx5yhOZV4FPpqUBAusbxMaoDplVzH1bGZjOftKv4oeGcR8QPBsvIabEW0MNVZT60BfNXvAW6NbruKvakAH1S9NxynWkOeZnBARJRkfBpTtJRrUfhi6bgZpH+10bSln9SOzL3CYj6HQ5NGdVrHknlV00ox1D03gy81qGuYFXZGXtCWqSGn6TTcxOjmKUd/aHPDbLGLQW55hQDnQ5HJKzo+A8zFh4hTCbTgmyVcY0PvarzlXZlgp8FPQY3MMU9CSgE2P9fse0QE95aJizJDSuINscyWvvVhzNGcsP0TxRm+C3rZUSu3DYY6SjQOlvpde6BEDy856mQQNb4onJS5DwGZPYLOVAxdLUaUjrlCnmoJpsuzLtcpRfFSD2mA9nIwtx26/JI5WBdhl81vM0EVdohGdEd9+z3/TiM2GPb3yhCuR1nGdZl122Rudi3OJuUWyKivshn3DgQ6HSH/T1s2EtiDcX8cHr7EqHU5sO80VKdXNvgCvEv28M9A/ZTTLIVuqASlB371e3Odn6H/lxNvy0EWe0m/S51TkbXbpEDIcRE3kbNrqe1rZ8PoGrsCdDpjH5Is1rRNh5BPNKq2Z7oIzNFNLGw+VzPOcE5ZYIrCQUajFVwyir6V0RMPkGF+Rgwbt/MkEBD8z3qvB1OXkeE7K8vO/nh9isZkRCaRHDPdBIvFBV2vqd4XUhcu5vVHy0Gr4rb8BJ3Mx3QRuG2xYBThE8lAy7Sg6K+ig6Dl25DC1gkSCUKDoXABSNbGgI2kGlaM/jwX8vXde20zPCjx0FJAxHE2WXyaJtxKLaeZui0KkZTsuNH5/kOHvk0z0ru/Dm5Kuf296RuziHg0KXsI0VnnoR3izuONVi4xfvQTfa41Hx9X0llFaKF1yvKBJ0e8EZxDGU8Sl1Um8/4NKFS5WfV2ePeMNeD0AjlH/JSW0RPvXq9YVwMUCq4dtrMy2aoX/VtEkeVkXYh4hz6SwJ6F5DVUGO+o5z90XXlrjaLiWF+R3KDxN5mCh6c/Wt1xKHDyIga3maclstmmkACVZrfYQ2eN0hjCa9Kh7blVzrwMFh+FAw/oU53lAu3N+7AZnm1JwfqYhG2ymmUXMdOq3N9+eWCBsg7sL4bYEKo8jkxe10i+6doz6b7bS+cpProERpv6q7xNCjViP5diRRSZ3zUPLySvk+oWSvX5IVbdahSd96jj5mh6yh03MpEq0OVKmTUiSPUqhP1nGV1zeym9Uub6C8Sw5kb7lCL27VjG4dTg1XgPUm2iuto1NVSh3rDxbKHGWTV/L+kmVl3Vx0KiWuSkLDITzXnN2//OU4ZMqoLwPQR3Gs+LILNR1dtuef4biJxdm5twlL3HpHbb7axIWpKxxYqOW51QPy3rt3rioScdQ7WZBq73UoaS53yr5ssr1ylnY7zfBBE0sHqKuIF/28TSOxNSpDHyjGpKF0d7gZV9ZMKbbn54EHVM68flBDLX0fVasfNCzX8rHqX9F3aSeBnB1i0xMakQB8kAG2Sy7ybzK/4NEkrvAZAAPHiFuuRlx4nqpbzKa6XjLlGp793FT6vf4+j2iptwY84SuX0OXSxzRHYtFrcdP6TlyZ5pFWcKepVIvHVWV4jCNeqP5QYPV9dlVF3avxvhLw4UFWfSyJBT3PeVaODm2v4Q6UHsGVfp+AQb3SceYR0ryuB0zP7lv4sHpjK11ckx/TTo8io8w8jUFLwcB4yH5RkkI2Xu3qHCY12NNLcAiwTsAN2fJg3/tG2fzQckfD0zNEVjG+Mpst6G4Gm4Wr/Q0VjHpWvq9NfBo397MlrirLnXHmBC8zf2rm/0XTV1yB9dMG8csX2RS6/W9RCw3a6R7GBsG8XrAS1lRVeCEL3QkyYfSYGSF+nLa6Bdb4yLjne3JTQfrBkNf4xx5UrMT03CccsGe30exmsTNw6Z09wMhWg7UX4PmUpYxT5AyPihdMrel9spz5LLI8ovsimpFA9dFTcF06aY63iHzxAVTlacruJSa1SQNcePCo1yw0KscK+22MXC+k3WhrzfXLDpiWvSw8MIblgh9ndi3d3u9KDfXXeRLWnC7V+5SnM054P3LIc6JjugrcRuGTKGFDhujC1gxHr+xE3jry4ULwNaK3tIn971Ae6Ojnj+9tJHzCyaypxjw/FnkRqHBeijNtwfC66TCZGOlRb3hyLiZyjndquXgSiRwsSas6bvk2U3IaE7909lsSPOuPyEX6XaFlus5XRZg6mEj6h8ppbOuTxtRieoB8r6RRDRwqC5VYPDpm12cNZxTxhk+zKHW8D56mvVD3H0+glLGWviuBceFbPPWJfvdro7tgVQlbk3aX1jkVRJnCy+IvC0cQo2XpUytEuhxQEBApiredP9dczj4mtr/QSEm4JXsJFHxrV/HnGyYbA1VLwEh93xkA8bgZJgNl8YxZHC8nlGrCJ0JkLcnt55lhKFeeIfHY9Bhu+w5ZaPnmzu0MPoiy6d7KIXsr0tfoYjEN8HVbKbwsPcIkSzjz65+sABEIMM2tEMJOoR9G0Lo4S4avSXoqBAlCDsLPzxcOc54HUOSYkC64967koSyxbXp3H3hfPK+0VEpzPDbTy2E74NTDKKVPByWqwt9YJ/b0WkcKUW8OV7AErR8Lh8kakGpmc1bsE8O32YxD1O87x/4CZ8irU4ZV+EmqyX4XHgsfS0hudDf/yDU2DpRX+cHhDn58VkBM1G2o1qstLmzWeVYN77wOMBedjrkdXDalfH+PV8hyk1xVN7EH+pYzRl7+lMaEfqbP6kLGGdkmUSTsY8p5xFkKhfL4rZaXfXATZgMyyt8XM+tALGAx2PfJMgXEr1iCUXmIrRw+fj/DpKaOFTwkbn1rjpUw/j6hkyYAXAbXa5yA+29FC/C7nEbxoZOETUJmqH6HuZhj4rRNOOwOyFX0jS6ekP2L0XVTqY+HwmAsywil/9zy6RdBe7eZmgXs2hSNOPTb844OeN6rPbE9DJw10WuEDXqJp/PNnGjJtdPps9HsvBrc49GB2shNvfC2bINpXBl4Hg/QgUaLHLteTR+6TTOQYvFf8uc3VoAeFI1fNa/zNWhLcXBp8gUpxcUg0K+vkMHOP51ipD593wOgXclLG3mmJy+mik7DRuPJmTev7M5T/SvPmJE7cT3GmEk0zARJ3l3Kep1UxujMiD1O3vhQiEB2G+yKwNPZheZewVHnR0ISi3Ur+CdtTccpOtRgmLNHMKzfVbY3oaiZcFYDLgTFL7qP1sxzoJgeX3g5RAZcPTz31O7FJQ0dv6teA0b18Ca1Pgco1gG7coNA43pJht9rwm5Kugee1wxQCadX3TiYWKHnCa9eL/Ee8oVOo++SzNSIybCXEnTNu9Uz9aKZbJH4SA5TC7MR7TPeph2O7iHvugRYK1rgvGHz89z0pOVhuhvOlg8SPurlGQDS95zMoodE4G3VM45S/3wawLDIjmg2DhZF8zwQ4hhEhO3//yCeaEGK5686QYAi8OuNA+UIqO+TKusbnGn2er7jspxF85IJBZlYX2OGduettVeTXnxi9KuRwTGa5gou6dUqhVHypOi37c3HuBCyY/IAbGkw3djLwijcpDogCAIdfIQJdIkrRG1NRanflwDNxxzNcxgzlBG95iFOCsthyi4psDirKfRfri972+EEDjRLTIGNW0vxh4gVXPP52pbPhf2rg/vakJLIEU+JpMdZSNAPulN9bMhZWa3UAZBsZ+bdOYFf29Jc+kGEexPRourke6CPQmEm/09pE7jbX+cRLZYPt10NKLPNAzDHGfpV0rNL71YHGHT6DROQfjtONfxoAulHxm3YJuJ+2xi+Q8EWaoMmGVLuYisPbMN0a/9k42RkTNGIFs6d065NVnzPkw4srqT+XcfsLk/otZBpbIJ70iGroppqIM791f0d7xzGdcboXF+ype0Ov6MFvmt1V99OObn3W8D6N3GkkAqTrqxaPgQgwi1ijM7Oom+jMHjHNx6pLOCrIr8N5Yzkz0zHfiSFLM1XKy+qJyKo/1PCiXOnIrRv6xl+cO3jzBrPwdmfYz0Agk3bP/ZZrGTreMhnr+US+e8tdcpXhPTFe1fH1xtFNOba01H++hVLGPkqMp2lj3eZRGtG+lUeLk4RLrzYEcQDrKS8lGYCFIHxCgmnKAYaL5lwF3j2CXmaYqHqJFhxcapLiZKYKuGBMQfJqROudrqN1RWIYSLdEd+STkxGPdfdp2lO+BCjlcRX7hhAg7wJ1bc4C+yvx8BflhwHXj9NehOLgoIFaxq0gSTbxr/OTGRgeq1GMZyBpIHXYBuGRWYlDSNW91K2PbrpYhjHAA26bSBIDZ+AOphEFX2U1Bp9ZvmJalvYuzb9lZAfqe53bPYPCHpuCcxlZs3YAFEIRF9ryeifMFCMEbjVpPio2ocjSW0awvZWkUQZ9O8ExaNp5PMr8zyk5CtmAsIjXGxxjC453P2KkD6t5dexz6fQi/nywiwDyOiN69/EsFjuKVnxs39QpUuSe7BTZEVoM7KGI9IxwLwgVXkoffs6L/RLN67JGCdLLfOdKN8xlezb8ONfrJxsQkmRNlwTi8sRHYzASssrP7c/vi/UvkkS0yHhpvNQcAt4nNWbYuBYkIP6FpJcESrAhP25jSicYYUB4UL8ti8G0YaA5e/chX+Vbx9sbgMsAEsJU3cJ3cnV887tPgdQ0nlhn7fqQVB1mJ3Qj3vKEMEoO4oCneCdjMVzFFG2JmaMJP8H8e/baW6Hm6TXcHt1Z1qb7KlFqQjxWEZVun3h5WvcInAhxI3nGhtoLEnChP8BGSfuDYJI2AQlGXCU3qA7XsTjWIoD4PuWD+HPR9vXdoQ0LsIjCO6a9aK6217MPvPQ5fNOllHqwn5itkTP0YhIbBh/2YydfM9MGl7okvzqO8SStQYXoaln2OgEiBhpm6auxbnTDAGzuwHUJ4UjCyAMFkKjzzPwz7QpcpSaAkHSyP8c0HEPuBhnD2crTeJqybgS9PefSem3Ww21qTAOfFUbyvyxq0awZTeXaXjAiqfTMoWvn4ly7ieIslJTADbrnizsuqcichfbBdc1BdbJSGPuPXNoHz9f69iKNnnEIHtMQ30p5W9cZBUM2DDKZ5LDXnp9jFlKwGfX6oLSSJ1ZXVjPzAU2mD9FmtF9agZg/8OBRSeztvOEk0MFMxUKipFMLzBrsVEBgriWZVRBtx473+tAYYAc9RaK9gTeGLNIC03pnhhXnXNt7RKWd4+lI6zzXZpj2Q8tZho8dNjvq8gkgBK9NxhtmaNdnjMMFfEq1d47zUbNQHHS+viHewyGySI7jzYbXsj5eviHnGvm80KNSGXo9CfUS5cFHh1Q1VmeOSp4xD1881BVrZ56HtKY+PEIXV0eRk1oSyJmfXVRzZfDQYjqIcTmgGhJPz5dPoAAAy35tR/fLxryjHX5r3ul8crbI99y2yr3ixFAAx3qJ6KQ6P9oEFXuZLr4k37FfN6FT6CpZjHEyrp/O4XVh5lV6Rm5t9cVEVLukdM/MueCV+Q0FOIYJ70qIshFGQ0dXrBpLoXtSWeZPhE5d+gwi7dShOnQZr88K4LJM9ccEd6OqXrfYAqQe6iw6AoraV/l4dY/L3vqqOSv8aiVsAJTqRsiaWTB3l9l4NUl+R01jBwcmF3/03128r5n1T+o0EikKcHacN2orc1YkVjtfisfPbni99OT11l/eowmr7sv1DKFoftDogP0X0wdBZdLY/uhO3V/0AMsfSB2T2C4Bsu0SnA3I35wA9wRqvxF5wD+0arUaKVs805NQO/5voqMpeSk82vSyy0IBZLKT7PP9hPckR4pOFBBsbIAxF/7wLD/L1tWTbKzsSC/gE7a9BOlGRWL759hr+4YEqIFBBr5TsBz9axXVKs4M+lC/qj0fBeFTMfkoJSgBXeGRvZjs99gQtU8lRC+PIQLpWih8WtLk2iQmuSKZE3v4aZqwofh+hhr4zS0JR7Hg92lKQdVFGp7I03WbYghLU4nDbypPSAcnRtL2T8PAzih0ygFPngazZ5nZFVRCtBAt2MFlTYtU/V5BbCgJNOlSNh39gJSupeKMqEvarECjobM1sbnsvucIl6WQZ9ywULF2pjQqxK7PusowSnSMVhUni+HuafepDyC/c9/emLD3koB8ffrtNxlsP68AqqUavEIHKt3X6stX7XVSa6F3c+Or66Fsu0wefZesiTa73NPN+bmKXW+Cbw9iskmJtjF4aSc4QqzE+lwoM54FVMRbw/SWbVv0pfHsPMD0r5tZZCvI+jYXibul8J8bL30n6+osr+PmQq1XpP7Z2JLPvHf1I+KpLQpukKPSfgF2EJbUk7546FRwGij2qimMUhVoW+0rhaW57EkFEXInY6OrT97s0JcOrNbXqIsiF6kmXWqWshRC4rTkiTF4/T/QaOr2HJRlhAdUY9TtfZDduJ28FgK+6LnH6JMAQR/Kj0grnSnhhsXECnTRhEa3Cu5dkhKyQl2zPkPrx+dO/xw+q//6ROkmoUKfscHALUmW/4aiRHG5jA1NXkm26JqJsAiSn5cOnNdZ25r84FrkOSsf4gxvSlOYErvoQMX+VLW2ObeA5rDl+t+7owSgWdH1+TTL/KKbIGN1b4s4lk4kvSj3VskB5+m5jkrSFn2hxFyx1HJOWSUDmeHZdrIeB6INOsY36n7pNvUVtYuq/z9uVwgQzJPPp1zIL041pHznS3rohNSGefXqw2sDYE01xnW/QPLZctlHwvs23KXQRlzwrKPkgkChyKqe5aX6coHqD8cwypDLlNUupsIkvwrjedzOppGx4m3h/mh+1BGrHd+ZS1Bc1cLW5MZ0eGwhKL9ZpT7c6lqWmnI3Qi3Dao7EuslHd4TGDmvjaUuWvi//l+pFYIqnY/KqJ1M7hbQ42np9de8kpoQLmf52CNtWlKrJLR9iOSHeSIWywfJbdwSYvbJ4+9staBy2tS0V6xDgvKm++GKxTaGac1TKuV54ap155YLT9BOHDymY7h6M2tmvFLmAznqSCeS7gAZbX5YK0Xh7eNkV+V36HfoqFdhkuLpL8w++fwkVAGna7laYQKBW++hLOeLhut9SX5mAAXfoGjN2v0RaB7slrkbqwfe+HzfEK9hMdL4OrVeA7jkOaIAOfkSD99BXdJe1cMZwpJrsWUA5LTyG9Uav5pHNm3nAepVqUy2CzAhwngxEH6WXh+MKd/PcllyyXrgNdQq/sYxZ4sjhE7v1s2uPuhxCuWI3mIab+azfpR9vC80v2Hb7NWv478hWIL2uFfXs1Tlf2GD1RK44Eik72QGv0BQD2qWtQceGGBrEBOR0zVuqYUSsc9U6EAo9aJoMt+AsemHfhYXQmz1AQ1qHXSkHU+J67Kd+fQNTupBKSMudEP7OBY5MkdYTi98uq3K8zMgXw8rIygZkU+rLsiqVdq/nS4llPwaST+P3oAxFYFZVokXtOZWeeLN27u058uri9lIJrXkZ0A1gpwBnb0o6GAORLm96ouUia9KaRVoHycrchvblyh7uratlW8DycGIuEfBgKVFr4b7LC9dyDfQ9EQ07PYGttHPIuSV/pH5WpwOrigjEi4wgsZuPdbKewxIyUAJU8MZpDDgc/wpd2CFSZ5/RsX7fuzQ/K+WdXBJlSyfY8hSO5ytYGgINwkcblsTDDV8J2K0MtgurbOdlZqi725XSm26E6fGAdZf6sTmE4BhEQvevFdpiKaA7QI3O/Zpu4c/gtqGxbivXyh+3YRLXzq8f+kfGkQlynxHDcUzAbsJs1Kj1vUegSbDQ3jSEekcph6ISGnBG1CqdWS9EEhIVRee0Kq1jSWXcmYPsiB36uysLkFAtdI6Qbf9SwLsbzRQCEMImXWaz/D/J2lExvFeT02DPA05XW5VBnMqTeOUI3TYGdl59HeT8Mv8gUY1+/1wDxFbksexO9spsIfEDQXvHjBfVLay+cI1oMWOqvXi239U6OvwUc3SujGRsFsduAvE5yWouIuP49khOZlDV0DdV8KWDvcguxcH6tZuV3Jw5+BqaLdzWyNklh2VBhXCA1J5g/QT7HQ+nX2FO+p6IZjYzsZ6gfBR5w9zMTm+cwgqa+cxXBPGb7SrvL+MH3iaIcWMi8EN4SXZhu1EEKF+oDeqRb3GC1WrB7w3PbmSd/piOeKum5UOV5ZgWLM0ba8PPg4s5QlXeIBsLmDwroDBF1dBc8NoyVNtgj9sj0UBfAyOqx3Ufy6tggGigvlpsH6Fd5lP3AypfzbT424/pf6HyuYeoQf7xSbSNvJnNnButdbgO1a3QPhFII2tFFBXYiBn5wRyoTMjnO546fqwUdQh5Dx0FZMOFN5NEK/6JOM+3jtujipS5cgpKEXlWjzUyfH2C0rwbNCGGlYFTK//x94dJxRLkAcPJvoUgkmwNaAhNHKzLJ6IEE0yjXP8haImBeqCOFelCAxMsf2s2GjzQdACLC9lnbqewA2g/Pq4Jt7jGnkCjWWJ81OmNsUlS+NwuXTQn/HU43d4SoELivLN39XXX121oK3EfC58yCaeytYIf1okqgiPmdWslxatmqL6TakxQMwOGAYveIviW6T4Fqe38PplsjtXU+Bef9uSsqO5tvpk0Wy7cD+uHnrKes2h/7wiFPJfI+8EgYsuqWNBU9INn3XLPNOBBZ2lyTiH0q+WH7KUH/+K18jpDnMPGNBNdnqv+NRWOZOPUWyin+JMj+ypGpX3K4F5VY8u21860dH/i6zx8Ln/6WNBvIPaIHO1mDe7Q8CjJ9njuXZum/4VyDU2c/z5mdXnO1zXt69zWHtZJq/UPVcEZQ2ymnLhnH867KsgM8bvUww0dvIorTumyMii+dJRk7SK3LVJypD9p/ZBg0BwAUvKp/qhoX2jmsayIUWZJcX/JNo6hDYJ/bcndXrjPGe3WwCUofuvN41/SIoHL7/xRk4dgDbVC2pBoN1o2qF0tvAEWoR8GotqOsFQV2M/174ByNtrSDNi6qn8x1pNDm/FKMVkZu7tK2RW5QXLJZSscEqphA2gO8ehLBzCOLWcZBUYiDJHug3qghIpys481PCRAJKjCOs/6qHliXhy8PUFIEd/iFHrVq6k14kuNWdCpM93h/waHPmwoFBKcZFX9ptzQ1rg/f+rwApC1X26M3AxpkUnFK0doZCoyn0vI4NcFdjRm9v0XvHrMeY0SqfpjyVfcrWUFi32MXDeinS2kZkzogg1yW+j5E+CXenvBuvvBPp2tEsDC/DypQk1e3kDNRscPxKqhXH7GtH23fzfLOh+jBzU/t2RTzEQD+QW9mlbM1eXbklGj2If+CHABzHhv5mFc4pOLxIt6fBzP+UagXkUlh7x/UGuVryyknZEQy3EtbdknonGNJ8noD/QhjG6W0xHk0Gv3UDSdxQko4nh04oTWJMIK0dzsr0C0qmu4cuIS6PF37gmseV7/hiLB04GFXgMvqFDHXO6kyi53KtHyZxQ1f24Eob7WZ2HmfzbuZryRuxkV/TAXBngw1aCwp8DJqh5cs29g2UdOwqakRc2iRoBchd3tjyO1SJAM38o593xe4y1BvfdV23eRoHicSorXmsdTABzNFrXyptttU4iOO2gYYoRmCB/sZCgscgmSbeGCRbcVrGLkgcMjTFitaC6fIepZA+A6Fva9S8ZE2O9zC22ZH9cIlOcGactZbHo+9b4bwM/qO3qQaY0zbjLfJzhtwaGej5/abJByvxe1P04vz1YeTZLQDmRq9Tcssh73eFB6pZWvQOoRgiE+eIwZeNz4kQnAQ9xc7XJIHSO+GQFaY/WE3P9uJy6JR0zTf7ceunWOTSgDahgFy2tjSZbxJFkIuuCMNoueh4T178VckaccIjZ41wzCJBnJimVqbrzT+YLsTCvKM22jbBge2awWutvOpSo4x3/Lytz5us+84+8yUQ2WGl7LGwhaXukKwu0zN4BBxZ0DIHfqwkgZ2GG81K30dMgMtj0lBGn7zC0Y1w9saBWrMqjoorGLbT/pMV//XsZ+WuSRHPoSiIkZX02vP/HB8FTbzEtruNluxmX2KeeS1MAqtViqyeindcB1608Wq0muPwgfdMie7/Bb9PApm9ZwIheOegIj07H+47yIMJdqz5CUNxuCjn801XbiqjFljrYNPFR9D97NnnDLYQfmT1FJph0LOp4vwuLOX2OxncC+x/I60WNjIbj32Y00VVvrwd5MPM5HVLE/IyZlUl8k10QTHCePc7i8js9ND9F8oOM+8P4eJbW6bFPsBFKiwKKmGYkZ9ibXjfQerypItQdiNM2PHLX3htYWV29sPppKTQx7AqzQUMZpWm/YS4UduOMu8lclzyPQ66FH/hbVpeJ3CUFxvugscSNq3one6sFCZTepJXxE54D8OxfSPuEyzwtw2oaOWsudJmnB4viSb5JySsst3sL5I0UFf8x+duP5GZENH8p6Yj70UHCC972df6/YMkiaiSjUeJUAuw4xNxD8+ojNpWRGjICZXuRZdg6NkXcS4rq2aQebfetuwluOFro/QD4Gf3FdCXs1edAwqwQEStgZphBy0chnvXZrOpy2QIgfLG8iAeul74ViVf+DKg4lbEAlZJLZogOepthX3BA1QpeqLTUoJRLjXHLe8PtvLMA98lheYuG+VJ36G7wJkmFDje/Kt8+qAUqSnvoZHKEf142KnGE9sasYCbD2vw6n19LVZztUZCTuh/jPFqZ0yWCJ4vedCBjVtnRvMNhpnaat/0RLpTBUvpVVrRRtPYJm4eF0zVQm2U0BbtTzM+j9gGtSHLuArWZSDv1//1jMmER+PTZ6wJJlQH4mfAk5DAcI8RtL6SSAyyIHe1gC4sTz+QnprTyw2Hau++LOPJyAAMkTbqVCQksX4bPFfeKvPTYj56G34MMUK+29sipZHEuXqliNmDs9wqWsTNxoho3WNPayoZL16F+9cTGfgu1OpVRD+2bNz3pEEqUOzkw+EtK33TMToXnqBdETtrT1WADg5+MyZScZMoXALQYsZuDnpkqx1yxe1rUYj9meSjosJGEKmpa6TxQhQXxUvnFyYs+hxtMNGdmIZ1lmytbaHz9bhSIRliNozKIG6HrniUGdOM+dahvz685/zBD6dXDyOyqT+6w3hvRoC8erty9zqcYX5SOzdVAb0t5Rse6/dXmWyRErUfQkib5/uM5dcGo3Zvo4sTJ/Tba6furLOtlyue62oP6MHeQTOq/sdfKrMgnIm8QYN5ZmPitc35Y2Y8z1FbtDGAXN9ibCdIJ125stB08O8VwmD0Qoui6077kX6nSJnlc1RKT3Py7eGfWsbMk3lnuIVpur9frJVonQb6djo2uzFIZ82iGGvR04xbqJ/5UtEu1H3wXtCzjITqxubMUhFCuT+2mBpVHlxBz9i8AIlBBL4GN3tOY3aRe9OeZc7rjuOzU/fK/x0fRCdjsqbP+IHCzYdbivpfEHBXzcNlq6VXnN/PEmARdLaHxiBW+8hHx4c7t9jyPsp86SNS/Pz8KNsV2Mi3eNWm/A58suLjM73BzvDoSrfwUEW7fsztkQshOOjjBgyIWrvlR1fHo1M9rLH+Grqu28b+W5wgO0jXEbW5QWGvR0jBaqi851CHhNzvabHe4ywgeYtVE8RmJQTPeoLTpJHADn8tNcEqcHE+15oyD0EtKvJOqisTwX2aJKNm+OcA6Xc+KDsi2ZhtweB4Myly9159d6Y8LrRsVPKotshx9wN+OJxIwf3YrRGyYHoLOiD3cJeOtT3Vxr1kYhc1WTXNVK9xikwDWWCLHsSiM82aBkIGBcH7fqZIEMVlVMq+UUUyW8W/NIDtJOLdIbILIulUbv44MmXrFZK83NWpZ8ygNgnswkPjqV8TEkOdiwk+9fUngwsJQp0zOwq0Vj6xMf/PlnCqo4XuZfjjC38NoPqoM2wvEw0+XX5oewZM0lYZcJYmMoM/EIkCqReAl/6DZditw2RAi8qfH7D72PMK9loPmvunYBLC+XWN2iSmMadv+/tpDeuW+ljTSaeG6osPgZSIhF7DtuQ8Z2yHPr8zhSE1Pf0CWdV7svMjnmk8rfy0oOBkODGGwQB09T+23+9kVDYut4QjCsMYPzd85l2MOFYn+L4lwQWaVOEK4fzQfxl/swdCHDqNAA567SdJpjY+5wzmOgiKlN8fIgX7mTuLnLCw13vCQ6737nJN1MhdtBb5CQBAgs7B5/HwHkyqCw3WT1I33l68OPBpevuqkcmdZLKnbtCZnqcMSgeIdlpSmMJEjVTtkT/5FUdoel5AEEATNh1vREF9SPz391kdiVg2Ynp88Yb92AgljJWbbrVw/LF7h3yx3JZoLYPHxBwO7BpOiorVjHackE5Vu00LufJFU/J3VB2coFSE+nq5U0Il1pSluoORJf7b5nZTK4RhPON1/pTUjL/lsxZK4UuGqqbaI/X+/TnmY1KkIFU81VPBIHJIBfWi5Pp6haTtgbDRuTOVjeOI57uz/5wJLgS31R3oIGQmKfzm9iZFYKExwZu/xbg95io1uITBOfpZhbQucazDX40MpwUKb+GV7ZOhQh0EEqLn1I93XwZz/vqfJ36f5z9Svxfky5IUyIXkq2DD1+fWdOdqWxwho9i7oh118bywOCDBDFoX4AqT1ysjGV5X7UdEBSRCVjTvVfY6xx6FfoYsbn4yjdqbfZU+htDFSQsuRsqniq/Xi9e+OgHxKvUEhJ0rScKU883JnkVtFGn4vwxd+erQ54EwSG36X4fm2Oi7d6egeUfswVJzYVpweQk0KVlgrklDWvqaS5Jii4zoE8px7bwpY9rUfO8OmlQBL10SG/z0xtmkOkmrZA/w5J6+zefK5njs0JN+pZyg5gB6019kQIoWUL6oswCVSkK8gDdu/kNnZtr0rO8POo+7TcJrAGyXeZGsCp1BWRkEIm+YbhLsHw0ZF3hS1ZwMcuGNeFEoRvi5ALjKnZ4b8RYGkmorZVz8AKeDe30+RLy4DOkIX0ERoEYYEKOkmGhL8tqcuS57BzYz4WWyxGj9pLwr7abyK9AKaPJnOsvlGTevN6OrWm0J0RFMxtKQ55ncErxfHQ2tiREJNyvn3pakqpjG+2c96Js/cvdwm/z0CAdBLzNtM1iZ/NAGZErnR8nMOV20ZqcG6/GbZLIeMONKvyKZLtH0l+ODLJAa2xl/InNDWpwO3Q8QAZBaLAFD0C5NhT9kgoIogyMIBcOZ1C5kG5DpjATT3qbDGOOqZdwCdS/7Xgq63r7WV2oeQh+PyV2CZVqQ0v9OdxcGBInKrL0+jWt9X4mHo672tPal/XvyxuJ/H6LW1AwlrkrVjS/0nbrG1mKGT1XzVCqDUR016m6HHK9k2E9Bh7oPlhZhw+r6zZJZ1Fu1VtQAwsqHWg1LQB4lSQDJTBfjn6dAuCQFhvozerolOK3C0wYBa30xF70LWZN5E4sNIWEWZmrOZXqRV+A5AhP8FAWiUwIBMo70cOiYAnyKkNrnthsto07PuqSB5/X7ldLXeXghBkdZmE95JVZF/Ie2Ud0msdGvSVOQ4kMR9NMm5X8QUfOIAGo0SMN1RImQw5fOZMdQDUg32ZPQhPvhACXfy0yrtDDVjfapx7aiQ/Lq5y2EY+4kK2C2ESadTZ1ppKSryw2msYHF5sWL8yub4BMmeUwcrYYF7cKGx95V9jNOhAGSbjrYuig3vSGmiW74dQAr0rpTCSD/p6+INvJX3VD3oxObFTLfEYeBYC/lKG5srrZ8SNNjIGugv4XVhtj2IQkC7GRC25CuVOVvMTJLxQfN5Edyd6u6w5qGhNuYBRHz3rvoQ1YmLT12ji6sYwxhbPc+jnM2Jfhzi7K1EP2/GFdrI4TQBO0Nfxf80UPAIF2lwFElepJghNOHa+zphnM1IbvreMRXRWM0F/lj9r6OPFlY93iurN5QF8Ondn8EFx6iK58GGY5Gjfo5VGvmZxRzcKVYA7cn11LK6ijoeAb4Uft/cng4eIQeZMDhgdZFsUBfjQAA+snLgECi1pgUoibZ/MtHhMqTdxHQzS7edOyQGwI6fOegDvVJRobeQalZNiT1VG5yVJ+eRch8TtP9lpIUSX+fNspVJwuDDqV87YfCp2FhxbLyZinrrzAQJgbuDWtwU8/3VCaW9G21v6QP2wqArTOUR3SR+JOpvypvUngWIYY2aie3ghzqfiUOUVxeWnrQALy/OeOu5l7x0UKv9mVleOcRVrKPog3UHK7nrSBUn8Xa9SxGUGwWCpRs9zUehChSdeqv/s0xcVBQHOa/22DDIqyZqcchwV6QOfiBFrX0v7dD46Jd916fKNkxzngK9INtHipu9RWG394CoSNgcNbJR/Q/My5Wmqyhp3gykPb3AH59PUJnfycrGpuwP4CxqdiDT7YlyaTHDfUWwTbRJN6fWipfG9WVhcj7Q54lBZMJdgzPdXRNM2OeUbl1qe0+ZS7CzVQONYthgQuaXim4bSYxtABU1hFKEnSB0sJdSlJEYSU2HoIrAmA+7D5ZxFfgynFxW1GM6pnMJFMlzqS6LrU1Yc4j4B9BHe7nwhUT/CYrrVj6fpBJTAerIEZAZ304/xhd/j5A2p/XFl26+FoztkJk/7qZWYXCtzGCgspmxXGW9kbg4iYtPdS2CixxLuca9Dd5jseCisV4bN/ax5DQKiM+ftK9KnsAmVczt7/mYIhCYFIz+eYGqD0Nd491SynucXK1vFVUfToYhl8czu4UZQrgnePA7yRVUO4xhmD43nZ4bImSeTZwkYD5EY1yWsRcvSLmppEyhSzUbIF9zTGODhmaZGVV394A3/8NOiA6Xiivi0s/OyVXVLgyRhG+JPzCBGIWnbuQ2AJWeRNCwgFxpWjAJWosj1Sk/o3JYnda+PoyZ6cdKPTdmLiLamV00I5j4F0qEnR1ETtw2zUD22w55m9KZ6i8v0HYkq6p97WW4iWoMoZnmOoyxdZSDee1hG3aRmHKrW1dg+VOQEFLyZZGuZTIPPTmnaWyBY4iBdEjpP+ajEyobuQQYpjePG+95AKMsnUTiPR44+yLdStVBBLXZn6qBvo5/lkGWVE+cz9DtMUHsTZXJL/fDXnS4WCz/941ZVRVT7NWmGxhKKyHaouFxVwGUh+v/mOnQDPGJYl7eHCH9Q85CVa4qvffKPwb4YCkRUe8HaLc/9+p17QgDw0uZ1MRDb4/RVr03SKPDdsLmyN4N9eDK745mfTAbb22Or3Foi9x7SN2tMX2oUPx6aJzRSCZ0ponPADsSu2LzmUkJERZGmVwJ+jh00qvc/YoLAI/KQ1E4BUjjjtbOs7VFA7tKz4eXvmsFILK+XXZThzN0LXAJ2thnvDG+T1cKa5XlT48MLeNae+T0lzC4wXDUj3LO0SuduR6aZXXFfSvpYQbq6U5mbU6xH8G8DwH7oxNKecr7ZWR/3oSZ0YLgAEZC7btRUgJIFrU1IKuMuye/SNBwZ5w++gjJh7FelEvQZtUHOvacGuIU4s6L+vlr/RLKctKYtIBvZucaV20a/4sT7e1XeVHSjTCJvKTZ2wQlY9LkIykb23tS7ggPmy+1JP6uEqFtpd02yE9lLHAXJE42VS+RATFF+NzCwjsErvkyBh1pvLr0n38fz3ux7cBphOtdt0viaTQhO5cqBC0mY2tO4Uv+gqT6hHPqnXO2ZNjHTH9mnTZCc0AA+bl9BuVJY1D/KIb2LyOaaUU9wzvarrZF73DhUhEU4xCRF7B8p1eTUTmMvU2wDplu4CdCFJBzJ2ups1JA/yt2L4Xv8alSOCJveihiJzPplLW3McSPKU/XcU9aMEjUl190TCNByW1Ee2dMDSEM5QrG8oELMO73w7SfO4zQUNzCClm93ZMYH7+vSnDBMh7WJ6pB0iiJGnys+qM9MqYGmSTYWcgKVSnwPK0XNJoqLgjOs/tXUA0xQob55516MOtrQbfTjEHp271JNAGktoKxYXqBCmpV0uQBprPTqTO9rYOWMxhSEbA5R2m/Us8imo6PGG9WWJk1SMChOY/25Qi1YR3TnFkNswtDSRuFU29xdoUH1L688IDCApQNas4yNIe02IiU+J0XGflFpZIo1ErQJRXNnysHkvRncKXaYH4muXPGzRuwXZQgSsZmDSamaWVnlsfuVnV/YVDkodbdCUk0LXqKfqnNmp41KipL5wF7WivCyHZt0eYKFvruJz0HGLmHhrDgCA9Ci7g4juAiIx3OBzzcs8Rff7rCYF9csSEbcjLeu4v2iuGzsnX/LZITOxaz2UVd/y5JsifqkTa00Nf7fLF6aoVmgyphsXoQHUiwYLUAGvlQ6LCuEdx/jjaBY6/yRs3wue14zbV44oqIIY9YPqZrLqtmCxy2i2J4enJqPYGmCP5XxrHNIu8258oUWMUsCj3kZeu6p8MexqPi3Y9Rya9wIyFmaie5QpBONJu29+DUybgjAIHqvjiFnNqJ7TWACsepjaqHwCibxVXiQdssktQTBJlON8u/yOpLKAkVLegqdzC5fXL0yEuYB2rr5T8jb7oUaTXBsXxcTACzyIzxMZNVzS8aRZZ52GPrDShogy3zRB5gAL2u7+kgj/oIhL0o/iT8cOsoNKwSBLhUHHMM7Mj/PzImE6bLijnfJpqJK4c35xEwvXvWEX7y0hMH7A2GBdA3aDVRXe5khf/Tb8rIZFNmjgIZUNWK5Q/zyQRon4zBUS8ccOS4qNo4HMoyMqhf/kQVRemfRgga8v5uH8AGHECV05R8D9txIxXXQLID10ZI9xHcYMmJCOUFrZcNPjbjHPq+8vCnu6O3WXHevqPLHiXI6X99L3ShnAIp+h5gEDOa7U+Nsob8XOKQH2poA6aAuep/dtfXg15B61LSZylxv6TGuo+UgIuAOzuJfLMv6+we9jBqhnmH+q3Fh2RE7DcueSsnCP0x+IPrwzYU0RKCAYDrrB5RDh+GankeirjHTDaKUNHiFbdTpz8ZqjV1sSTxPRwkzy5gWOvnbiwDEeLrQ6WBu3P9BvxD0kURpN3IbSjSHcLlENOqILmNFAgJCQKC9/JuMK4jRbmPtonECsbWhfuuHWwBjXvJOj5E33PjiUdBnG93mdtzW3AEjbO5URNPLcdhOT3ZNh0+WJ9IL+amZfaPu36iEj6JhRNm2coYToieb46JtBFpngyLF26XHGtNCBd82XkFli7zjs4+JnVFTAhCH74LGqzGE7h92YVlxvEmxSpktyfiPhHt4aqBQ/pZEGuOPwzCE7w8jC/6B0KOlJZa2X1AX/KksoeTlxhqMA1D4NQS/SLyRl+V9lNxsGUAMXU2wU8eUrHgo9Iub3JzdzwRPBmhph0nOjqAoKl1OjTPEE1RSka6LwOIwW9c5Sl+7SGdUvqTLxKkVKUVuIfpAstsS6Ts0JCO2sqTp4K/p57UtTqB18xOy9zvIHoabqgeAMDoUz+pH2576X3s+ZMQiJCE+nm57pn072yBP3XYeC6Ns/jzrVpRQZmbmZFkYukHuBhIcY4PTDPXCCMADmvuni6jVU3Q3K3GUegeCbpdIrParhOj4OtdHVC94XCCvJKxiQU2YkjUbcI9hZUhZpbkIYXbkWkxJ95oV9cdBX45SayYrRNLtQLQyDRiZRsVZlBgCAMlGOe4qYzwbrMtO8eb0bannHG8/NRXPv5+P0Eu5tv44zQv++IowEMmBdrKu7FQKMF/YyBH2tdjw/eewATUzUXlit1GIkPDdAj/u/GnnL6HQCtl1fg2a1pvST5UWpbHhk3KcpIWFwHDDCjAD75hRiOmCgV2NqaLjHo4zTCyrl+r/ONBESxz6P0z6QGQXp9phCymfgEhEx3e+6BMD5q0htv6NuULMbVuOtqnVddEy61txj5eVLyQ0mR3ySZu8cL7WZFRtHq97g4pLmD2XDIW4CcwqBq1FOpaMZOfWweAoqx8TP2HcXrDJmHxCPIRFpeAgLw/eYvfsNdZCQoXsSgGWqDKyjvzfRR9hBzo2mbeaxP4UdguYcw/ouebTNILuwrUNslTiIVJDh1tTML5cxPZuRZwCcwzUJwbdEDerv9kFCjx7H7r1NTnGh/ZM68mmHhb578KNio+0rPEnwBRyoBP3Wbphmm96TYt/2J8tS+ZLTgHjey5s+nAt33VCEpuM1Fx5cpRi8+WVFnTtVhz52AN8HpsmPcSV+ng2Gft9U4ziu3AuFfQhc+i/tb+jSQS+FzdMkV8aogxVddM4uLDhwi9CsFOxv9XDaMNjKkj333isTbcVEyyI9NPij69B8imPHBVE6kxfDvy+EyEcw4sZlq69u7eDZeSu1vCapgHpu5ch1fgXCG6Q57Tf4fx+YgK8Wtqoh9ugXnFD8kruUfgh9xLSDOuIXMC7Brjvu/+JyD6645mwtpx6dIzSK/MGo60au+Q1MdAryHkx9OB7OmA5a1V90nMiDwtmDaWj/d6G8mXfAF8UgEcYQI091MvRCF+Y903mo/DPp7x0f+4JXRbzlYYM70F4zNBLjjijtghmdAqDWd/fgpDpjkrWQJ0hgOpS4wH0aYtjWqf4MW9pPwyiNX5VUg4ikzvw/jmCNVVPhWwLy0n2Db1q8u6dCQHCjmoNEbDfVedWSZCB0Zv2CtwNMeit+piJAwWb5D7EmpJecRuszzDj+GmD2wppgo8xTuKTlg5otilbc/VIrkt469gkHHMslr/TjqPhqtEaKHtpbyMcBTfTPUzhIpD0MIfmnaZeIhw+ju77EOcTSveOn72v8ve3LU6+wfk2P8FbqUn27GSr64HfqenKSBBHVUzob3GEsHwRjXe3JyDHehMFsDC7al4PL8SkactH8xNxPmi75GRpFxkei1FMXe+hrVBx2JXBkWNZi32WRNKqpHwWzJCG2uMrfEl+cRLUbidAUBxCUg+IKy7zkFLCjlFyF2aCBuUgVDDQXBohGwl72q0fn6QrMSoY+/1i2KANKvfkH+J/qeI3J34MIADO1ak0lw66EgMr2b/oen+wW6IcoYfyvykiaxfYVo6PPacHx79BxTQN3b3BRssfp4gCCppwfGScEBpVYavoQFsS+O+Bbbo+0/nnzJsb5Rb6/CLKAV/IinEXHBqyOWhDow2OmhTA+TuPt8i82gtsGK6KdCZc8IFk6E7tF1FC8ZE97DOdGQQNkMZJqPcdKRj5uf6zE85oFfvfoHjca1tsRfT+qghoFcpRUibuov+yQq92b/db3hVFeVQjdRmMTuEb3HkCgjZA/tx6z0EW4TZyHih9sslREgb8Xo32fXiP9WseGhqHjg0MVwEcNQEWUbv8e14KUWXpqCTRRkgZw+nlNrHWMFYNOSPsce4egyNHcA4KPGuKtO9Ud1pPobnS0PvqYTn0Pru6HZZNfGoCsDRIIuKt2JQ/JjF71VEldy3irz2QpT8ipRjEI2oiXdoiaNy72NXNnegqwXVgDltghDEafAiSTwrQfp+MAemh1nmh4ZcQoyejujg6FJgqXsXoaVCDi9z6fXA+wHTOkuY2iza1DsGFi1PFEC4V3eNjT7pHDZ2nw5S6AXiYSk3uHqPgootd+QdPWta7Ab67zEx4cNjfGLqui+JiyGJMtJ50libqR67CgE1uOcgCDImhalUB+aY1bw71Hj/tmVoUD387f/GDSpaPKU7lPi8jeAFuVJCGYULVk0mzq2HwOPJ7Zyf7zVpNwLpfiWN04IVjVrIYZ+5jW/uAjNuTeY4WtvjV3fg2X1fwbDztwGUoqh85fn4pS7Zcwo6/2sR4F4g3YFCGSD19BkO5LUgQhX4px8umMtJy8bgFCxEv1ahXoHtODJ5w5B3tNitx4MOxdZNQxdnkxGujV1AN8tAO7pxj0x3B2VqG0x4olnHHAFHRDGDVh6mG0sCVZvJbckThxJWU59e9qchi6jIBipgXJD7EAtABhkydENgeFP/LHeyxApvKQJbjT4ktzRskxMOcUIX9HCzApjxmtM+xKM04o8SpH8BBDJbBV+tJ8Nny3d3C9havrst4jlXZGo/u/SjVIus24oNxuzsBmVv/FdkQHyZRh0hlhyNkvxwE1eK5FoZTXj0Gr51ZsCMSQFkml/aqbE/6X0lQJjdx6OxYxIpgvV0OSBYo38jd/TN0Kwc/om7W93Sg8oILc3Lt2DoU7aurGlK2l/xP0c8caID9gr5eAEV0LNpDj2dmxoo5oYh3tTCwBspuPrQHuKhOm4IB34acOo3Y/r3Vvrfb33Zg7Dz+PFzu1qzCFWzFyKHrRvHKId494aNgq6dNOfBb9iT1zKcXH6JxwuFIuMx5pmHQu66WO5lxSS0uyOOo0xGHVG75PANk7dMNfMfnW+IwW1zq8rILE4mxl4QHS0Ex5ITm2LNgpFqFBvCcXrC0A9xBDoNfnS4HlqEXDJ60gKVHbhQVHcu5O0wbC0TM388RBHQGWfPuP+1F211DgL5Njc/qbha02iyuqtll7GC2BTVHAjkaiC5Geld+zBjqF44E638Pi0T3s5KQb89CPV37e8vC5xN4vWK4HNN9zvvNl3Rq/jSAHLG5wNLzcb/qt5AHwyvpshgBhFb6k8yEIc5ddAKzUVfT/0+v8/Fkkn7YRbGEbLPQt0ypCe/MS6eUuIpCAmFfXWXQrwfbLjTha3C8S1u2c9Qr6XxxSS2XsiuDT8axL7dDLfqbGwI7deUCicQ76ChRs1D4yHOHJOTGlq2sDdxCmWQ8pmIRS6M54Idn6otEEGGHEqn+DRbJ4ecYc029K4Z9QNPWblQgxgcpurlLDljuDPlngRUJAPtSEYcWXw0Ng+ioYnNazzpSdWuG0Astw9ggYuYel+n4TQ9mG4L687ibBP35/0RA0uV7rct5/zru2CjZv61+RyPF13Re7MxDC8sd0abkoO3MjiRCyFIxuaXhMDdYhJ1pZfOIL7KMTwl52QUY/FyXbiltauZqphZc0eKWSLMm6CpZ52Oh1Hc3mqTsbl50D7RGrUlDVy464nL1IoU/hXFGxfFzBUcJssNM0BJm/9yk92dL47hvuTRcWeggEo3cbU23wOrABIHXXOPLu9qE/foltSQQmsxIHd0n0FmRitgdGIpyMrwCxZHdWlKB65xZ4Q3iyP+VOkBxgm5dN/JYeHkh6lk0M5XnvFhTbzTHat4AkPgai+dmX0ehGWmjANBkdx9S5mNoENePXfp78NJ/+o3cOwdns7eT3xpYwhOa+FIvHD25ECRAHLPkJQaqueJrBU1yBbNscN19olcmexTvJSt90H75/08pt3tIwJ2uEgmyM8oMrIiTrZ3FS2RYwfxU4f9S024Z5S6g2sw1OD6Iu+xu/H2YWA2ckW5/2svHwWVOPSxlavj9iSoIEsHR6nQfsE0NDB1klLQfPUWTYPvbMf1IitAZN8+Y9H/UPkslZdDOek27X44Q2ahLgfGjVY4e9GI27xI2hWFXM4ZBCC86V7XFGFaHlMTIHfhakCiBFAlOkrxFceeeFekR6y9f9lRWp2zIxPN9G/74p21mdxD+LUv3bsRoISFX+HC2+KFmkg0tWlw0fwEqk7Zhk0ORCG2D9qm+hEYhtYxN21KRS6IiHuIoLpHmgVpAHDRhDCRth5nyYl8/sbKQD3jez8+ladDQEq04gFFRKTwu51oAdwpvheXZsd0/qWsLUQBaBEKh2mmlAFlQd+yZrHMwE5rC+jkA0jix6jX/f3TLRywsysvjVwRUjIVvLRYbyOUGSG4RqENWn2nE/6qsXGw+L5khnmz4aiNyQw645gO6gCDxqY7L83ylceGzDkstKn8scYM9+YgUdbdoR0VqeN/tiUsC3PVbUnQ3EA169owHwzwv0sf3qp/dbfYb2RaQseCTLNMeWXn2SPZrAP7uiAbFKkXjGQ8iUIhBCzRGPOK5vhsUp9VFtN5VvWtjptQscolFe3MJ4nJzaNJUzW4YvDV6ZFHlZN9LCjYeXMAFCbs9j+u6Jjq303jKKEaVIXG4A283EVDbcorXkvLuvWnn+K7p9Pb6MwFWeH7XWo1R2qlc3I1ZSdaL4LKY8s1HE3DGl0PW/2AE3FHJWKwb9Jr4Wsem/lQVRyYuyz1pjJLST6LbSDDUjRRkrkn57TFdvlBX0Q0Ch5Iy355Neas3E2NkfSoFaKhDh0r1LBhT3L5ojReiy9w4Lnp9L2xKEWwVTgU0xqRn0laPg/qFgM9QCNJ+8nZvKFj8+zeWdyjEzsxO3oeS/URzYH7ziC3coClFXPP7VflfSyQde3ONkKzqbd6sbBMIJDbbvJyftpsNbJug5GHQQp69Ozawe3usTJVRvc7Ofz49jbfUFa3il3ILsevMU86WP2dJtxFOH+sPG9nZVU++wFsuxoS4Wqy2w302ZcEKfi3jV5UO3CQ6xivzuM7V1gq659Uny1NOvYuYb2OLBjfdq5hhRnFyU/EKtldboX1bKDOrx0mU/kF/J9hbu7KsIaD7ZeI99Sv60NpQooimoOJ3asWYW4z4ELKm41Hagah9lvDU39r/Ld/kXpMgp3rEFJknu1Pdl7JgzjmH76pmlfddPI0cNJORXI1PfSpII4jd5l0fLbTHzC4pLUljx3bT073zWFqSBIBffNe8Zu/zWSR46ge4iUy64vp+ZFZeuld/HDew9wfQWjTReCpJBE0AJaofxbcRIGX9XCY1ov7rXbNf9qe1C4wtcFO/hSxPRPlGsQBcxr49CSVs/34kN2bMmcR4hSbPFbEqhSJfDeSwOvLWpZeobBU/nCuiEot/JlWSdl1hPgrLcdfD7+MBtjQgpCapEdgBC3AZYANva/CX/rA91jfbSnWeuG2mSOwaDL4HOr9m5pnxtxE4Kx1QJfZ4YlqCiIH7iWAX1bxKqgA9wHRDoCTgeBdRFscatxQh8dP1dxM8cqYOMpBzpfP8NzcVkIOL4rIPbMeSLveMuqpmAOsEIC0RuWGNb5Ffw1bsmJ7RlljxDj2g6pva8/UP3v+OW7XfXdFG657j2hK3scESpW32xbHttrF/y9SXDXBvB6JVn660uvJlNmmu9qTfTqaryKTgFKqQgVT9SVVFasRvqfIFTwSh0SOv1tyhHPTPRjNsq+guunoQSGoHgESAhJsobjpFOVG8AlF+9mNfuvzwHTWrc5AzOum4e9Q8KDaWIKT4zgoY4rYriei2vMiCBIBkRGyLzszh7zd4VCpwLFopnJZ4dVR/RIpbMJc9nH/spaiQUqHZ40g7nSMt+wZnnYTYrEDCHZH2lpK1GF4Kk5dr6HHflO1hC+8oNvKb0xvpGonWf2Q/OvXGytLrTzFSRXFlrqQ8vp1k/7EMV7aSj41KFxofTV0/ZVRiVGrhCinHD4Xy0Nj5r5ZIf4iAia1wsh/rXDZ8RoEd7uNhuoPmX7b7n5V41udxLWk8/Q4xHM0GWd/WdKRSzaRpgE2+KP1UgZqnAlocn3gKlmWLMgrEq0xvEgTbQeL+OGjPyHEWSI+TZD/HOl6P+jcXzpXkC9/0PaI6C8XLJ0/nKFFp1sFiyC/mdq3jCW5pCCKxIzS+ErQ5ZfuPeSeO95E5T5u1SOXlWIFkw92XFQThbgF/GcvJMT0EeVTltIxSX5Y+iaWKNqprAB8jnUuAYZ/ojdiYgw9PAEPou3eTsWJym8QrDPou/Ks+vG2HdwegwwTyYDF9YNnQOKYbju3iJqnvkb2lSjoBcndhLs2Z2bb3X8PN6KduWR6hirY2U+tlnu7XoWIu+rfWAMeymr1WTzr85v/Y9fVQ2yWZ2HBsVRBGVn6n/hHQZUpufLEpVEQWimxuNPL2ZLOYNMFDjyaIWCksqA5U+WpcL3ASpEwIuuoENGFW+P1d73wrx+2eof1hRKBJgbMjuPZByoA415lCvPW8XD401MGpT8oXBKupMD6nX8T830XUfgyT1788BYaasL6SfbZiNOYZY5d1VDWcatFR7NwG6ojyNbqE+Ta2yXhL5dEaIW7mS4pJoY1QfxVd/EMvIuYiCzjN/2LH46oX/ht4KSyhnHqyhEWvlg/1pw/eGYFZLd+KK+0vZgiRzaxy7EHqsQeLpDRb5p0VTaxoUTKvnw7AEZa+7UkD01iHU1XL4UCvmi5R1nw1et+HLkjzBvIfSw+rbXf7wa4Owjzr1ESc/eiJ5FQ0Jhu8iJS1gCLJWhkF8UQTPz1+7kkvPQtp+4972lhYgkSsJyHJPys41Fby1nNZHUpZUai7rg+WmTCzjsm77WWtxHkHsXBYHDxa1MbCkM0+86Gf6HmNQsgDKSv1oO2q+tQbpuT75pEdDkVggFAPs0T75RNZyqP1x6O8SEgVvWDfLxQKDVnkwIFRd8pGOOnwmRnNPOxEyBGTLGtq42+WKZ8W7FBGDGKkIuNFm8BRqNmwKMGTbvZvOY1nlK/XovuOcepR+ywmS5L8DCGNH5fLBc0v9P+mYlRDvD7PFQBv/0zXpavan6dvDZcV84ea+gPXxSg9cnB4PqAFxXzZK1LCc4MuJ0sjCL/61FDhbgmzh0dOH08bqax6UGg6zYSrxUIrq+O3ws7HxZjzjn+L3tpqxLOin9rzNtFONm2FpQeXZ4sjIIG8ooVIqlB41MkprpEhODKI4buCvSCekI1LRsdvQru+vBoiwDhowMcviRexytonH7B+bRWBTKoGniEECYAYLwAJjkwWjTDnjGeLK9bKlI+lS30j/1j8BSb4kV4t7fROnR9jNcO2QkyfzWOe67GxLw4n6C+LBFSaqksStf6ArBSeFUfI2J/NyLkf/GBgWE2uHgWcka23qoHYRCLEzTP0TsaoaA/j+tdmmHq4bfij8tKy4fZBsDPNobHWDL393/vyEEBiGvuvlfdwAOzfCQNwTvh8vm7Omja5vULpipIUBF9HjmAUnaeeVUqvqpekp5WSOAOTuNmosQF+EDMicUq9nWxs8rKArd9EN2IpNck/rsxH0HLy8NUmQIyJz6Xk1DObGhpiGZTosVfAQlXNZXW+ee0PyiAx2EfKQUnolxCYW92fCKpW4vVicSSwPUBAxWvd1uAexmcMIChbMAVDR2MqpovCx4JsBqkRU5oineAcaLZ4qhbKgoqSxmgoh6VqoEYAJvyMq659k2JMzY1qDk1GAYpGSt/HPABk0J8Rf5uDaiTGW8c7h0D0OgVML77gBNmUkcaofDrmsAGr0awO5+FJDb9XiuzoYjf94FuC446WG71QJlg/l7QBQkcwU1KzmFEy+74dI40lDM1dKJkLnc1IJUOWE4gRgWq9SjJu0kcBgA1Ccm+sNzgXNXww1osUSHVsGyCL+Hwm7jQf20mJ95uCchSEKYOaRn+NEMyGni9Y2ZPL6GveZvMP3ww+sk0m4lM7/I+Pe7BHe2oTehwM7DG4ktd7StL+35AMuoVfO946BnNO53prBHyGlmVgrJYLX8MRulF0vDhDrUtzFrbIec5tJ1i2jrRIBAkFmx6OKWXOUYwsbf0Upri31flX/lVShC+W9TUVcj3gzi3sH86XviYAVxFf6Lsgx2Lqerj+mKzckV9hXF1PhIlrf28lJ+Yzx2N+Zub7znFnHxzwYpjQrhF+oGuzgbC84eB8DvLyxA+M/vEjb+p2/MydNwHZTwF9z9XYqYVJlcEbR8SUyAxTYUsJGSSzrJc2XsFsTEg9lxONRAT//VNTEp++emzrs0eYNg8Ebhhzp+kS202XJ3Ht2GEwLk2oVDS1bo7c7uNfGAIB6SR1rZnBdvVVijYaqJa/1d9VL0DGpGkKHgYKCn1gXmNrQZ8vA9PFJZa5SmGRGYXzP//kfRj1AyfOegxr9a1dW6xU/2CE9bZM0Au/sM9lZ9hUaf4cuh90RNEDItIbWGQNmA/eEI3o9Rw6yJZIKPyXGslo4drE0ol+gbELR/xDtpv016VROjgfe/Q0rV+rvEhz6atLdf7Csn0OnJ/AlFc8LCHTXYbfLYlmu5R39tuUR4mNsouNkogN1q+2Gsxnb2KwTaZ8SPW0cX+NOKEmWHyAhOur2v06W/mOPqoSPYwlI2jbwyXzzzJQ0xFfOoebrqVYJua8A4hTvpM+Kv2DRDrL3jncmSi0EJUS9JwZokuRFcUqI6QxgbG6GvejYTZkHHSOv41SkJ9FgypxWUf68IQ4ows14qDFJI6k0h3k9ftj4kVnWhJbvZM1q9nofSKuos7T2/BKF9AAI+qLGvRQR7xQx+kq5YfsC4jFsdK9ybRt60MhgR97T6mUUfm4HlKDxuH0cuBYwhzyEyTdzY46W90RPJ7tmc93XqwaxFg4vqz/muLc4txTbrkwPMzszUPIgSXr6hBP5qz0+YObvFhShyrkfDxCY/Nw/vrTP/59wwZiCVZ5q1UveZiGyrF7z9R+BydZcUFf0/Ixz5BASZd7siXidSJ4okVfqKi+LfVj/PZXn+Man7trofLD/YiVUY9dxBx+42I0kuTdjeQIDpWRRs7xvi0wiEwBMAte0CfWbF1Q6Z7BnXTFqbDOAU2XWMdCqBkEJnzE74vzpYIfE7DPgxfynO0PFnc45D1yPPJwdxJstLYSE2Wb0eA2C+pikylwOduRsA8UDhdILBCNtdGoUX0q8/JtZ0fASTBqhois4dFmMKiZgwuD+nJemTOY+N2svL8M9p7cJjREokuxuU0kh9o9Bd1QwSQsn+1jhlV5eu3Su2MUu4rNEOTFESZ3v7jOsERZ+tSbDH4ZOJk5H4RisJADV9XDhCVyT9ImzYlEdDvVwCtucTOsufqREUcLCX7VU84zfwanrMeVlAbBHxfJof1SIe5BSA7Bhy/GDO2wHeCtt2J9GrdnU6u1lZRtSipJgoJCkZmNULvaer+I/jog/mc11DFrg5L6V9+rj7VeQBhpGSw1RqL8ZmKzO7XhV4eKDlWW5W8nplBgDzvbwZjpMsqDR/fG7aswfg3H3MjepcvOelPSfxvZekMm6CKCQowWKNQAPhsj0DXj2+K6tZF4lY/PX7nwzVK5OYFF2NR6wfu5yNQtbe2YxvCReF20auiaAQC8pe3tJ84hfEmw573doeNzeuD3QLIvyJ3+DDqPPrjNofNqoe+pgLGLsnYVwMtZ93lD6suCmHnOoZwshRdZC3CJuZI9fx8GuV6hXVXCmhTeUnB3kx0nf6g74J3z+gCHlTc1PmmsdDAhO1Yy4BdvPE4a6v13iqrpbkzIrJOz6C+6uB9J1riUnswpRQQraFJDBfZm1NuEidguVR1WrjGcJEPvtQd5sQNao+GeXlOhXluGaxnGJM+ZwYEtUD1hrnVXLmTU8DQ3SFOMrjI8uGuSElt7+ER+Kb9K7CBxXJbSosTIGgvMJ6Ns9cZDphLPEJzHnxHvuN0DqQWTOVCJz9wGpLjQe0NnmHde9ZWnTVM+O88DQnII3bNIw29+7QtCCkhXn7kFParG6tRt/56ZUmbogxN4qF9kDNqFmS69wsScxEHbxKegG7AmQ9A9Ljk6d2z2BEd5rAPX0NswkQib7Xxf/NLCR4BWPrNonPr3TUGqaJPZ3hMln2HVt+hpovuNr6n8Xe7S21XvvcybvJHmxOjQ4Gi0UID+N0iSRVIyiDaEUDbjyS4AGFtDcPC65Po4frlw94BWgsurH3TDIDyZFMWBKAtF8iEG9G99KqyAIMRdccIMShlai1bofbzYidPjA/I6zNPvHlG/FesFOOeDOCgAjr+rsIIyZvjwTVNxkEZV4piucWUwevS2M/25YGowHRt4GkFaqLtp8X6KbOw0tfLfEEuyA3kSmbTmiu6FlbzwZPW3X3Wd9ozNYyXuS0IRE2vfmb90Ish40xFAG82JtTyZFcmEZLmb/QOuM30BUbQncZD/99Ieq6hFmOt+DRq4uLo2GFdtt0Gtn5wCdW+OrRwUsiG6mAZj8Wc/+5xuvuUTcu382KDSZBlqpYpnLjUDDvnw7syhnoeL6AHdxZbvES7LZxxIHp0jTpZDqHYIRiPde/Eye13F3K1n2L8NedJ4+Y/FqTj/S953sydbTIo9a6os4xQGVfOYBQbbn+pDtAOBDITQvKkK862nNlMc4Qn38N7EQFGwdIKaugxNDDxVzAHvDoDwfrvdjqIKYYU5s2RLx6vHWSwj5TdlvSIxLAneoSbcEuX1/6Ub6r6ipY92NfwZWc0j1MB5DNQDCeYdBoMuUtzWJZqDUVxFYT/0KRR5Cj4TjYaPanZhC0e99m2FT1Wr/JsRaiNkqMaaaygUKXwN0dLy1vpgrc24y5GxYu6Po96pLgg1XMKoqlatg55hPtCUtqMMkPLfyrtZzbZVdwdmnzMr5TY+yiF7kpz8SMKbhr6AenbIkaGJnmH0+2jYU2tpe4pzb8Jz+gHGxPxFgJc5RxvEGA/enYqVBd873JfQTmwqCpIn0mjsiyYIhJXr1XP2QF82Rsw1WAI3iE6jA8ja/sTVvyet2ZAbcrDDePFMQGFQblaviyryKaBrQTUyBz/kJJvc4eaMc0I8vjURRj4rH+HVInxJ6RK7r1BmsugZYJSAU8qaitMuYdbHNDgOLEc40s341/7MYGBx9iaFInoCsEuYUqZlrW4MjX+kkRAalNn0KvKmcRaj3JRE3enXOzgVGMUBOBIMRElcBW0OvFZB7+cyQACySeR75UU8xW9xqBwY7YrzFNeL1P1hw4JhVW/4sXiJFiiX5wixI2QkA9AP61Y28nocyN9BosxR0GwZEfTFYoTguoHxN/pOJLWd+YkNH5s+WhnfCWMpJ8oYRv/QDEknwadOCvxohQAtgvr78nQq0/CFZdi12peYgcxF+LrBxR5y1OCP7k/fehNksnAxcBn3IMBACV/+c4LwO35J0APKsgC6L/Nle97z+X4wg0j8fUCYODWdw0iWDyPJ/GtSeF40AEk/AZ2jFvXXqqnTuUYBiavZonscYIb1MNNa8Clp7haSLRJSVuH0ms5wm1aurv7Q89Eyu5LsYD00dqmBkhL9ExWSpmH9yI02wsuuPawZ6SJee+/bLBf6sS5bojqGpsfXsJfHUQxNwUjsJWU1Lra0crFvfqoZIDZ4883MzGZlKlqLC9W6RzAXuxKdZ4nn7AF9Kolh6XGT7DUBY5vGml+3+7str5MUK7MhZdkIxcBAU4UNkfwassZNdpvicTbWA/phcH7Qvb2e8lgb8mix+Ca48Xxtmza5aTf1sgeAmhceKSYOIaYFuNsLJf7ImGb2IblztgLlXodJqMTRSYJ68UTR7f/N8sg22mCa0LpuHVOT9iiFqrvE7du0R6faIRs47KqqLaAFGvCBWg4A8oZsTRojZXOlHheBaeNhg5A3LQBv30UnnFR2Q6BseCR52v1WqaO6/Nl+xxvb0MR0mkp9BPtsF2fF/IPQQCLeNm4kUq7eqLcwo67tGmGgZRmNwUlxMd40sXSacMj+2JRBk2pi+SIWaaooXda5sJX1Af62fv+ZvOH6SieyF1gzRpApgudNeyGP38EZDnibRrRz0zXgNVQMGfM/iRyAQVcYbvhrwUheJPtRa72x/6ZJ2Ef0F1lASzSFBON1fVOLETMd1cX0F7lV1SBTaPOrUlK4PTcuHDS4cNvXBEdUG6LshsH1ePtX6tNKk5gYZNOu+JVZ++MoYmZ/rjtksX9Fg9ypl5jRyfmfydmpsjOHM6Sg3A4W9rIf5a6oxhKdGCqym/2fuWHSTVcFbqmcfrXZKLHWjriXIjaMKJOtyuThx08mhU3CRLhT2SQrsZPLUb6uqOhFWw04C9B+nGr9vMP3onw7W4gp1/wIfvhxhcxD0LsOR4P1U+SKAPSdXEmPjaZ3kVYond0bcG2jtjsLfVcL38wnkWPfhdQcWgMoZHmdWzbrvqXzdSCFQt3AnqAkl16NRDmJhw09ySDM3175zPeIJrOTjbRGd/vbgsS3aVNRTMovaKsOv/MHux6UPSf5A27uI6RgVT2ApsUf/uO+1+HkFa5R688r//vFrID1Ip8aIgodJS2uoz/imesLjnN0f6MUoXLJn4oDjIAITP+dtZ2C4sSlsQQi4MgxuJR7PQEU86BKNIRYiltmpbDy3RwKLUVWm2Sdogo95EOz0zxJnw9lv5mx3XL70AQn6Z7XTlPefSjcdofKh3D2D8m5nhNOJBTw8YUzUmgEh2FNj5oLbCobdWpmUjrdYG4jlFIsywHLQ1dTbMwIrMVy9wX+2OdL1n7/2wKJE6oO9wioOVmH7U99ovVVCuVmbDBYN97Sz2+gEqwik9T04ME4AktZiDso7lWSd8k4Lc5vHL/CZuhrtNoc3RWfgyjX11qvR7NTCcHwnE9/LSETREg+NTmXcboI2B/Rx/rPya+TBX7ncOF/eNz6UInhEvm1x9ayOyb5ErvxMNDhn5bO5FlohIJsJcfICaJbchG66c8AJymlmzAfyIjSIuUHTpQbrnhvMn/M9xsp6Q2YufURfW2SQsoQFCnh+W6TJvgsQfXAV0dMRvPfXibY82kdvLMqA55ikeHCEK0dMVDrCvRaJdf+yWZjShlL1T975vnCZQQcDzqxymIZkCHUnWzHqOzxTewnakZ59CGKxoTLO+Wufc7YxkWdFTi9guK+4j2ZpbMPq+ZwpvgL79D8PZV/iZSP2aJngXUPDy2XxBU29z8j0/dz0UOY5qgXO1kJoa0xAwsfm0ahi5t4pR19Qqq5GYZKfOAywjuPNMJlEgEaGP5MRmZuJRMRKV7inA7Lv+8d2whPJ3/w3ek8UHmh+rCahru2cZ25qvZ6jM5b3Mlda/uEvQNE3prNbB7PiLIababJKH6HGkTn/bw+yJ+jPYLqY00VXj5tWKccTJ0rM8UDXRx1h4puFI+I2vvWBFMt/Ys8nmf65ZbpXADLNY9aual7q6ziKvRSopsPS/9pFfi1RL5CmXS7wsEpYTjFadWxMB7A+ZqLngRDqZE+/NYEeAk+ruNtG5koRR4aEFBEHZiknpgOPiFv5MgVJpqe9gTkXCwDbhJy6vT7QRxoOaSUmzMtmzMexfge85zb6pQBy34hl+qX7ITiONx0tlZTXjdyx7BbnH9C83MjmZP7KpG74jSfW8gpE4qZ7OSirc8nKLtjdWFWvWyv3eI4uvGTV2MTTeIaa/Qr1ZijMZ0aI8UgYxLBhxXZDjecQqPtVnvYvt5kk6SZnCqGG9NLcsANvXRgrZUskOgKnky4HIGEJQgVY3s2RQP4Ncp+JvfVERxVd3NtG9WsG2Jm+odgavcFism7ocgI4B1CAva8WCcz74FT76agyLBTk0XQFI96zDcQFUHj7YBKTEHz2wnQ7MM6P/Vypx1hicufglYuMk96g+/AJi/6SyGOkRldORCktUft6RA0qBnSHXs6/2c6viRKms1FtPxdolGcLPG+q+zgszv5SHcB7uQIepw5wSq4vjD65Bp4bKRgAJD0ZVV5EFksFIrmB8H9QHIAbM5Td1TAmd92OvG0InsgNXkcrQr0fRhyNisEv/QzkuL8bilJm8l8iZezICqWviuLo7mJH4U8thI/+OGfJM/kUgLTViEJAQ0xy/U2nXW99F6ycAHZMGCUBNAHyCHJzGeEu/9Xz0YmLMPBSNVy7lSseVpNRgpyoctc2ViGw+bcu0q+JqDWbTPCcCuY6ILoCp1bp/1+3zCjmCNxmC7lYEiyYyL+KJTR1eIPZnqxmVI2WQysaQwEUxxOZLHLSYIMLteLl9PcBPfwe0Kl9kS2Mu4UCObTmZ5mBrKtlS81es0nhOkS08c//hEByl5ooYk0Esb6GHts4iNZDAzb36Y9CFppwfsZ3NxRbMwh163OJuCeyDHQCXiHC0JGXEOf6rI/a6zHmKYB2iLAg+ogdgmiNCyEKQtz48N4WPPLgxv/koY+yHBG60HatRkx90SoH1UHdnOZ0hXjD3ugNg64vbRz+H2XcZdOAAACNYwZWCb2fq/t4oCFMu7YsRAeND+XuAlH6l09WkmDIGLOdbkZ4cu187h63n/e3uY4UESk46sAC/UaTW7ZXQ5Qu5U6R0Lgw0tdtIwBG0scgBENOELFGLm1cAgAKS0ZfDPmvquVG8e9UvR7Gpv7yMk4wA9i3jLqM1WvRdyfnaUd8WENZC4uQ1rSNiKoHgmIPg85GDx5V+RvZFvaudzXaEml25cFvhSkCJ+qdyRJtZKKRCGG4YJRzHZBLsvRbA6/ZQFmbX95Pmv/LQW6HrEvHLOaV3oxCTm0jZWXMBHjtoljghJda/AkIpLyE98IgzeIqFTgEkWi7vAGIykntta6aR8VTQe74zK7G7oXViMOs04EKiIuns3fen0Tloe5mJPqKgA6YssWwUPlzAmEli4Z5LG6pEjq5vwsLCXaI21T412NbB/4pepAMZKrFUAyX8flnI/2Q2VpJA0k3qI/SvyF7qD+S/mKP8R+G/EnPrIbxZqOeW0O0DJ8bb8pLNDhnPuqMBoj7/KXja12nKhPSjyRpWXX5M/mvV81RGAndXDjWIdnejR+/K2BjmrSzrMYnhELAtMbzn5jpBzgn/48l0UgibfK7v/1I51DfazOMb45T0g9Ft8izZS41gto3Ndo4BkfJkec7allxegZG32j24LoUQRtvbcKtm8PVDu8xD/DI/iUK2oSSCHO8UoGNQZ8KABCFtuk8cM5fxwloN6iM/1FUjrRdtpB3t824PGj0BVvnJhMpzYlOhuO1ydl3cIPxDTpFtFRyE7NC+WmBP9i/fS9zcfXmXPkNKcyxTEaLSk+ROwAxwjdOyJUAHYs1G0dTFDcNBCxJ7pNHe2sSd98CN7kxC5y9jHHj4EfRJZ+quF7ZEvICS5Xl3g2Qz5zwKgahoiW4DQFJ2wf0iWL8jKgez51Lojk0JLcShczkuiyTKOFYf5SMn9NuF+wfH5dCvBwNTWeGA4kqVw3fHfrjdxjJgVn1gAdASoJPGakn1dPzlcbgYtMFA8GTjdsPVwVDOsbsQ5vEVmLm8c5aSa7Uid+9ooiA/bWW1PBqVUZs0we2jsTkClUEFxLByymBmX8oS6inCkfAy5pE20N+zuGn78AZqWq9xeNNxp8LzfZqGPtkLqdcgVnwFp4jq97xO+ZUU7U2ZKH6IA1nahobdK5rwdheYiOKueiCNwu5VdyCIjwEK3UQPUhDvVJlPZalx80XE3buecONk9r44hBB77iTe4qofBrsFgG26eR+OIsUIDdAG6bRqXHK+8UWqqOq+Upc4B/FWZhcZFSvbQL340DZbb/ySJDweuOQLMQSnXXbEGwM4f+WdHIJ1ws9AmWHRryBje5g+qTBuagj0uSFObLGJCZNA7Uz376P+2yp5wOCL7rsMBaa1GjVn0N23Qk4ThWFUwd2UV64wFcOdA6j0ASBBVyEn5HS5dqn74+MevpGDkS6fCKYVurxo5MXq+V7zpvnftjjo6cvLT0xJ/i/dJbmDOTrS3JkXgKQd6t/4HICwKNd2HMcGxUbCha9Ll4e2463kRCZRbI6ewFA6gcu71o06ouu/HAek2SU/VrRXFdAyhpklYe/8gO9yuGrLam499OvgDXB/wsiiyS6pefVembgR1jxvKsnwp8xNgMc/QCZQYwxsg3QJHrPils/4Q5c3XrZYRv5LGeyzW0gQB9YTwKlv7EkRjkm327IFX/rqiqQ6845L2WzytOfN0rTyleT4CYfTk5iB07SyNYGYeX+Ygw9Xz0Qamq0EpzVy34URTp8RSOlli9CfWGHsaaxESd3glFi9PmMpy8KJhiMOK5zQH01Gbr7qKuJ9Z5iqSIOcFSfjsox3/nKL7ZaWdVX8bv/ayiqqCHABVZ2UI306sNeVurg5nP+nC6I2h7LR/Ph+VrbbKuuzi2BpMFOhxNcWNiRaesSYINAkb/J7JhCAuXWycn+VLOFzbWe2UnJoodvh4DYthK2vQwT+E+bA+w+EvGwjNmezCoK8oLt29e8LMnqc6hqXmcwgQvAJXdBaxNhekf6aEJdLuk2t+ZjWZeDDy5d2NzhwcjKVEhzYiTBzbacUegLkGyLX3QOPrt6JC7xtc4s7FF1xYxyhQGqlhg5JFP6qD0VdW8P5qIIEw2uShwbQcSAwCUoq0LATvlJ7bIJOLWI53tGeLz2K5aoO9fS1yJroJhOnpt/CCviZqNZN3Nm2MWBFU3D8g/fxhMBLIbIBQKm0rVAoD8wDkt1ooIFZctukSfmSbVEtF5n0Lg4UZacw5Aq4590DDOdM9yyAbfX/YDxBKgszhfBFtoAAAnS1FpA4jdPJ/DOJ+xF6pzFFdLSfp/jyK4Yh2YayOo1WwAOSvDXJ7hcAkZuzUNjadKr5FcKsIDws4FvBA/4kz7yUbKXMoaftYRSKd7n31DyBSKOwExzidzW/j5u00E8rATj8nrSc49hUmrsCOty4FnVbWDpDfF0L0FSbvBibnVIuQOPR3T4/bToJzGNlbGyFzrqcaiEliSHoyHw3yJ2ykKtOgux69U6e21zjR+SAoLFSDHzmt7rNKIoksX1ajgDdMzC342K+ArNd7CLRz5opvYrXnhU7H1StStFMVDLYhovifDS6kz6LsUitm16O+EuaPAdAe+JFV/cENhxHfRMCdkefMuHQY2HB4joZEUPobsgL0ts5F6lUX3CvPxW3Z6cBYkh14lf7WiJ/aCwbNcRZ6Te3SPSCt41tgw/lIeVBmBiHhUpd7nnJymsp7A0gtQIChbiEsYWC78y3Gu/ZqxK6Nb6VGZ8+/b1ATikTJJnytcdrVM2b3N2GQEp4P4VRb6stTJFlx2A0Y8aIz1bjMeWpibJfF3vXWMK3p5+lz77UAABFbLQbO/zQhgr4zJ/ENqOZtIdQKIHUftjQd3Cq1diDMECR1t6+OySsR2vKZ0MtV9tG19btcCSyEiRNjjwQ05mzIic1jTkzmk+yskI0Bm+7bnVL6h6zFJRmhEaKElIZEveUSCrOYUIXymrgjkKT7dk3bJ5nCVQIfHf1bJjzdI89aWJsGJd9xuAybO+Cg2UISBspL9UEySO8nVrra1wjbXYD7zd+/C0kyqRTDL7UN6JF1GeohieV35V3nLzeHHdeGTL2DDRnK6ZSIOPptbNz24P3YPqO6UJ/DWT6p+PvnCFTrpnYe1Sw0IVmlrao/IB7WlyIA5Hi+emlcSYLMn5MN+YgIu8GR2nt9zqVXGNwfrrefasJKoDDzqA1Wvyd2jWXMg5a6bUCug4WjIyDtXx9zb1pDzI24gO5bIAcbIqk85LrRO2/TkOmoZ2uVHl/4M0UPYCc8KsKYlJT3eTsK0mRHStFT9iIGPxZ+/9gpsL9Xmy5/JKhIzXXZ7dRBqLASBKeYMLiG5woPpMB516onqQY4J0KdL986h9643P1qbZawSF9eK3EO/N7gi+N6SH5/vEANm2k2AHIZelUSyClw7vRHbVqKOCn6zH+q31XSQy1HYGHjW3RVYbY2kpiT8cNckUmw7DK7AZLfLrZFNid+poWZpqYqpBXClmqoqFdUgMl0UOTgByxxVn+2YVYWaQ8JCoA+3HpUs+QXbNPAEObJaegaqNCCkIM2ErfrM/ukR9MgHZnWcu41qoPM2S3Ahc1Tpkviqjjtota7FfgQOwX7Fh3Kqr1QFWK5Dyj10p6PFziZyUoGYZX6Vjwy2zAtTpFg244xdRpJFjSIbD74Z2L3ro8KBOLai0YqXKhO8OO2EMStaZg6SMK8Q1yHG9DY3CFz1PV1gT5iQOixFc82l/T6AvMY2GQdx8b1F6SK+rVM/JTg/65iR0kXY7Ox9AuA1HPojFYqCqGilPaZklmrcsJASJVtksNSi3tggi/eXZNUEycOG8IyLe6pFdWnfGvgt8u/mC3jZhou7rXWyVJDJ254aFHrYjRb1uzW0Yn26/CQketdUKVf7IzNX9HZqyASDRqSr66rdOgQXL5hMjUX+jt4CcP5OWDdZbweKxhxyETj9/gLH4Dbc5E/17kKeK/bB44wR4plma4cLjlsz7UW3c8JHQXH7iyNf/RIQWYCRAvzNTfZPJ98YmQ3tLPlU8Y3swP9WYsycC4NKohjadrKzY2GegGBk+ZN8OSZ6TSYQ+YbDbLD6KRuf/QlkBT+pkirz0Xdzl6oN9gEp+AaXNvZpd3VmBLoXt2h1J6c/0ClcWMHuTOwxxPJVb2XeL8/JCvIfoMyXxHK48Nj6TK2NagiNkyHQ3hgGuFBoly2JLBNlGunUyNdlSM2OMQC0rJ4du2z1n8Bj2XBP9ESFJDcHXKPEGGvR8fw9jTonyVWhx7U0pJHU41N40D60lMCAhYQgJQoVyx6BM2wMpikiqExj3Z1o7l76IYl0PmCCGYcAAe/JP6H31j/2BiGp0JSa6jRai4dxH2hfI5ozume7A1XsT/45djrApZEZYP1pfNuW/IXItELhlcOEZvfeBvySRQpxfLs2fj0EBrS05YIhmYYpn6yBW0b3Tz78AlcJ5jkkbD8t846xsWvvEMRC1YkicfalpEYBhmIdMHWGgdfZwFbuzpg+/meEqc6FnpILksF05xwNchuUylE9JSH/eLiedpBlMoJY4yYxM0cpkG1cQezoSiXqQyi1Qbt1C3g618D1PcM5rck13gMRkVJjLwFnGQSlDibPkZqZGiV69goYcZPDVi+BTflNYtG3ppDF3ufh3qOFuhrYs7gxqLcjOCH9zFewYbbRBNuR7t6xyxBi47tPdRWhh82A8ULjWsvCiiNVTOLpkFKKJpHjxQTxmjEDzzEdk+ZSCNm5DSWcYaVlK3nQ9USOIoOKaJXm+329symCyeZFcJ2GhvMPHfn3aWvbkEGz8OxsRhtsZxxQYWx5wDrgXy+OXMjshHCpsLyWGSEDF7BiyhbOaCkwpPNjMQi8JTMotKT7X8FXPlvQMele1etoE25pU7Twwf67+0kXOXz55VUtfJzMIMn6Rw7vnRqrpW253JOElYfSF/NIsiiAbWcnQvHUIqXszyaI6auK/tFaWIF8+gmfq1Rgow0ioujMm6xWuHA0NNw0q1jh33x9VUXYszQfnXPVH9bi/lf7xzIn0jmIZklkUsPDvm3nXpguGK4GT6einT46CSpVL1XSBvk1GwWVEOHMqJrvRcBRJmZdJUpTQ3A3OgjyWhUzCJYgWu+zt13AwDw96naMzwKcImKQjamru8D9hGQcL9SB56vHe06/uvTKOpEAjmb7ubandLDCRjtQrj4M4trrGhpoeL3Wi6RD3c//bWxsTB6EoHteStPorcA1VA9eGIq86M5TsJLufzsrgHmQCMBU1gLc0eCGE0UZTHWvR2+IRzbXI2ZfVkK8U+ftYdqKlsHAgqQ6SNnTzZOsBImwEbGE9IWX/SDX7S664c0j3uzs/cA5PY95vr1CvbKof7L8UYkLgJF60NN/Ce3tPORDaQ1byLgYuKV6M38qnBUwGDtbF6JhRWUoQKCKPRGifvlhhg0MPpOPDEMaQ+AmtL2s9mColtjf5jkFtYiK/JykAuw5Cr9DLlsTFm1dA/MoCGyGOwotB3dUZzRIBfpTn2gm5RrWTf3WQDJUVWQIlo0oES2R7ntPLF5dHok1McPGFWkNtgf551s4e3mD/HNYmvRQbq/I1SFK2ZPakvgWZuEzvTaXEO3TupxsbrRDj+Hwp96cgdfox7jPWHAlMEDjPi3+bnLcpIKJ2OUrb8tRB5ZQqlvlYCU4XmNHfBjUQnjVZQy6o7yfio8hseTuPb2GUjxxVhvk5wP3SCGrX7Xi3dJVA7PppesLxbNfmBUcYL+mdPgaMoa7abI5HzBMfJFl8i8m9QsH+1d3OCoCW9r1lV2cCyl8t08uOJRTgvoi1P0y+t4k7LLz9G60LIrCYZJhYRUFR+ZhdCF1qUSBeD9gRWNUb4yuUH34rdI+pEkKj1sbdxMym+6ZwAyrAbCd8+eaIfoC6EeDmUxyopd1I6RzAhU251Dz3phvyaqi8pXfo+KvG005eOU+XF00meylS3INO2IH++wKvLYaQHdGvw/z1C6fliWBLiSVavHrydjoyPIcxuswA4LZk9KmdaiU8/HIVVRboYGfhVCE5iUyMfU4WYPONYHW4nWlzesXeRRfU20R2Vz6+YEHmimqJUh9FvFv4RePR0qWyBGYKTvCIPRXREQ/c5jnsclUbWRv8H9bdo+SvU5X7BydLeOB+3Dd9rHALZ2ekSRy0QGo6bdyJm2MQ9XzriKRtIAbOpBlIJBhzVKrWH2lRksMli1VuQ5CnozmaX6yAOYiU4gURBiJt2uYCrZZ1/ABt2K+6O7/bg5qkJM/9gVbs9F/3z3T09tIPUvlHfcTArr9GS2szsRjuYaqDsCqy4DMgg79rT1mcYH/gSht0+3K2C8Xu4siQVKxg38HxgiElSJoCG27ms9vXpJi3C3WOKfyCZKfRGiAGxI24CDHPQQLCKcN4tbdDAYUy8kpQAAJmAAAAAA=';
let _heroBytes = null;
let _heroEtag = null;
function heroBytes() {
  if (_heroBytes) return _heroBytes;
  const bin = atob(HERO_WEBP_B64);
  const u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  _heroBytes = u;
  let h = 5381;
  for (let i = 0; i < HERO_WEBP_B64.length; i += 7) h = ((h * 33) ^ HERO_WEBP_B64.charCodeAt(i)) >>> 0;
  _heroEtag = 'W/"hero-' + h.toString(36) + '-' + u.length + '"';
  return u;
}
function heroAssetResponse(request) {
  const bytes = heroBytes();
  const headers = new Headers();
  headers.set('content-type', 'image/webp');
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('etag', _heroEtag);
  const inm = request.headers.get('if-none-match');
  if (inm && inm === _heroEtag) return new Response(null, { status: 304, headers });
  return new Response(bytes, { status: 200, headers });
}
const AUDIENCE_TYPES = ['all', 'grade', 'course', 'teacher', 'student'];

async function studentGradeId(env, userId) {
  const p = await first(env, 'SELECT grade_id FROM student_profiles WHERE user_id = ?', [userId]);
  return p ? p.grade_id : null;
}

async function examAudienceRows(env, examId) {
  return await all(env, 'SELECT * FROM exam_assignments WHERE exam_id = ? ORDER BY target_type, created_at', [examId]);
}

async function audienceStudentIds(env, rows) {
  const ids = new Set();
  for (const r of rows) {
    if (r.target_type === 'all') {
      const rs = await all(env, "SELECT u.id FROM users u JOIN roles ro ON ro.id = u.role_id WHERE ro.role_key = 'student' AND u.status = 'active'");
      rs.forEach((x) => ids.add(x.id));
    } else if (r.target_type === 'grade') {
      const rs = await all(env, "SELECT u.id FROM users u JOIN roles ro ON ro.id = u.role_id JOIN student_profiles sp ON sp.user_id = u.id WHERE ro.role_key = 'student' AND u.status = 'active' AND sp.grade_id = ?", [r.target_id]);
      rs.forEach((x) => ids.add(x.id));
    } else if (r.target_type === 'course') {
      const rs = await all(env, "SELECT student_user_id AS id FROM course_enrollments WHERE course_id = ? AND status = 'active'", [r.target_id]);
      rs.forEach((x) => ids.add(x.id));
    } else if (r.target_type === 'teacher') {
      const rs = await all(env, "SELECT DISTINCT e.student_user_id AS id FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE c.teacher_user_id = ? AND e.status = 'active'", [r.target_id]);
      rs.forEach((x) => ids.add(x.id));
    } else if (r.target_type === 'student') {
      ids.add(r.target_id);
    }
  }
  return Array.from(ids);
}

async function studentCanSeeExam(env, userId, exam) {
  const rows = await examAudienceRows(env, exam.id);
  if (!rows.length) return false;
  const grade = await studentGradeId(env, userId);
  for (const r of rows) {
    if (r.target_type === 'all') return true;
    if (r.target_type === 'student' && r.target_id === userId) return true;
    if (r.target_type === 'grade' && grade && r.target_id === grade) return true;
    if (r.target_type === 'course') {
      const en = await first(env, 'SELECT status FROM course_enrollments WHERE course_id = ? AND student_user_id = ?', [r.target_id, userId]);
      if (en && en.status === 'active') return true;
    }
    if (r.target_type === 'teacher') {
      const en = await first(env, "SELECT e.status FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE c.teacher_user_id = ? AND e.student_user_id = ? AND e.status = 'active' LIMIT 1", [r.target_id, userId]);
      if (en) return true;
    }
  }
  return false;
}

async function examAudienceList(env, auth, examId) {
  const exam = await first(env, 'SELECT * FROM exams WHERE id = ?', [examId]);
  if (!exam) fail('الامتحان غير موجود', 404);
  if (auth.user.role_key === 'teacher' && exam.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الامتحان', 403);
  const rows = await examAudienceRows(env, examId);
  const ids = await audienceStudentIds(env, rows);
  return { ok: true, exam_id: examId, assignments: rows, students: ids.length };
}

async function examAudienceSave(env, request, auth, examId, body) {
  const exam = await first(env, 'SELECT * FROM exams WHERE id = ?', [examId]);
  if (!exam) fail('الامتحان غير موجود', 404);
  if (auth.user.role_key === 'teacher' && exam.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الامتحان', 403);
  const items = Array.isArray(body.assignments) ? body.assignments.slice(0, 60) : [];
  const clean = [];
  for (const it of items) {
    const type = str(it.target_type, 20);
    if (AUDIENCE_TYPES.indexOf(type) < 0) continue;
    const targetId = type === 'all' ? null : str(it.target_id, 60);
    if (type !== 'all' && !targetId) continue;
    if (type === 'grade') { const g = await first(env, 'SELECT id FROM grades WHERE id = ?', [targetId]); if (!g) fail('الصف غير موجود', 400); }
    if (type === 'course') { const c = await first(env, 'SELECT id FROM courses WHERE id = ?', [targetId]); if (!c) fail('الكورس غير موجود', 400); }
    if (type === 'teacher') { const t = await first(env, "SELECT u.id FROM users u JOIN roles ro ON ro.id = u.role_id WHERE u.id = ? AND ro.role_key = 'teacher'", [targetId]); if (!t) fail('المدرس غير موجود', 400); }
    if (type === 'student') { const s = await first(env, "SELECT u.id FROM users u JOIN roles ro ON ro.id = u.role_id WHERE u.id = ? AND ro.role_key = 'student'", [targetId]); if (!s) fail('الطالب غير موجود', 400); }
    if (!clean.some((x) => x.type === type && x.id === targetId)) clean.push({ type: type, id: targetId });
  }
  await run(env, 'DELETE FROM exam_assignments WHERE exam_id = ?', [examId]);
  const now = nowIso();
  for (const c of clean) {
    await run(env, 'INSERT INTO exam_assignments (id, exam_id, target_type, target_id, created_at) VALUES (?,?,?,?,?)', [newId('exas'), examId, c.type, c.id, now]);
  }
  await logActivity(env, request, auth.user, 'exam.audience', 'exam', examId, { count: clean.length });
  const rows = await examAudienceRows(env, examId);
  const ids = await audienceStudentIds(env, rows);
  return { ok: true, assignments: rows, students: ids.length, message: clean.length ? 'تم تحديد جمهور الامتحان' : 'لم يُحدد جمهور، والامتحان لن يظهر لأي طالب' };
}

PHASE5_ROUTES.push(
  ['GET', '/api/admin/exams/:id/audience', 'exams.view', (c) => examAudienceList(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/admin/exams/:id/audience', 'exams.manage', (c) => examAudienceSave(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['GET', '/api/teacher/exams/:id/audience', 'teacher', (c) => examAudienceList(c.env, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/teacher/exams/:id/audience', 'teacher', (c) => examAudienceSave(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)]
);
const AI_KINDS = ['workers_ai', 'openai_compatible', 'google', 'anthropic'];

async function aiProviderList(env) {
  const rows = await all(env, 'SELECT * FROM ai_providers ORDER BY priority, label');
  const states = await all(env, 'SELECT * FROM ai_provider_state');
  const st = {};
  states.forEach((s) => { st[s.provider_id] = s; });
  const now = Date.now();
  return rows.map(function (p) {
    const s = st[p.id] || null;
    const cooling = s && s.cooldown_until && new Date(s.cooldown_until).getTime() > now;
    let status = 'جاهز';
    if (!Number(p.enabled)) status = 'معطّل';
    else if (!aiProviderConfigured(env, p)) status = 'غير مهيأ';
    else if (cooling) status = 'في تبريد';
    return Object.assign({}, p, { state: s || null, status: status, cooling_until: s ? s.cooldown_until : null });
  });
}

async function aiProviderSave(env, request, auth, id, body) {
  const label = str(body.label, 120);
  const kind = str(body.kind, 30);
  if (!label) fail('اكتب اسم المزود');
  if (AI_KINDS.indexOf(kind) < 0) fail('نوع المزود غير معروف');
  const baseUrl = str(body.base_url, 300);
  const model = str(body.model, 120);
  const secretName = str(body.secret_name, 60).toUpperCase().replace(/[^A-Z0-9_]/g, '_');
  const priority = Number(body.priority) || 100;
  const enabled = body.enabled ? 1 : 0;
  const timeoutMs = Math.max(3000, Math.min(60000, Number(body.timeout_ms) || 20000));
  const dailyCap = Math.max(0, Number(body.daily_cap) || 0);
  if (baseUrl && !/^https?:\/\//i.test(baseUrl)) fail('رابط المزود يجب أن يبدأ بـ http أو https');
  const ts = nowIso();
  if (id) {
    const row = await first(env, 'SELECT * FROM ai_providers WHERE id = ?', [id]);
    if (!row) fail('المزود غير موجود', 404);
    await run(env, 'UPDATE ai_providers SET label = ?, kind = ?, base_url = ?, model = ?, secret_name = ?, priority = ?, enabled = ?, timeout_ms = ?, daily_cap = ?, updated_at = ? WHERE id = ?', [label, kind, baseUrl, model, secretName, priority, enabled, timeoutMs, dailyCap, ts, id]);
    await run(env, 'DELETE FROM ai_provider_state WHERE provider_id = ?', [id]);
  } else {
    const nid = newId('aip');
    await run(env, 'INSERT INTO ai_providers (id, label, kind, base_url, model, secret_name, priority, enabled, timeout_ms, daily_cap, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)', [nid, label, kind, baseUrl, model, secretName, priority, enabled, timeoutMs, dailyCap, ts, ts]);
  }
  await logActivity(env, request, auth.user, 'ai.provider_save', 'ai_providers', id || null, { label, kind, enabled });
  return { ok: true, message: 'تم حفظ المزود' };
}

async function aiProviderDelete(env, request, auth, id) {
  await run(env, 'DELETE FROM ai_provider_state WHERE provider_id = ?', [id]);
  await run(env, 'DELETE FROM ai_providers WHERE id = ?', [id]);
  await logActivity(env, request, auth.user, 'ai.provider_delete', 'ai_providers', id, {});
  return { ok: true, message: 'تم حذف المزود' };
}

function aiProviderConfigured(env, p) {
  if (p.kind === 'workers_ai') return !!(env && env.AI);
  return !!(p.secret_name && env && env[p.secret_name]);
}

async function aiProviderCooldown(env, providerId, minutes, message) {
  const ts = nowIso();
  const until = new Date(Date.now() + minutes * 60000).toISOString();
  const row = await first(env, 'SELECT * FROM ai_provider_state WHERE provider_id = ?', [providerId]);
  const failures = (row ? Number(row.failures) : 0) + 1;
  if (row) await run(env, 'UPDATE ai_provider_state SET failures = ?, cooldown_until = ?, last_error = ?, updated_at = ? WHERE provider_id = ?', [failures, until, str(message, 300), ts, providerId]);
  else await run(env, 'INSERT INTO ai_provider_state (provider_id, failures, cooldown_until, last_error, updated_at) VALUES (?,?,?,?,?)', [providerId, failures, until, str(message, 300), ts]);
}

async function aiProviderMarkOk(env, providerId) {
  const ts = nowIso();
  const row = await first(env, 'SELECT * FROM ai_provider_state WHERE provider_id = ?', [providerId]);
  if (row) await run(env, 'UPDATE ai_provider_state SET failures = 0, cooldown_until = NULL, last_ok_at = ?, updated_at = ? WHERE provider_id = ?', [ts, ts, providerId]);
  else await run(env, 'INSERT INTO ai_provider_state (provider_id, failures, cooldown_until, last_ok_at, updated_at) VALUES (?,?,?,?,?)', [providerId, 0, null, ts, ts]);
}

async function aiProviderCall(env, p, messages) {
  const ctrl = new AbortController();
  const timer = setTimeout(function () { ctrl.abort(); }, Number(p.timeout_ms) || 20000);
  try {
    if (p.kind === 'workers_ai') {
      if (!env.AI) return { ok: false, code: 0, error: 'Workers AI غير مربوط بهذا الحساب' };
      const out = await env.AI.run(p.model || '@cf/meta/llama-3.1-8b-instruct', { messages: messages });
      const text = out && (out.response || (out.choices && out.choices[0] && out.choices[0].message && out.choices[0].message.content));
      return text ? { ok: true, text: String(text) } : { ok: false, code: 0, error: 'رد فارغ من Workers AI' };
    }
    const key = env[p.secret_name];
    if (!key) return { ok: false, code: 401, error: 'المفتاح غير مضاف كـ Secret: ' + p.secret_name };
    let url = p.base_url;
    let headers = { 'content-type': 'application/json' };
    let payload = {};
    if (p.kind === 'openai_compatible') {
      if (!url) return { ok: false, code: 0, error: 'رابط المزود غير محدد' };
      if (!/\/chat\/completions$/.test(url)) url = url.replace(/\/+$/, '') + '/chat/completions';
      headers['authorization'] = 'Bearer ' + key;
      payload = { model: p.model, messages: messages };
    } else if (p.kind === 'google') {
      if (!url) return { ok: false, code: 0, error: 'رابط المزود غير محدد' };
      url = url.replace(/\/+$/, '') + '/models/' + encodeURIComponent(p.model || 'gemini-1.5-flash') + ':generateContent?key=' + encodeURIComponent(key);
      payload = { contents: messages.map(function (m) { return { role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }; }) };
    } else if (p.kind === 'anthropic') {
      if (!url) return { ok: false, code: 0, error: 'رابط المزود غير محدد' };
      url = url.replace(/\/+$/, '') + '/messages';
      headers['x-api-key'] = key;
      headers['anthropic-version'] = '2023-06-01';
      payload = { model: p.model, max_tokens: 800, system: messages.filter(function (m) { return m.role === 'system'; }).map(function (m) { return m.content; }).join('\n'), messages: messages.filter(function (m) { return m.role !== 'system'; }) };
    }
    const res = await fetch(url, { method: 'POST', headers: headers, body: JSON.stringify(payload), signal: ctrl.signal });
    const raw = await res.text();
    if (!res.ok) return { ok: false, code: res.status, error: 'HTTP ' + res.status + ' ' + raw.slice(0, 160) };
    let data = null;
    try { data = JSON.parse(raw); } catch (e) { return { ok: false, code: 0, error: 'رد غير صالح من المزود' }; }
    let text = '';
    if (p.kind === 'openai_compatible') text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
    else if (p.kind === 'google') text = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts && data.candidates[0].content.parts.map(function (x) { return x.text; }).join('');
    else if (p.kind === 'anthropic') text = data && data.content && data.content.map(function (x) { return x.text || ''; }).join('');
    if (!text) return { ok: false, code: 0, error: 'رد فارغ من المزود' };
    return { ok: true, text: String(text) };
  } catch (e) {
    return { ok: false, code: 0, error: e && e.name === 'AbortError' ? 'انتهى وقت الانتظار' : String(e && e.message || e) };
  } finally {
    clearTimeout(timer);
  }
}

async function aiModelAnswer(env, messages) {
  const providers = await all(env, 'SELECT * FROM ai_providers WHERE enabled = 1 ORDER BY priority, label LIMIT 8');
  const states = await all(env, 'SELECT * FROM ai_provider_state');
  const st = {};
  states.forEach((s) => { st[s.provider_id] = s; });
  const now = Date.now();
  const tried = [];
  for (const p of providers) {
    if (!aiProviderConfigured(env, p)) { tried.push({ id: p.id, label: p.label, skipped: 'غير مهيأ' }); continue; }
    const s = st[p.id];
    if (s && s.cooldown_until && new Date(s.cooldown_until).getTime() > now) { tried.push({ id: p.id, label: p.label, skipped: 'في تبريد' }); continue; }
    const r = await aiProviderCall(env, p, messages);
    if (r.ok) {
      await aiProviderMarkOk(env, p.id);
      return { ok: true, text: r.text, provider: p.label, provider_id: p.id, tried: tried };
    }
    tried.push({ id: p.id, label: p.label, error: r.error, code: r.code });
    const mins = r.code === 401 || r.code === 403 ? 720 : r.code === 429 ? 5 : 1;
    await aiProviderCooldown(env, p.id, mins, r.error);
  }
  return { ok: false, tried: tried };
}

async function aiProviderTest(env, request, auth, id) {
  const p = await first(env, 'SELECT * FROM ai_providers WHERE id = ?', [id]);
  if (!p) fail('المزود غير موجود', 404);
  if (!aiProviderConfigured(env, p)) return jsonResponse({ ok: false, error: p.kind === 'workers_ai' ? 'Workers AI غير مربوط بهذا الحساب' : 'أضف المفتاح كـ Secret باسم ' + (p.secret_name || '—') });
  const r = await aiProviderCall(env, p, [{ role: 'user', content: 'اكتب كلمة واحدة: تم' }]);
  if (r.ok) { await aiProviderMarkOk(env, p.id); return jsonResponse({ ok: true, message: 'المزود يعمل: ' + String(r.text).slice(0, 60) }); }
  await aiProviderCooldown(env, p.id, r.code === 401 || r.code === 403 ? 720 : 1, r.error);
  return jsonResponse({ ok: false, error: r.error });
}

PHASE5_ROUTES.push(
  ['GET', '/api/admin/ai/providers', 'assistant.manage', (c) => aiProviderList(c.env).then((rows) => jsonResponse({ ok: true, providers: rows }))],
  ['POST', '/api/admin/ai/providers', 'assistant.manage', (c) => aiProviderSave(c.env, c.request, c.auth, null, c.body).then(jsonResponse)],
  ['PATCH', '/api/admin/ai/providers/:id', 'assistant.manage', (c) => aiProviderSave(c.env, c.request, c.auth, c.params.id, c.body).then(jsonResponse)],
  ['DELETE', '/api/admin/ai/providers/:id', 'assistant.manage', (c) => aiProviderDelete(c.env, c.request, c.auth, c.params.id).then(jsonResponse)],
  ['POST', '/api/admin/ai/providers/:id/test', 'assistant.manage', (c) => aiProviderTest(c.env, c.request, c.auth, c.params.id)]
);
async function deleteCourseDeep(env, request, auth, id, isTeacher) {
  const c = await first(env, 'SELECT * FROM courses WHERE id = ?', [id]);
  if (!c) fail('الكورس غير موجود', 404);
  if (isTeacher && c.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الكورس', 403);
  const examIds = (await all(env, 'SELECT id FROM exams WHERE course_id = ?', [id])).map(function (x) { return x.id; });
  for (const eid of examIds) await deleteExamDeep(env, request, auth, eid, false, true);
  const lessonIds = (await all(env, 'SELECT id FROM lessons WHERE course_id = ?', [id])).map(function (x) { return x.id; });
  for (const lid of lessonIds) {
    await run(env, 'DELETE FROM lesson_media WHERE lesson_id = ?', [lid]);
    await run(env, 'DELETE FROM study_plan_items WHERE lesson_id = ?', [lid]);
    await run(env, 'UPDATE learning_recommendations SET lesson_id = NULL WHERE lesson_id = ?', [lid]);
  }
  await run(env, 'DELETE FROM lessons WHERE course_id = ?', [id]);
  await run(env, 'DELETE FROM course_enrollments WHERE course_id = ?', [id]);
  await run(env, 'DELETE FROM course_teachers WHERE course_id = ?', [id]);
  await run(env, 'DELETE FROM courses WHERE id = ?', [id]);
  await logActivity(env, request, auth.user, 'course.delete', 'course', id, { title: c.title, exams: examIds.length, lessons: lessonIds.length });
  return { ok: true, message: 'تم حذف الكورس وكل ما يتصل به', deleted_lessons: lessonIds.length, deleted_exams: examIds.length };
}

async function deleteExamDeep(env, request, auth, id, isTeacher, skipLog) {
  const e = await first(env, 'SELECT * FROM exams WHERE id = ?', [id]);
  if (!e) fail('الامتحان غير موجود', 404);
  if (isTeacher && e.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الامتحان', 403);
  const attIds = (await all(env, 'SELECT id FROM exam_attempts WHERE exam_id = ?', [id])).map(function (x) { return x.id; });
  for (const aid of attIds) await run(env, 'DELETE FROM exam_answers WHERE attempt_id = ?', [aid]);
  await run(env, 'DELETE FROM exam_results WHERE exam_id = ?', [id]);
  await run(env, 'DELETE FROM exam_attempts WHERE exam_id = ?', [id]);
  await run(env, 'DELETE FROM exam_assignments WHERE exam_id = ?', [id]);
  await run(env, 'DELETE FROM exam_questions WHERE exam_id = ?', [id]);
  await run(env, 'DELETE FROM study_plan_items WHERE exam_id = ?', [id]);
  await run(env, 'DELETE FROM exams WHERE id = ?', [id]);
  if (!skipLog) await logActivity(env, request, auth.user, 'exam.delete', 'exam', id, { title: e.title, attempts: attIds.length });
  return { ok: true, message: 'تم حذف الامتحان وكل ما يتصل به', deleted_attempts: attIds.length };
}

async function courseForEdit(env, auth, id, isTeacher) {
  const c = await first(env, 'SELECT * FROM courses WHERE id = ?', [id]);
  if (!c) fail('الكورس غير موجود', 404);
  if (isTeacher && c.teacher_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الكورس', 403);
  return { ok: true, course: c };
}

PHASE5_ROUTES.push(
  ['GET', '/api/admin/courses/:id/edit', 'courses.view', (c) => courseForEdit(c.env, c.auth, c.params.id, false).then(jsonResponse)],
  ['DELETE', '/api/admin/courses/:id', 'courses.manage', (c) => deleteCourseDeep(c.env, c.request, c.auth, c.params.id, false).then(jsonResponse)],
  ['DELETE', '/api/admin/exams/:id', 'exams.manage', (c) => deleteExamDeep(c.env, c.request, c.auth, c.params.id, false, false).then(jsonResponse)],
  ['GET', '/api/teacher/courses/:id/edit', 'teacher', (c) => courseForEdit(c.env, c.auth, c.params.id, true).then(jsonResponse)],
  ['DELETE', '/api/teacher/courses/:id', 'teacher', (c) => deleteCourseDeep(c.env, c.request, c.auth, c.params.id, true).then(jsonResponse)],
  ['DELETE', '/api/teacher/exams/:id', 'teacher', (c) => deleteExamDeep(c.env, c.request, c.auth, c.params.id, true, false).then(jsonResponse)]
);
const RESOURCE_TYPES = ['all', 'grade', 'course', 'teacher', 'student'];

function guessMediaType(url) {
  const u = String(url || '').toLowerCase();
  if (/\.(png|jpe?g|webp|gif|avif)(\?|$)/.test(u)) return 'image';
  if (/\.(mp4|webm|ogg|mov)(\?|$)/.test(u) || /youtube\.com|youtu\.be|vimeo\.com/.test(u)) return 'video';
  return 'file';
}

async function resourceTargets(env, resourceId) {
  return await all(env, 'SELECT * FROM resource_targets WHERE resource_id = ?', [resourceId]);
}

async function resourceAudienceCount(env, rows) {
  const ids = await audienceStudentIds(env, rows.map(function (r) { return { target_type: r.target_type, target_id: r.target_id }; }));
  return ids.length;
}

async function resourceList(env, auth, isTeacher) {
  let sql = 'SELECT r.*, u.full_name AS owner_name FROM resource_links r LEFT JOIN users u ON u.id = r.owner_user_id';
  const params = [];
  if (isTeacher) { sql += ' WHERE r.owner_user_id = ?'; params.push(auth.user.id); }
  sql += ' ORDER BY r.created_at DESC LIMIT 200';
  const rows = await all(env, sql, params);
  const out = [];
  for (const r of rows) {
    const tg = await resourceTargets(env, r.id);
    out.push(Object.assign({}, r, { targets: tg, students: await resourceAudienceCount(env, tg) }));
  }
  return { ok: true, files: out, count: out.length };
}

async function resourceSave(env, request, auth, id, body, isTeacher) {
  const title = str(body.title, 200);
  const url = str(body.url, 800);
  const description = str(body.description, 500);
  const mediaType = str(body.media_type, 20) || guessMediaType(url);
  if (!title) fail('اكتب عنوان الملف');
  if (!/^https?:\/\//i.test(url)) fail('أدخل رابطًا يبدأ بـ http أو https');
  if (['image', 'video', 'file'].indexOf(mediaType) < 0) fail('نوع الملف غير صحيح');
  const ts = nowIso();
  let rid = id;
  if (id) {
    const row = await first(env, 'SELECT * FROM resource_links WHERE id = ?', [id]);
    if (!row) fail('الملف غير موجود', 404);
    if (isTeacher && row.owner_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الملف', 403);
    await run(env, 'UPDATE resource_links SET title = ?, description = ?, url = ?, media_type = ?, updated_at = ? WHERE id = ?', [title, description, url, mediaType, ts, id]);
  } else {
    rid = newId('res');
    await run(env, 'INSERT INTO resource_links (id, title, description, url, media_type, owner_user_id, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)', [rid, title, description, url, mediaType, auth.user.id, ts, ts]);
  }
  const items = Array.isArray(body.targets) ? body.targets.slice(0, 60) : null;
  if (items) {
    await run(env, 'DELETE FROM resource_targets WHERE resource_id = ?', [rid]);
    for (const it of items) {
      const type = str(it.target_type, 20);
      if (RESOURCE_TYPES.indexOf(type) < 0) continue;
      const targetId = type === 'all' ? null : str(it.target_id, 60);
      if (type !== 'all' && !targetId) continue;
      if (isTeacher) {
        if (type === 'grade') continue;
        if (type === 'all') { await run(env, 'INSERT INTO resource_targets (id, resource_id, target_type, target_id, created_at) VALUES (?,?,?,?,?)', [newId('rtg'), rid, 'teacher', auth.user.id, ts]); continue; }
        if (type === 'course') {
          const c = await first(env, 'SELECT id FROM courses WHERE id = ? AND teacher_user_id = ?', [targetId, auth.user.id]);
          if (!c) fail('هذا الكورس ليس لك', 403);
        }
        if (type === 'student') {
          const s = await first(env, "SELECT e.id FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE e.student_user_id = ? AND c.teacher_user_id = ? AND e.status = 'active' LIMIT 1", [targetId, auth.user.id]);
          if (!s) fail('هذا الطالب ليس من طلابك', 403);
        }
      }
      await run(env, 'INSERT INTO resource_targets (id, resource_id, target_type, target_id, created_at) VALUES (?,?,?,?,?)', [newId('rtg'), rid, type, targetId, ts]);
    }
  }
  await logActivity(env, request, auth.user, id ? 'file.update' : 'file.create', 'resource_links', rid, { title: title, media_type: mediaType });
  const tg = await resourceTargets(env, rid);
  return { ok: true, id: rid, targets: tg, students: await resourceAudienceCount(env, tg), message: 'تم حفظ الملف' };
}

async function resourceDelete(env, request, auth, id, isTeacher) {
  const row = await first(env, 'SELECT * FROM resource_links WHERE id = ?', [id]);
  if (!row) fail('الملف غير موجود', 404);
  if (isTeacher && row.owner_user_id !== auth.user.id) fail('لا تملك صلاحية على هذا الملف', 403);
  await run(env, 'DELETE FROM resource_targets WHERE resource_id = ?', [id]);
  await run(env, 'DELETE FROM resource_links WHERE id = ?', [id]);
  await logActivity(env, request, auth.user, 'file.delete', 'resource_links', id, { title: row.title });
  return { ok: true, message: 'تم حذف الملف' };
}

async function studentFiles(env, auth) {
  const uid = auth.user.id;
  const rows = await all(env, "SELECT r.id, r.title, r.description, r.url, r.media_type, r.created_at, u.full_name AS owner_name FROM resource_links r LEFT JOIN users u ON u.id = r.owner_user_id WHERE r.id IN (SELECT t.resource_id FROM resource_targets t LEFT JOIN student_profiles sp ON sp.user_id = ? WHERE t.target_type = 'all' OR (t.target_type = 'student' AND t.target_id = ?) OR (t.target_type = 'grade' AND t.target_id = sp.grade_id) OR (t.target_type = 'course' AND EXISTS (SELECT 1 FROM course_enrollments e WHERE e.course_id = t.target_id AND e.student_user_id = ? AND e.status = 'active')) OR (t.target_type = 'teacher' AND EXISTS (SELECT 1 FROM course_enrollments e JOIN courses c ON c.id = e.course_id WHERE c.teacher_user_id = t.target_id AND e.student_user_id = ? AND e.status = 'active'))) ORDER BY r.created_at DESC LIMIT 200", [uid, uid, uid, uid]);
  return { ok: true, files: rows, count: rows.length };
}

PHASE5_ROUTES.push(
  ['GET', '/api/admin/files', 'files.view', (c) => resourceList(c.env, c.auth, false).then(jsonResponse)],
  ['POST', '/api/admin/files', 'files.manage', (c) => resourceSave(c.env, c.request, c.auth, null, c.body, false).then(jsonResponse)],
  ['PATCH', '/api/admin/files/:id', 'files.manage', (c) => resourceSave(c.env, c.request, c.auth, c.params.id, c.body, false).then(jsonResponse)],
  ['DELETE', '/api/admin/files/:id', 'files.manage', (c) => resourceDelete(c.env, c.request, c.auth, c.params.id, false).then(jsonResponse)],
  ['GET', '/api/teacher/files', 'teacher', (c) => resourceList(c.env, c.auth, true).then(jsonResponse)],
  ['POST', '/api/teacher/files', 'teacher', (c) => resourceSave(c.env, c.request, c.auth, null, c.body, true).then(jsonResponse)],
  ['PATCH', '/api/teacher/files/:id', 'teacher', (c) => resourceSave(c.env, c.request, c.auth, c.params.id, c.body, true).then(jsonResponse)],
  ['DELETE', '/api/teacher/files/:id', 'teacher', (c) => resourceDelete(c.env, c.request, c.auth, c.params.id, true).then(jsonResponse)],
  ['GET', '/api/student/files', 'student', (c) => studentFiles(c.env, c.auth).then(jsonResponse)]
);
async function searchSettings(env) {
  const rows = await all(env, "SELECT key, value FROM academy_settings WHERE key IN ('ai_search_enabled','ai_search_max_results')");
  const m = {};
  for (const r of rows) m[r.key] = r.value;
  const limits = await all(env, "SELECT role_key, limit_value, is_active FROM usage_limits WHERE limit_key = 'assistant.searches'");
  const daily = {};
  for (const l of limits) daily[l.role_key] = Number(l.limit_value) || 0;
  return {
    enabled: (m.ai_search_enabled || '0') === '1',
    configured: !!(env && env.TAVILY_API_KEY && String(env.TAVILY_API_KEY).trim()),
    max_results: Math.max(1, Math.min(5, Number(m.ai_search_max_results) || 4)),
    daily_limits: daily
  };
}

async function searchSettingsSave(env, request, auth, body) {
  const enabled = body.enabled === true || body.enabled === '1' || body.enabled === 1 ? '1' : '0';
  const maxResults = Math.max(1, Math.min(5, Number(body.max_results) || 4));
  const limitValue = Math.max(0, Math.min(200, Number(body.daily_limit) || 0));
  const ts = nowIso();
  await run(env, "INSERT INTO academy_settings (key, value, updated_at) VALUES ('ai_search_enabled', ?, ?) ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?", [enabled, ts, enabled, ts]);
  await run(env, "INSERT INTO academy_settings (key, value, updated_at) VALUES ('ai_search_max_results', ?, ?) ON CONFLICT(key) DO UPDATE SET value = ?, updated_at = ?", [String(maxResults), ts, String(maxResults), ts]);
  await run(env, "UPDATE usage_limits SET limit_value = ?, is_active = ?, updated_at = ? WHERE limit_key = 'assistant.searches'", [limitValue, limitValue > 0 ? 1 : 0, ts]);
  await logActivity(env, request, auth.user, 'ai.search_settings', 'academy_settings', null, { enabled, maxResults, limitValue });
  return { ok: true, message: 'تم حفظ إعدادات البحث', search: await searchSettings(env) };
}

async function tavilySearch(env, query, maxResults) {
  const key = env && env.TAVILY_API_KEY ? String(env.TAVILY_API_KEY).trim() : '';
  if (!key) return { ok: false, reason: 'unconfigured', results: [] };
  const q = str(query, 400);
  if (!q) return { ok: false, reason: 'empty', results: [] };
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => { try { controller.abort(); } catch (e) {} }, 8000) : null;
  try {
    const res = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: 'Bearer ' + key },
      body: JSON.stringify({ query: q, max_results: Math.max(1, Math.min(5, Number(maxResults) || 4)), search_depth: 'basic', include_answer: false, include_raw_content: false }),
      signal: controller ? controller.signal : undefined
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) return { ok: false, reason: 'http_' + res.status, results: [] };
    const data = await res.json();
    const results = (data && Array.isArray(data.results) ? data.results : []).slice(0, 5).map((r) => ({
      title: str(r.title, 200) || str(r.url, 200),
      url: str(r.url, 500),
      snippet: str(r.content, 400)
    })).filter((r) => r.url);
    return { ok: true, reason: '', results: results };
  } catch (e) {
    if (timer) clearTimeout(timer);
    return { ok: false, reason: 'network', results: [] };
  }
}

async function searchForQuestion(env, auth, question, settings) {
  const st = settings || await searchSettings(env);
  if (!st.enabled) return { used: false, note: '', sources: [], status: st };
  const usage = await usageStatusFor(env, auth.user.id, auth.user.role_key, 'assistant.searches');
  if (!usage.active) {
    return { used: false, note: 'البحث متوقف لهذه الفئة (الحد اليومي صفر)', sources: [], status: st, usage: usage };
  }
  if (usage.remaining <= 0) {
    return { used: false, note: 'تم استهلاك الحد اليومي للبحث (' + arCount(usage.limit, 'طلب') + ' لكل يوم)', sources: [], status: st, usage: usage };
  }
  if (!st.configured) return { used: false, note: 'البحث غير مهيأ (المفتاح TAVILY_API_KEY غير مضبوط)', sources: [], status: st, usage: usage };
  const sr = await tavilySearch(env, question, st.max_results);
  if (!sr.ok || !sr.results.length) {
    return { used: false, note: sr.reason === 'unconfigured' ? 'البحث غير مهيأ' : 'تعذر البحث الآن', sources: [], status: st, usage: usage };
  }
  await recordUsage(env, auth, 'assistant.searches', 1, { task: 'ask' });
  return { used: true, note: '', sources: sr.results, status: st, usage: await usageStatusFor(env, auth.user.id, auth.user.role_key, 'assistant.searches') };
}

PHASE5_ROUTES.push(
  ['GET', '/api/admin/ai/search', 'assistant.manage', (c) => searchSettings(c.env).then((d) => jsonResponse(Object.assign({ ok: true, search: d }, { search_usage: null })))],
  ['POST', '/api/admin/ai/search', 'assistant.manage', (c) => searchSettingsSave(c.env, c.request, c.auth, c.body).then(jsonResponse)]
);
const ADMIN_JS = ADMIN_JS_PART1 + ADMIN_JS_PART2A + ADMIN_JS_PART2B + ADMIN_JS_PART3 + ADMIN_JS_PART4 + ADMIN_JS_PART5 + ADMIN_JS_PART6;
const PANEL_JS = PANEL_JS_1 + PANEL_JS_2 + PANEL_JS_3 + PANEL_JS_4 + PANEL_JS_5 + PANEL_JS_6;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      if (url.pathname === '/health') return withSecurityHeaders(await healthCheck(env));
      const auth = await getAuth(request, env);
      if (url.pathname.startsWith('/api/')) {
        return withSecurityHeaders(await handleApi(request, env, url, auth));
      }
      return withSecurityHeaders(await handlePage(request, env, url, auth));
    } catch (e) {
      if (e && !(e instanceof HttpError) && typeof e.status === 'number' && e.status >= 400 && e.status < 500) {
        if (url.pathname.startsWith('/api/')) return jsonResponse({ ok: false, error: e.message }, e.status);
        return htmlResponse(renderErrorPage('تعذر تنفيذ الطلب', e.message), e.status);
      }
      if (e instanceof HttpError) {
        if (url.pathname.startsWith('/api/')) return jsonResponse({ ok: false, error: e.message }, e.status);
        return htmlResponse(renderErrorPage('تعذر تنفيذ الطلب', e.message), e.status);
      }
      console.error('unhandled', e && e.stack ? e.stack : String(e));
      if (url.pathname.startsWith('/api/')) return jsonResponse({ ok: false, error: 'حدث خطأ غير متوقع. حاول مرة أخرى' }, 500);
      return htmlResponse(renderErrorPage('حدث خطأ غير متوقع', 'حاول تحديث الصفحة أو العودة للرئيسية'), 500);
    }
  }
};
