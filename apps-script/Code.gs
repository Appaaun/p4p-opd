/**
 * ระบบกรอก P4P: ส่วนหลังบ้าน (Google Apps Script ที่ผูกกับ Google Sheet)
 * วางไฟล์นี้ทั้งไฟล์ใน ส่วนขยาย > Apps Script แล้ว Deploy เป็นเว็บแอป (ดู README.md)
 * สิทธิ์ทุกอย่างตรวจที่นี่ ไม่ได้อาศัยการซ่อนปุ่มในหน้าเว็บ
 */
var SHEETS = {
  users: { name: 'ผู้ใช้', head: ['id', 'username', 'name', 'pos', 'g', 'role', 'active', 'p4p', 'salt', 'hash', 'must', 'ver'] },
  data: { name: 'ข้อมูล', head: ['key', 'status', 'rec', 'ver', 'by', 'at', 'note'] },
  conf: { name: 'ตั้งค่า', head: ['key', 'json'] },
  log: { name: 'บันทึก', head: ['at', 'username', 'action', 'detail'] }
};
var RECALLED = 'ดึงกลับมาแก้';
var SESSION_HOURS = 12, MAX_FAIL = 5, LOCK_SECONDS = 900, HASH_ROUNDS = 300, MIN_PW = 8, GROUPS = 12;

/* ---------- เมนูใน Google Sheet ---------- */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('P4P').addItem('สร้างหรือรีเซ็ตแอดมิน', 'createAdmin').addToUi();
}
function setup() {
  Object.keys(SHEETS).forEach(sheet_);
  secret_('PEPPER'); secret_('TOKEN');
}
function createAdmin() {
  var ui = SpreadsheetApp.getUi();
  setup();
  var a = ui.prompt('ชื่อผู้ใช้ของแอดมิน', 'ตัวอักษรไทย อังกฤษ หรือตัวเลข ไม่เว้นวรรค', ui.ButtonSet.OK_CANCEL);
  if (a.getSelectedButton() !== ui.Button.OK) return;
  var name = '', username = normUser_(a.getResponseText());
  try {
    if (!userRow_('username', username)) {
      var b = ui.prompt('ชื่อ-สกุลของแอดมิน', ui.ButtonSet.OK_CANCEL);
      if (b.getSelectedButton() !== ui.Button.OK) return;
      name = b.getResponseText();
    }
    var pw = makeAdmin_(username, name);
    ui.alert('รหัสผ่านชั่วคราว', 'ชื่อผู้ใช้: ' + username + '\nรหัสผ่าน: ' + pw + '\n\nจดไว้ก่อนปิด ระบบจะให้ตั้งรหัสใหม่ตอนเข้าครั้งแรก', ui.ButtonSet.OK);
  } catch (e) { ui.alert(e.pub ? e.message : 'ทำไม่สำเร็จ: ' + e.message); }
}
function makeAdmin_(username, name) {
  return locked_(function () {
    checkUsername_(username);
    var u = userRow_('username', username), pw = tempPw_();
    if (!u) u = { id: newId_(), username: username, name: text_(name, 80, true), pos: '', g: '3', p4p: 'n', ver: '0' };
    u.role = 'admin'; u.active = 'y';
    setPw_(u, pw, true);
    write_('users', u);
    log_('ระบบ', 'ตั้งแอดมิน', username);
    return pw;
  });
}

/* ---------- ทางเข้า ---------- */
function doGet() { return out_({ ok: true, app: 'p4p' }); }
function doPost(e) {
  try {
    var q = JSON.parse(e.postData.contents), a = String(q.action || '');
    if (a === 'login') return out_(login_(q));
    if (!Object.prototype.hasOwnProperty.call(ACTIONS, a)) throw fail_('ไม่รู้จักคำสั่ง', 'bad');
    var def = ACTIONS[a], me = auth_(q.token);
    if (me.must === 'y' && a !== 'changePw') throw fail_('ต้องตั้งรหัสผ่านใหม่ก่อน', 'must');
    if (def.admin && me.role !== 'admin') throw fail_('เฉพาะแอดมิน', 'denied');
    var r = def.write ? locked_(function () { return def.run(auth_(q.token), q); }) : def.run(me, q);
    r.ok = true;
    return out_(r);
  } catch (err) {
    if (!err.pub) { console.error(err && err.stack || err); return out_({ ok: false, code: 'error', err: 'ระบบขัดข้อง ลองใหม่อีกครั้ง' }); }
    return out_({ ok: false, code: err.code, err: err.message, data: err.data });
  }
}
var ACTIONS = {
  boot: { run: boot_ }, month: { run: month_ },
  changePw: { write: true, run: changePw_ },
  save: { write: true, run: save_ }, submit: { write: true, run: submit_ }, recall: { write: true, run: recall_ },
  review: { write: true, admin: true, run: review_ },
  userSave: { write: true, admin: true, run: userSave_ }, userReset: { write: true, admin: true, run: userReset_ },
  confSave: { write: true, admin: true, run: confSave_ }, logs: { run: logs_ }
};

