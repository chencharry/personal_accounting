const DB_KEY = 'LEDGER_DB';

export const DEFAULT_AVATAR =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';

export function defaultDb() {
  return {
    schemaVersion: 1,
    profile: { nickName: '我的账本', avatarPath: '' },
    types: [
      { id: 1, consumption_type: '餐饮' },
      { id: 2, consumption_type: '购物' },
      { id: 3, consumption_type: '工资' }
    ],
    records: [],
    meta: {
      nextId: 1,
      createdAt: nowText(),
      updatedAt: nowText(),
      lastExportAt: '',
      lastImportAt: ''
    }
  };
}

export function nowText() {
  const d = new Date();
  const p = (n) => (n < 10 ? '0' + n : '' + n);
  return (
    d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
    ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds())
  );
}

export function readDb() {
  let db = null;
  try {
    db = uni.getStorageSync(DB_KEY);
  } catch (e) {
    console.error('读取本地账本失败', e);
  }
  if (!db || typeof db !== 'object' || !Array.isArray(db.records)) {
    db = defaultDb();
    writeDb(db);
    return db;
  }
  if (!Array.isArray(db.types)) db.types = [];
  if (!db.profile) db.profile = defaultDb().profile;
  if (!db.meta) db.meta = defaultDb().meta;
  if (!db.meta.nextId) db.meta.nextId = nextIdFrom(db);
  return db;
}

export function writeDb(db) {
  if (!db.meta) db.meta = defaultDb().meta;
  db.meta.updatedAt = nowText();
  uni.setStorageSync(DB_KEY, db);
  return db;
}

export function nextIdFrom(db) {
  let max = 0;
  (db.records || []).forEach((r) => {
    if (Number(r.id) > max) max = Number(r.id);
  });
  (db.types || []).forEach((t) => {
    if (Number(t.id) > max) max = Number(t.id);
  });
  return max + 1;
}

export function takeId(db) {
  const id = Number(db.meta.nextId) || nextIdFrom(db);
  db.meta.nextId = id + 1;
  return id;
}

export function storageSize() {
  try {
    const text = JSON.stringify(readDb());
    return new Blob([text]).size;
  } catch (e) {
    return JSON.stringify(readDb()).length;
  }
}
