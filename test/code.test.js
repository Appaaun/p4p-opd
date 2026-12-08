const test = require('node:test'), assert = require('node:assert'), gas = require('./gas');
const ym = '2026-12', rec = { c: { r136: { 1: 40 } }, st: { 2: 'l' }, mt: [] };
function ready() {
  const g = gas(), tmp = g.ctx.makeAdmin_('หัวหน้า', 'หัวหน้า ทดสอบ');
  const login = (username, password) => g.call('login', { username, password });
  const first = (u, p, n) => g.call('changePw', { token: login(u, p).token, old: p, pw: n }).token;
  const A = first('หัวหน้า', tmp, 'adminpass1');
  const add = (username, x = {}) => g.call('userSave', { token: A, user: { username, name: username + ' ทดสอบ', pos: 'พยาบาล', g: 3, p4p: true, ...x } });
  const a = add('somchai'), b = add('somsri');
  return { g, login, first, A, add, a, b, s: first('somchai', a.temp, 'staffpass1'), t: first('somsri', b.temp, 'staffpass2') };
}
test('รหัสชั่วคราวต้องเปลี่ยนก่อนใช้', () => {
  const g = gas(), p = g.ctx.makeAdmin_('boss', 'Boss'), l = g.call('login', { username: 'BOSS ', password: p });
  assert.ok(l.ok && l.me.must);
  assert.equal(g.call('boot', { token: l.token }).code, 'must');
  assert.equal(g.call('changePw', { token: l.token, old: p, pw: 'short' }).ok, false);
  const n = g.call('changePw', { token: l.token, old: p, pw: 'longenough1' });
  assert.ok(g.call('boot', { token: n.token }).ok);
  assert.equal(g.call('boot', { token: l.token }).code, 'auth', 'token เดิมใช้ไม่ได้หลังเปลี่ยนรหัส');
});
test('token ปลอมหรือถูกแก้ใช้ไม่ได้', () => {
  const x = ready(), [b, sig] = x.s.split('.'), o = JSON.parse(Buffer.from(b, 'base64url'));
  const admin = x.g.call('boot', { token: x.A }).me.id;
  const forged = Buffer.from(JSON.stringify({ ...o, i: admin })).toString('base64url') + '.' + sig;
  for (const t of [forged, '', 'a.b', null, b + '.']) assert.equal(x.g.call('boot', { token: t }).code, 'auth');
});
test('ผิด 5 ครั้งถูกพัก แม้ใส่รหัสถูก', () => {
  const x = ready();
  for (let i = 0; i < 5; i++) assert.equal(x.login('somchai', 'bad').code, 'login');
  assert.equal(x.login('somchai', 'staffpass1').code, 'wait');
  assert.equal(x.login('nobody', 'x').code, 'login');
});
test('เจ้าหน้าที่เห็นและแก้ได้เฉพาะของตัวเอง', () => {
  const x = ready();
  assert.ok(x.g.call('save', { token: x.s, pid: x.a.user.id, ym, ver: 0, rec }).ok);
  assert.equal(x.g.call('save', { token: x.t, pid: x.a.user.id, ym, ver: 1, rec }).code, 'denied');
  assert.equal(x.g.call('submit', { token: x.t, pid: x.a.user.id, ym, ver: 1 }).code, 'denied');
  assert.equal(x.g.call('month', { token: x.t, ym }).recs.length, 0);
  assert.equal(x.g.call('month', { token: x.A, ym }).recs.length, 1);
  assert.equal(x.g.call('boot', { token: x.t }).users.length, 1);
  assert.ok(!/hash|salt/.test(JSON.stringify(x.g.call('boot', { token: x.A }))));
});
test('คำสั่งแอดมินใช้ได้เฉพาะแอดมิน', () => {
  const x = ready();
  for (const a of ['review', 'userSave', 'userReset', 'confSave']) assert.equal(x.g.call(a, { token: x.s, pid: x.a.user.id, ym, id: x.b.user.id, user: { id: x.a.user.id, name: 'x', g: 3, role: 'admin' }, key: 'set' }).code, 'denied', a);
  for (const a of ['constructor', '__proto__', 'toString', 'makeAdmin_']) assert.equal(x.g.call(a, { token: x.A }).code, 'bad');
});
test('ส่งตรวจ ล็อก ส่งกลับ รับรอง', () => {
  const x = ready(), p = { pid: x.a.user.id, ym };
  let v = x.g.call('save', { token: x.s, ...p, ver: 0, rec }).meta.ver;
  v = x.g.call('submit', { token: x.s, ...p, ver: v }).meta.ver;
  assert.equal(x.g.call('save', { token: x.s, ...p, ver: v, rec }).code, 'locked');
  assert.equal(x.g.call('save', { token: x.A, ...p, ver: v, rec }).code, 'locked');
  let r = x.g.call('review', { token: x.A, ...p, ver: v, result: 'return', note: '=แก้วันที่ 1' });
  assert.equal(r.meta.status, 'returned');
  v = x.g.call('save', { token: x.s, ...p, ver: r.meta.ver, rec }).meta.ver;
  v = x.g.call('submit', { token: x.s, ...p, ver: v }).meta.ver;
  r = x.g.call('review', { token: x.A, ...p, ver: v, result: 'approve' });
  assert.equal(r.meta.status, 'approved');
  assert.equal(x.g.call('recall', { token: x.s, ...p }).ok, false);
});
test('แอดมินรับรองงานตัวเองไม่ได้', () => {
  const x = ready(), me = x.g.call('boot', { token: x.A }).me, p = { pid: me.id, ym };
  x.g.call('userSave', { token: x.A, user: { ...me, p4p: true } });
  let v = x.g.call('save', { token: x.A, ...p, ver: 0, rec }).meta.ver;
  v = x.g.call('submit', { token: x.A, ...p, ver: v }).meta.ver;
  assert.equal(x.g.call('review', { token: x.A, ...p, ver: v, result: 'approve' }).code, 'denied');
});
test('บันทึกชนกันไม่ทับของเดิม', () => {
  const x = ready(), p = { token: x.s, pid: x.a.user.id, ym };
  x.g.call('save', { ...p, ver: 0, rec });
  const c = x.g.call('save', { ...p, ver: 0, rec: { c: {} } });
  assert.equal(c.code, 'conflict');
  assert.equal(c.data.rec.c.r136[1], 40);
});
test('ตัดข้อมูลแปลกปลอม', () => {
  const x = ready(), p = { token: x.s, pid: x.a.user.id, ym };
  x.g.call('save', { ...p, ver: 0, rec: { c: { r1: { 1: -5, 2: 1e9, 40: 1, 3: '7' }, '<img>': { 1: 1 } }, st: { 1: 'zz' }, mt: [{ d: 1, t: 'ก', a: '<b>' }] } });
  assert.deepEqual(x.g.call('month', { ...p }).recs[0].rec, { c: { r1: { 3: 7 } }, st: {}, mt: [{ d: 1, t: 'ก', a: '', b: '' }] });
  assert.equal(x.g.call('save', { ...p, ym: '2026-13', ver: 0, rec }).code, 'bad');
});
test('ระงับบัญชีและรีเซ็ตรหัสแล้ว session เดิมหลุด', () => {
  const x = ready(), r = x.g.call('userReset', { token: x.A, id: x.a.user.id });
  assert.equal(x.g.call('boot', { token: x.s }).code, 'auth');
  assert.ok(x.login('somchai', r.temp).me.must);
  x.g.call('userSave', { token: x.A, user: { ...x.b.user, active: false } });
  assert.equal(x.g.call('boot', { token: x.t }).code, 'auth');
  assert.equal(x.login('somsri', 'staffpass2').code, 'login');
});
test('แอดมินคนสุดท้ายถอนตัวเองไม่ได้ ชื่อผู้ใช้ซ้ำไม่ได้', () => {
  const x = ready(), me = x.g.call('boot', { token: x.A }).me;
  assert.equal(x.g.call('userSave', { token: x.A, user: { ...me, role: 'staff' } }).code, 'denied');
  assert.equal(x.g.call('userSave', { token: x.A, user: { ...me, active: false } }).code, 'denied');
  assert.equal(x.add('SomChai').ok, false);
  assert.equal(x.add('a b').ok, false);
  assert.ok(x.add('นิตยา', { name: '=HYPERLINK("x")' }).ok, 'ชื่อที่ขึ้นต้นด้วย = ต้องไม่กลายเป็นสูตร');
});
test('รหัสผ่านไม่ถูกเก็บเป็นข้อความ', () => {
  const x = ready();
  assert.ok(!JSON.stringify(x.g.sheets).includes('staffpass1'));
});
test('เจ้าหน้าที่เห็นเงินและประวัติเฉพาะของตัวเอง', () => {
  const x = ready(), p = { pid: x.a.user.id, ym };
  x.g.call('confSave', { token: x.A, key: 'pay', ym, data: { rate: '5', adm: { [x.a.user.id]: '100', [x.b.user.id]: '999' } } });
  assert.deepEqual(x.g.call('month', { token: x.s, ym }).pay, { rate: '5', adm: { [x.a.user.id]: '100' } });
  x.g.call('save', { token: x.A, ...p, ver: 0, rec });
  const s = JSON.stringify(x.g.call('logs', { token: x.s }).logs), t = JSON.stringify(x.g.call('logs', { token: x.t }).logs);
  assert.match(s, /\[r136\] วันที่ 1: 0 > 40/);
  assert.ok(!/somsri|pay\|/.test(s) && !/somchai|pay\|/.test(t));
  assert.ok(x.g.call('logs', { token: x.A }).logs.some(l => l[3].startsWith('pay|')));
});
test('แก้หลังถูกส่งกลับหรือดึงกลับ ถูกจดในประวัติ', () => {
  const x = ready(), p = { token: x.s, pid: x.a.user.id, ym }, edits = () => x.g.call('logs', { token: x.s }).logs.filter(l => l[2] === 'แก้งาน').length;
  let v = x.g.call('save', { ...p, ver: 0, rec }).meta.ver;
  assert.equal(edits(), 0, 'ร่างแรกไม่จด');
  v = x.g.call('submit', { ...p, ver: v }).meta.ver;
  v = x.g.call('recall', p).meta.ver;
  v = x.g.call('save', { ...p, ver: v, rec: { ...rec, c: { r136: { 1: 30 } } } }).meta.ver;
  assert.equal(edits(), 1);
  v = x.g.call('submit', { ...p, ver: v }).meta.ver;
  v = x.g.call('review', { ...p, token: x.A, ver: v, result: 'return', note: 'แก้' }).meta.ver;
  x.g.call('save', { ...p, ver: v, rec });
  assert.equal(edits(), 2);
});