/* ---------- เข้าสู่ระบบ ---------- */
function login_(q) {
  var username = normUser_(q.username), pw = String(q.password || '');
  guard_(username);
  var u = userRow_('username', username);
  var h = hash_(pw, u ? u.salt : 's:none');
  if (!u || u.active !== 'y' || !same_(h, u.hash)) { miss_(username); throw fail_('ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง', 'login'); }
  cache_().remove(failKey_(username));
  return { ok: true, token: token_(u), me: pub_(u) };
}
function changePw_(me, q) {
  guard_(me.username);
  if (!same_(hash_(String(q.old || ''), me.salt), me.hash)) { miss_(me.username); throw fail_('รหัสผ่านเดิมไม่ถูกต้อง', 'bad'); }
  var pw = String(q.pw || '');
  if (pw.length < MIN_PW || pw.length > 100) throw fail_('รหัสผ่านใหม่ต้องมีอย่างน้อย ' + MIN_PW + ' ตัว', 'bad');
  if (pw === String(q.old) || pw.toLowerCase() === me.username) throw fail_('รหัสผ่านใหม่ต้องไม่ซ้ำรหัสเดิมหรือชื่อผู้ใช้', 'bad');
  setPw_(me, pw, false);
  write_('users', me);
  log_(me.username, 'เปลี่ยนรหัสผ่าน', '');
  return { token: token_(me), me: pub_(me) };
}
function auth_(t) {
  var p = String(t || '').split('.'), o = null;
  if (p.length === 2 && same_(sign_(p[0]), p[1])) {
    try { o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p[0])).getDataAsString()); } catch (e) { o = null; }
  }
  var u = o && o.e > Date.now() ? userRow_('id', o.i) : null;
  if (!u || u.active !== 'y' || Number(u.ver) !== o.v) throw fail_('หมดเวลา กรุณาเข้าสู่ระบบใหม่', 'auth');
  return u;
}
function token_(u) {
  var b = Utilities.base64EncodeWebSafe(JSON.stringify({ i: u.id, v: Number(u.ver), e: Date.now() + SESSION_HOURS * 3600000 }));
  return b + '.' + sign_(b);
}
function sign_(s) { return hex_(Utilities.computeHmacSha256Signature(bytes_(s), bytes_(secret_('TOKEN')))); }
function hash_(pw, salt) {
  var k = bytes_(secret_('PEPPER')), h = bytes_(salt + '|' + pw);
  for (var i = 0; i < HASH_ROUNDS; i++) h = Utilities.computeHmacSha256Signature(h, k);
  return 'h:' + hex_(h);
}
function setPw_(u, pw, must) {
  u.salt = 's:' + Utilities.getUuid();
  u.hash = hash_(pw, u.salt);
  u.must = must ? 'y' : 'n';
  u.ver = String(Number(u.ver || 0) + 1);
}
function tempPw_() {
  var abc = 'abcdefghjkmnpqrstuvwxyz23456789AB'.slice(0, 32);
  var b = Utilities.computeHmacSha256Signature(bytes_(Utilities.getUuid() + Utilities.getUuid()), bytes_(secret_('PEPPER')));
  return b.slice(0, 10).map(function (x) { return abc.charAt((x + 256) % 32); }).join('');
}
function failKey_(u) { return 'f' + hex_(Utilities.computeHmacSha256Signature(bytes_(u), bytes_('fail'))).slice(0, 40); }
function guard_(u) { if (Number(cache_().get(failKey_(u)) || 0) >= MAX_FAIL) throw fail_('ใส่รหัสผิดหลายครั้ง รอ 15 นาทีแล้วลองใหม่', 'wait'); }
function miss_(u) { var k = failKey_(u); cache_().put(k, String(Number(cache_().get(k) || 0) + 1), LOCK_SECONDS); }
function cache_() { return CacheService.getScriptCache(); }

