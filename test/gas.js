// จำลอง Google Apps Script เพื่อทดสอบ Code.gs ใน Node
const vm = require('vm'), fs = require('fs'), path = require('path'), crypto = require('crypto');
module.exports = function () {
  const sheets = {}, props = {}, cache = {};
  const signed = b => [...b].map(x => (x > 127 ? x - 256 : x));
  const un = a => Buffer.from(a.map(x => (x + 256) % 256));
  class Sheet {
    constructor() { this.v = []; this.max = 1000; }
    getLastRow() { return this.v.length; } getMaxRows() { return this.max; } insertRowsAfter(_, n) { this.max += n; } setFrozenRows() {}
    getRange(r, c, n, m) {
      const self = this;
      return {
        setNumberFormat() { return this; },
        setValues(x) { x.forEach((row, i) => { if (row.some(y => typeof y !== 'string')) throw new Error('non-text cell'); if (row.some(y => /^[=+\-@]/.test(y))) throw new Error('formula cell'); self.v[r - 1 + i] = row.slice(); }); return this; },
        getValues() { return self.v.slice(r - 1, r - 1 + n).map(x => x.slice(c - 1, c - 1 + m)); }
      };
    }
  }
  const ctx = {
    console, Math, JSON, Date, String, Number, Object, Array, Error, isFinite,
    SpreadsheetApp: { getActiveSpreadsheet: () => ({ getSheetByName: n => sheets[n] || null, insertSheet: n => (sheets[n] = new Sheet()) }), flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => props[k] || null, setProperty: (k, v) => { props[k] = v; } }) },
    CacheService: { getScriptCache: () => ({ get: k => cache[k] || null, put: (k, v) => { cache[k] = v; }, remove: k => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: s => ({ s, setMimeType() { return this; } }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      newBlob: x => ({ getBytes: () => signed(Buffer.from(x, 'utf8')), getDataAsString: () => (Array.isArray(x) ? un(x).toString('utf8') : x) }),
      computeHmacSha256Signature: (v, k) => signed(crypto.createHmac('sha256', un(k)).update(un(v)).digest()),
      base64EncodeWebSafe: s => Buffer.from(s, 'utf8').toString('base64').replace(/\+/g, '-').replace(/\//g, '_'),
      base64DecodeWebSafe: s => signed(Buffer.from(s.replace(/-/g, '+').replace(/_/g, '/'), 'base64')),
      formatDate: d => d.toISOString().slice(0, 16)
    }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), ctx);
  return { ctx, sheets, cache, call: (action, q = {}) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ action, ...q }) } }).s) };
};
