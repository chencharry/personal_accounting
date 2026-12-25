import { readDb, writeDb, defaultDb, nowText } from './storage.js';
import fileBridge from './fileBridge.js';

const APP_NAME = 'jizhang-local';
const SCHEMA_VERSION = 1;
const AUTO_BACKUP_KEY = 'LEDGER_AUTO_BACKUP';

function pad(n) {
  return n < 10 ? '0' + n : '' + n;
}

export function backupFileName(date) {
  const d = date || new Date();
  return 'jizhang-backup-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
    '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.json';
}

export function buildExport() {
  const db = readDb();
  const payload = {
    app: APP_NAME,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowText(),
    profile: {
      nickName: db.profile.nickName || '',
      avatarBase64: db.profile.avatarPath && db.profile.avatarPath.indexOf('data:') === 0
        ? db.profile.avatarPath
        : ''
    },
    types: (db.types || []).slice(),
    records: (db.records || []).slice(),
    meta: {
      recordCount: (db.records || []).length,
      typeCount: (db.types || []).length
    }
  };
  return JSON.stringify(payload);
}

export function parseImport(text) {
  let obj;
  try {
    obj = JSON.parse(String(text || '').trim());
  } catch (e) {
    throw new Error('不是有效的 JSON 文件');
  }
  if (!obj || typeof obj !== 'object') throw new Error('文件内容为空或格式错误');
  if (obj.app && obj.app !== APP_NAME) throw new Error('这不是本记账 App 的备份文件');
  if (Number(obj.schemaVersion || 1) > SCHEMA_VERSION) throw new Error('备份文件版本高于当前 App，请先升级');
  if (!Array.isArray(obj.records) || !Array.isArray(obj.types)) throw new Error('备份缺少 records 或 types');
  if (obj.records.length > 200000) throw new Error('记录数量异常，已拒绝导入');

  const types = obj.types.map((t, i) => {
    const name = String(t.consumption_type || '').trim();
    if (!name) throw new Error('第 ' + (i + 1) + ' 个类别名称为空');
    return { id: i + 1, consumption_type: name };
  });
  const records = obj.records.map((r, i) => {
    if (!r || !r.consumption_time) throw new Error('第 ' + (i + 1) + ' 条记录缺少日期');
    const amount = Number(r.consumptions);
    if (isNaN(amount)) throw new Error('第 ' + (i + 1) + ' 条记录金额无效');
    let time = String(r.consumption_time).replace('T', ' ').replace(/\.\d+$/, '');
    if (time.length === 10) time += ' 00:00:00';
    return {
      id: i + 1,
      consumption_type: String(r.consumption_type || '其他'),
      is_consumption: r.is_consumption === 'no' ? 'no' : 'yes',
      consumptions: Math.round(amount * 100) / 100,
      consumption_time: time,
      remark: String(r.remark || '')
    };
  });
  return {
    profile: obj.profile || {},
    types: types,
    records: records,
    exportedAt: obj.exportedAt || ''
  };
}

function fingerprint(r) {
  return [r.consumption_time, r.consumption_type, r.is_consumption, r.consumptions, r.remark].join('|');
}

export function applyImport(parsed, mode) {
  const db = readDb();
  uni.setStorageSync(AUTO_BACKUP_KEY, JSON.stringify(db));

  if (mode === 'overwrite') {
    const fresh = defaultDb();
    fresh.profile.nickName = parsed.profile.nickName || fresh.profile.nickName;
    if (parsed.profile.avatarBase64 && parsed.profile.avatarBase64.indexOf('data:') === 0) {
      fresh.profile.avatarPath = parsed.profile.avatarBase64;
    }
    fresh.types = parsed.types;
    fresh.records = parsed.records;
    fresh.meta.nextId = Math.max(
      parsed.types.length,
      parsed.records.length
    ) + 1;
    fresh.meta.lastImportAt = nowText();
    writeDb(fresh);
    return {
      added: parsed.records.length,
      updated: 0,
      skipped: 0,
      mode: 'overwrite'
    };
  }

  const existing = new Set(db.records.map(fingerprint));
  const typeNames = new Set(db.types.map((t) => t.consumption_type));
  let added = 0;
  let skipped = 0;
  let nextId = Number(db.meta.nextId) || 1;
  parsed.types.forEach((t) => {
    if (!typeNames.has(t.consumption_type)) {
      db.types.push({ id: nextId++, consumption_type: t.consumption_type });
      typeNames.add(t.consumption_type);
    }
  });
  parsed.records.forEach((r) => {
    const fp = fingerprint(r);
    if (existing.has(fp)) {
      skipped++;
      return;
    }
    existing.add(fp);
    db.records.push({
      id: nextId++,
      consumption_type: r.consumption_type,
      is_consumption: r.is_consumption,
      consumptions: r.consumptions,
      consumption_time: r.consumption_time,
      remark: r.remark
    });
    added++;
  });
  db.meta.nextId = nextId;
  db.meta.lastImportAt = nowText();
  writeDb(db);
  return { added: added, updated: 0, skipped: skipped, mode: 'merge' };
}

export function rollback() {
  const text = uni.getStorageSync(AUTO_BACKUP_KEY);
  if (!text) return false;
  try {
    writeDb(JSON.parse(text));
    return true;
  } catch (e) {
    console.error('回滚失败', e);
    return false;
  }
}

export function exportToFile() {
  const text = buildExport();
  const name = backupFileName();
  return fileBridge.saveTextToDownloads(name, text).then((path) => {
    const db = readDb();
    db.meta.lastExportAt = nowText();
    writeDb(db);
    return { name: name, path: path };
  });
}

export function listFiles() {
  return fileBridge.listBackupFiles();
}

export function readFile(entry) {
  return fileBridge.readBackupFile(entry);
}

export function pickFile() {
  return fileBridge.pickBackupFile();
}

export function clearAll() {
  const db = readDb();
  uni.setStorageSync(AUTO_BACKUP_KEY, JSON.stringify(db));
  writeDb(defaultDb());
}

export function toCsv() {
  const db = readDb();
  const escape = (v) => {
    const s = String(v === undefined || v === null ? '' : v);
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const lines = ['日期,收支,类别,金额,备注'];
  (db.records || []).slice().sort((a, b) => String(a.consumption_time).localeCompare(String(b.consumption_time)))
    .forEach((r) => {
      lines.push([
        r.consumption_time,
        r.is_consumption === 'no' ? '收入' : '支出',
        escape(r.consumption_type),
        Number(r.consumptions).toFixed(2),
        escape(r.remark)
      ].join(','));
    });
  return '\uFEFF' + lines.join('\r\n');
}

export function exportCsvToFile() {
  const text = toCsv();
  const d = new Date();
  const name = 'jizhang-records-' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + '.csv';
  return fileBridge.saveTextToDownloads(name, text).then((path) => ({ name: name, path: path }));
}

export default {
  buildExport,
  parseImport,
  applyImport,
  rollback,
  exportToFile,
  exportCsvToFile,
  listFiles,
  readFile,
  pickFile,
  clearAll
};