/* ---------- อ่านข้อมูล ---------- */
function boot_(me) {
  var us = rows_('users').map(pub_);
  return { me: pub_(me), users: me.role === 'admin' ? us : us.filter(function (u) { return u.id === me.id; }), set: conf_('set', {}), acts: conf_('acts', { ov: {}, add: [] }) };
}
function month_(me, q) {
  var k = ym_(q.ym), p = k.split('-').map(Number);
  var prev = p[1] === 1 ? (p[0] - 1) + '-12' : p[0] + '-' + ('0' + (p[1] - 1)).slice(-2);
  var recs = rows_('data').filter(function (r) {
    var x = r.key.split('|');
    return (x[1] === k || x[1] === prev) && (me.role === 'admin' || x[0] === me.id);
  }).map(rec_);
  var pay = conf_('pay|' + k, null);
  if (pay && me.role !== 'admin') { // เจ้าหน้าที่เห็นเฉพาะเงินของตัวเอง
    var own = {};
    if (pay.adm[me.id]) own[me.id] = pay.adm[me.id];
    pay = { rate: pay.rate, adm: own };
  }
  return { recs: recs, pay: pay };
}
// เจ้าหน้าที่เห็นเฉพาะรายการที่ตัวเองทำ หรือที่คนอื่นทำกับข้อมูลของตัวเอง (detail ขึ้นต้นด้วยชื่อผู้ใช้ ซึ่งไม่มีเว้นวรรค)
var ABOUT_USER = ['แก้งาน', 'ส่งตรวจ', 'ดึงกลับมาแก้', 'รับรอง', 'ส่งกลับแก้', 'เพิ่มผู้ใช้', 'แก้ผู้ใช้', 'รีเซ็ตรหัสผ่าน'];
function logs_(me) { return { logs: rows_('log').filter(function (r) {
  return me.role === 'admin' || (r.username === me.username && r.action !== 'ตั้งแอดมิน') || (ABOUT_USER.indexOf(r.action) >= 0 && r.detail.split(' ')[0] === me.username);
}).slice(-200).reverse().map(function (r) { return [r.at, r.username, r.action, r.detail]; }) }; }
function pub_(u) { return { id: u.id, username: u.username, name: u.name, pos: u.pos, g: Number(u.g), role: u.role, active: u.active === 'y', p4p: u.p4p === 'y', must: u.must === 'y' }; }
function rec_(r) { return { key: r.key, rec: JSON.parse(r.rec), meta: { status: r.status, ver: Number(r.ver), by: r.by, at: r.at, note: r.note } }; }

/* ---------- บันทึกงาน และส่งตรวจ ---------- */
function target_(me, q) {
  var id = String(q.pid || ''), k = ym_(q.ym);
  if (me.id !== id && me.role !== 'admin') throw fail_('แก้ข้อมูลของคนอื่นไม่ได้', 'denied');
  var u = userRow_('id', id);
  if (!u || u.p4p !== 'y' || u.active !== 'y') throw fail_('บัญชีนี้ไม่ได้ตั้งให้กรอก P4P', 'denied');
  var key = id + '|' + k;
  return { user: u, ym: k, key: key, row: rows_('data').filter(function (r) { return r.key === key; })[0] };
}
function version_(t, q) {
  if ((t.row ? Number(t.row.ver) : 0) !== Number(q.ver || 0)) throw fail_('มีการแก้จากเครื่องอื่น', 'conflict', t.row ? rec_(t.row) : { key: t.key, rec: { c: {}, st: {}, mt: [] }, meta: { status: 'draft', ver: 0 } });
}
function put_(me, t, ch) {
  var r = t.row || { key: t.key, status: 'draft', rec: '{"c":{},"st":{},"mt":[]}', ver: '0', note: '' };
  Object.keys(ch).forEach(function (x) { r[x] = ch[x]; });
  r.ver = String(Number(r.ver) + 1); r.by = me.name; r.at = stamp_();
  write_('data', r);
  return { meta: rec_(r).meta };
}
function open_(t) { if (t.row && (t.row.status === 'submitted' || t.row.status === 'approved')) throw fail_('ส่งตรวจแล้ว แก้ไม่ได้', 'locked', rec_(t.row)); }
function save_(me, q) {
  var t = target_(me, q);
  open_(t); version_(t, q);
  var s = JSON.stringify(cleanRec_(q.rec, t.ym));
  if (s.length > 45000) throw fail_('ข้อมูลเดือนนี้ใหญ่เกินไป', 'bad');
  // จดว่าแก้ช่องไหนจากเท่าไรเป็นเท่าไร เมื่อคนอื่นแก้ให้ หรือแก้หลังถูกส่งกลับหรือดึงกลับ
  if (me.id !== t.user.id || (t.row && (t.row.status === 'returned' || t.row.note === RECALLED))) {
    var d = diff_(t.row ? JSON.parse(t.row.rec) : { c: {}, st: {} }, JSON.parse(s));
    if (d) log_(me.username, 'แก้งาน', t.user.username + ' ' + t.ym + ' ' + d);
  }
  return put_(me, t, { rec: s });
}
function submit_(me, q) {
  var t = target_(me, q);
  open_(t); version_(t, q);
  if (!t.row || !Object.keys(JSON.parse(t.row.rec).c).length) throw fail_('ยังไม่ได้ลงงานเดือนนี้', 'bad');
  log_(me.username, 'ส่งตรวจ', t.user.username + ' ' + t.ym);
  return put_(me, t, { status: 'submitted', note: '' });
}
function recall_(me, q) {
  var t = target_(me, q);
  if (!t.row || t.row.status !== 'submitted') throw fail_('ดึงกลับได้เฉพาะที่ส่งตรวจและยังไม่รับรอง', 'bad');
  log_(me.username, 'ดึงกลับมาแก้', t.user.username + ' ' + t.ym);
  return put_(me, t, { status: 'draft', note: RECALLED });
}
function review_(me, q) {
  var t = target_(me, q), ok = q.result === 'approve';
  if (!t.row) throw fail_('ยังไม่มีข้อมูล', 'bad');
  version_(t, q);
  if (ok) {
    if (t.row.status !== 'submitted') throw fail_('รับรองได้เฉพาะที่ส่งตรวจแล้ว', 'bad');
    if (t.user.id === me.id) throw fail_('รับรองงานของตัวเองไม่ได้ ต้องให้แอดมินอีกคน', 'denied');
  } else if (t.row.status !== 'submitted' && t.row.status !== 'approved') throw fail_('รายการนี้ยังไม่ได้ส่งตรวจ', 'bad');
  var note = ok ? '' : text_(q.note, 300, false);
  log_(me.username, ok ? 'รับรอง' : 'ส่งกลับแก้', t.user.username + ' ' + t.ym + (note ? ' ' + note : ''));
  return put_(me, t, { status: ok ? 'approved' : 'returned', note: note });
}
function diff_(a, b) {
  var o = [];
  var cmp = function (x, y, label) { Object.keys(Object.assign({}, x, y)).forEach(function (d) { if (x[d] !== y[d]) o.push(label + ' วันที่ ' + d + ': ' + (x[d] || 0) + ' > ' + (y[d] || 0)); }); };
  Object.keys(Object.assign({}, a.c, b.c)).forEach(function (id) { cmp(a.c[id] || {}, b.c[id] || {}, '[' + id + ']'); });
  if (JSON.stringify(a.st) !== JSON.stringify(b.st)) o.push('แก้วันลา/วันหยุด');
  return o.length > 30 ? o.slice(0, 30).join(', ') + ' และอีก ' + (o.length - 30) + ' ช่อง' : o.join(', ');
}
function cleanRec_(x, k) {
  var p = k.split('-').map(Number), D = new Date(p[0], p[1], 0).getDate(), o = { c: {}, st: {}, mt: [] };
  x = x && typeof x === 'object' ? x : {};
  var day = function (d) { return /^\d{1,2}$/.test(d) && +d >= 1 && +d <= D; };
  Object.keys(x.c || {}).slice(0, 400).forEach(function (id) {
    if (!/^[rx][a-z0-9]{1,20}$/.test(id)) return;
    var m = {};
    Object.keys(x.c[id] || {}).forEach(function (d) { var v = Number(x.c[id][d]); if (day(d) && v > 0 && v <= 9999) m[+d] = Math.round(v * 100) / 100; });
    if (Object.keys(m).length) o.c[id] = m;
  });
  Object.keys(x.st || {}).forEach(function (d) { if (day(d) && /^[wlvo]$/.test(x.st[d])) o.st[+d] = x.st[d]; });
  (Array.isArray(x.mt) ? x.mt : []).slice(0, 60).forEach(function (t) {
    if (!t || !day(String(t.d))) return;
    var hm = function (s) { return /^\d\d:\d\d$/.test(s || '') ? s : ''; };
    o.mt.push({ d: +t.d, t: String(t.t || '').slice(0, 200), a: hm(t.a), b: hm(t.b) });
  });
  return o;
}

/* ---------- แอดมิน ---------- */
function userSave_(me, q) {
  var x = q.user || {}, u = x.id ? userRow_('id', String(x.id)) : null, pw = null, isNew = !x.id;
  if (x.id && !u) throw fail_('ไม่พบผู้ใช้', 'bad');
  if (isNew) {
    var username = normUser_(x.username);
    checkUsername_(username);
    if (userRow_('username', username)) throw fail_('มีชื่อผู้ใช้นี้แล้ว', 'bad');
    u = { id: newId_(), username: username, ver: '0' };
  }
  var role = x.role === 'admin' ? 'admin' : 'staff', active = isNew || x.active ? 'y' : 'n';
  if (!isNew && u.role === 'admin' && u.active === 'y' && (role !== 'admin' || active !== 'y')) {
    if (u.id === me.id) throw fail_('ถอนสิทธิ์หรือระงับบัญชีตัวเองไม่ได้', 'denied');
    if (rows_('users').filter(function (r) { return r.role === 'admin' && r.active === 'y'; }).length < 2) throw fail_('ต้องมีแอดมินอย่างน้อย 1 คน', 'denied');
  }
  if (!isNew && (u.active !== active || u.role !== role)) u.ver = String(Number(u.ver) + 1);
  var g = Number(x.g);
  if (!(g >= 0 && g < GROUPS && Math.floor(g) === g)) throw fail_('เลือกกลุ่มตำแหน่ง', 'bad');
  u.name = text_(x.name, 80, true); u.pos = text_(x.pos, 80, false); u.g = String(g);
  u.role = role; u.active = active; u.p4p = x.p4p ? 'y' : 'n';
  if (isNew) { pw = tempPw_(); setPw_(u, pw, true); }
  write_('users', u);
  log_(me.username, isNew ? 'เพิ่มผู้ใช้' : 'แก้ผู้ใช้', u.username + ' ' + role + (active === 'y' ? '' : ' ระงับ'));
  return { user: pub_(u), temp: pw };
}
function userReset_(me, q) {
  var u = userRow_('id', String(q.id || ''));
  if (!u) throw fail_('ไม่พบผู้ใช้', 'bad');
  if (u.id === me.id) throw fail_('เปลี่ยนรหัสของตัวเองในหน้าบัญชี', 'bad');
  var pw = tempPw_();
  setPw_(u, pw, true);
  write_('users', u);
  cache_().remove(failKey_(u.username));
  log_(me.username, 'รีเซ็ตรหัสผ่าน', u.username);
  return { user: pub_(u), temp: pw };
}
function confSave_(me, q) {
  var d = q.data || {}, key = q.key, o;
  if (key === 'set') {
    o = { hol: (Array.isArray(d.hol) ? d.hol : []).filter(function (h) { return /^\d{4}-\d\d-\d\d$/.test(h); }).slice(0, 300) };
    ['hosp', 'group', 'unit', 'head'].forEach(function (f) { o[f] = String(d[f] || '').slice(0, 100); });
  } else if (key === 'acts') {
    o = { ov: {}, add: [] };
    Object.keys(d.ov || {}).forEach(function (id) { if (/^r[a-z0-9]{1,20}$/.test(id)) o.ov[id] = act_(d.ov[id]); });
    (Array.isArray(d.add) ? d.add : []).slice(0, 100).forEach(function (a) {
      if (!a || !/^x[a-z0-9]{1,20}$/.test(a.id)) return;
      var b = act_(a); b.id = a.id; b.s = 'X'; b.g = ''; b.n = String(a.n || '').slice(0, 150) || 'กิจกรรมใหม่'; o.add.push(b);
    });
  } else if (key === 'pay') {
    key = 'pay|' + ym_(q.ym); o = { rate: num_(d.rate), adm: {} };
    Object.keys(d.adm || {}).forEach(function (id) { if (/^u[a-z0-9]+$/.test(id)) o.adm[id] = num_(d.adm[id]); });
  } else throw fail_('ไม่รู้จักการตั้งค่า', 'bad');
  var s = JSON.stringify(o);
  if (s.length > 45000) throw fail_('การตั้งค่าใหญ่เกินไป', 'bad');
  var r = rows_('conf').filter(function (x) { return x.key === key; })[0] || { key: key };
  r.json = s; write_('conf', r);
  log_(me.username, 'แก้การตั้งค่า', key);
  return {};
}
function act_(a) {
  var o = {};
  if (/^(time|min|flat|day)$/.test(a.k)) o.k = a.k;
  ['t', 'w', 'p'].forEach(function (f) { if (a[f] !== undefined) { var v = Number(a[f]); o[f] = v >= 0 && v <= 10000 ? v : 0; } });
  if (a.u !== undefined) o.u = String(a.u).slice(0, 40);
  return o;
}
function num_(x) { var s = String(x === undefined || x === null ? '' : x).trim(); return s !== '' && Number(s) >= 0 && isFinite(Number(s)) ? s : ''; }
function conf_(key, dflt) { var r = rows_('conf').filter(function (x) { return x.key === key; })[0]; return r ? JSON.parse(r.json) : dflt; }

/* ---------- ชีต ---------- */
function sheet_(t) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), d = SHEETS[t], s = ss.getSheetByName(d.name);
  if (!s) {
    s = ss.insertSheet(d.name);
    s.getRange(1, 1, 1, d.head.length).setNumberFormat('@').setValues([d.head]);
    s.setFrozenRows(1);
  }
  return s;
}
function rows_(t) {
  var s = sheet_(t), h = SHEETS[t].head, n = s.getLastRow();
  if (n < 2) return [];
  return s.getRange(2, 1, n - 1, h.length).getValues().map(function (v, i) {
    var o = { _r: i + 2 };
    h.forEach(function (k, j) { o[k] = String(v[j]); });
    return o;
  });
}
function write_(t, o) {
  var s = sheet_(t), h = SHEETS[t].head, r = o._r || s.getLastRow() + 1;
  if (r > s.getMaxRows()) s.insertRowsAfter(s.getMaxRows(), 200);
  // ตั้งเป็นข้อความก่อนเขียน กันไม่ให้ชีตแปลงเป็นวันที่ ตัวเลข หรือสูตร
  s.getRange(r, 1, 1, h.length).setNumberFormat('@').setValues([h.map(function (k) { return cell_(o[k]); })]);
  o._r = r;
}
function cell_(v) { v = String(v === undefined || v === null ? '' : v); return /^[=+\-@]/.test(v) ? ' ' + v : v; }
function userRow_(f, v) { return rows_('users').filter(function (u) { return u[f] === v; })[0] || null; }
function log_(u, a, d) { write_('log', { at: stamp_(), username: u, action: a, detail: d }); }
function locked_(fn) {
  var l = LockService.getScriptLock();
  if (!l.tryLock(20000)) throw fail_('มีคนกำลังบันทึกพร้อมกัน ลองใหม่อีกครั้ง', 'busy');
  try { var r = fn(); SpreadsheetApp.flush(); return r; } finally { l.releaseLock(); }
}

/* ---------- ตัวช่วย ---------- */
function fail_(m, code, data) { var e = new Error(m); e.pub = true; e.code = code; e.data = data; return e; }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function bytes_(s) { return Utilities.newBlob(String(s)).getBytes(); }
function hex_(b) { return b.map(function (x) { return ('0' + ((x + 256) % 256).toString(16)).slice(-2); }).join(''); }
function same_(a, b) {
  a = String(a); b = String(b);
  var d = a.length ^ b.length;
  for (var i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ (b.charCodeAt(i) || 0);
  return d === 0;
}
function secret_(n) {
  var p = PropertiesService.getScriptProperties(), v = p.getProperty(n);
  if (!v) { v = Utilities.getUuid() + Utilities.getUuid(); p.setProperty(n, v); }
  return v;
}
function newId_() { return 'u' + Utilities.getUuid().replace(/-/g, '').slice(0, 12); }
function stamp_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', "dd/MM/yyyy HH:mm 'น.'"); }
function ym_(s) { s = String(s || ''); if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(s)) throw fail_('เดือนไม่ถูกต้อง', 'bad'); return s; }
function normUser_(s) { return String(s || '').normalize('NFC').trim().toLowerCase(); }
function checkUsername_(s) { if (!/^[a-z0-9ก-๙][a-z0-9ก-๙._-]{1,29}$/.test(s)) throw fail_('ชื่อผู้ใช้ใช้อักษรไทย อังกฤษ ตัวเลข 2 ถึง 30 ตัว ไม่เว้นวรรค', 'bad'); }
function text_(s, n, need) { s = String(s || '').replace(/\s+/g, ' ').trim().slice(0, n); if (need && !s) throw fail_('กรอกข้อมูลให้ครบ', 'bad'); return s; }
