import { readDb, writeDb, takeId, nowText, DEFAULT_AVATAR } from './storage.js';

function sortedRecords(db) {
  return (db.records || []).slice().sort((a, b) => {
    const x = String(a.consumption_time || '');
    const y = String(b.consumption_time || '');
    return x === y ? Number(b.id) - Number(a.id) : y.localeCompare(x);
  });
}

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function sumBy(list, flag) {
  let cents = 0;
  list.forEach((r) => {
    if (r.is_consumption === flag) cents += Math.round((Number(r.consumptions) || 0) * 100);
  });
  return cents / 100;
}

function currentMonth() {
  return nowText().slice(0, 7);
}

function normalizeTime(value) {
  if (!value) return nowText();
  let t = String(value).trim().replace('T', ' ').replace('/', '-');
  if (t.length === 10) t += ' 00:00:00';
  // 兼容旧库微秒：2026-04-18 15:59:38.000000
  t = t.replace(/\.\d+$/, '');
  // 兼容旧版本把“修改时间”拼在“原时间”后面的情况，只保留日期和最后修改时间
  const parts = t.split(/\s+/);
  if (parts.length >= 3 && /^\d{4}-\d{2}-\d{2}$/.test(parts[0])) {
    const last = parts[parts.length - 1];
    if (/^\d{2}:\d{2}(:\d{2})?$/.test(last)) {
      t = parts[0] + ' ' + (last.length === 5 ? last + ':00' : last);
    }
  }
  // 兼容 "Sat Jan 10 21:48:52 2025" 这类旧格式
  if (/^[A-Za-z]{3} [A-Za-z]{3}/.test(t)) {
    const d = new Date(t);
    if (!isNaN(d.getTime())) {
      const p = (n) => (n < 10 ? '0' + n : '' + n);
      return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
        ' ' + p(d.getHours()) + ':' + p(d.getMinutes()) + ':' + p(d.getSeconds());
    }
  }
  return t;
}

function readLocalDb() {
  const stored = readDb();
  let changed = false;
  (stored.records || []).forEach((r) => {
    const value = String(r.consumption_time || '');
    const parts = value.trim().split(/\s+/);
    if (parts.length >= 3 && /^\d{4}-\d{2}-\d{2}$/.test(parts[0])) {
      const last = parts[parts.length - 1];
      if (/^\d{2}:\d{2}(:\d{2})?$/.test(last)) {
        r.consumption_time = parts[0] + ' ' + (last.length === 5 ? last + ':00' : last);
        changed = true;
      }
    }
  });
  if (changed) writeDb(stored);
  return stored;
}

function ok(data) {
  return { status: 'ok', data: data };
}

function empty(msg) {
  return { status: 'empty', message: msg || '' };
}

export function listTypes() {
  const db = readLocalDb();
  if (!db.types.length) return empty();
  return ok(db.types.slice());
}

export function addType(name) {
  const value = String(name || '').trim();
  if (!value) return { status: 'error', message: '类别名称不能为空' };
  const db = readLocalDb();
  if (db.types.some((t) => t.consumption_type === value)) return { status: 'existed' };
  db.types.push({ id: takeId(db), consumption_type: value });
  writeDb(db);
  return ok();
}

export function deleteType(id) {
  const db = readLocalDb();
  const index = db.types.findIndex((t) => Number(t.id) === Number(id));
  if (index < 0) return { status: 'not existed' };
  db.types.splice(index, 1);
  writeDb(db);
  return ok();
}

export function list(page, perPage) {
  const db = readLocalDb();
  const all = sortedRecords(db);
  const month = currentMonth();
  const monthly = all.filter((r) => String(r.consumption_time || '').slice(0, 7) === month);
  const p = Math.max(1, Number(page) || 1);
  const size = Math.max(1, Number(perPage) || 20);
  const data = all.slice((p - 1) * size, p * size);
  return {
    status: data.length ? 'ok' : 'empty',
    month_income: sumBy(monthly, 'no'),
    month_cost: sumBy(monthly, 'yes'),
    data: data
  };
}

export function listMore(page, perPage) {
  const db = readLocalDb();
  const all = sortedRecords(db);
  const p = Math.max(1, Number(page) || 1);
  const size = Math.max(1, Number(perPage) || 20);
  const data = all.slice((p - 1) * size, p * size);
  return data.length ? ok(data) : empty();
}

export function recentRemarks(limit) {
  const size = Math.max(1, Number(limit) || 6);
  const db = readLocalDb();
  const seen = {};
  const remarks = [];
  sortedRecords(db).slice(0, size).forEach((r) => {
    const remark = String(r.remark || '').trim();
    if (!remark || seen[remark]) return;
    seen[remark] = true;
    remarks.push(remark);
  });
  return remarks.length ? ok(remarks) : empty();
}

export function addRecord(record) {
  const db = readLocalDb();
  const type = String(record.consumption_type || '').trim();
  if (!type) return { status: 'error', message: '请选择类别' };
  db.records.push({
    id: takeId(db),
    consumption_type: type,
    is_consumption: record.is_consumption === 'no' ? 'no' : 'yes',
    consumptions: round2(record.consumptions),
    consumption_time: normalizeTime(record.consumption_time),
    remark: String(record.remark || '')
  });
  writeDb(db);
  return ok();
}

export function modifyRecord(record) {
  const db = readLocalDb();
  const item = db.records.find((r) => Number(r.id) === Number(record.id));
  if (!item) return { status: 'error', message: '记录不存在' };
  item.consumption_type = String(record.consumption_type || item.consumption_type);
  item.is_consumption = record.is_consumption === 'no' ? 'no' : 'yes';
  item.consumptions = round2(record.consumptions);
  item.consumption_time = normalizeTime(record.consumption_time);
  item.remark = String(record.remark || '');
  writeDb(db);
  return ok();
}

export function deleteRecord(id) {
  const db = readLocalDb();
  const index = db.records.findIndex((r) => Number(r.id) === Number(id));
  if (index < 0) return { status: 'not existed' };
  db.records.splice(index, 1);
  writeDb(db);
  return ok();
}

export function getMonthly(date) {
  const db = readLocalDb();
  const prefix = String(date || '').slice(0, 7);
  const data = sortedRecords(db)
    .filter((r) => String(r.consumption_time || '').slice(0, 7) === prefix)
    .map((r) => ({
      consumption_type: r.consumption_type,
      is_consumption: r.is_consumption,
      consumptions: r.consumptions,
      consumption_time: String(r.consumption_time).slice(0, 10)
    }));
  return data.length ? ok(data) : empty();
}

export function getYearly(date) {
  const db = readLocalDb();
  const year = String(date || '').slice(0, 4);
  const records = (db.records || []).filter((r) => String(r.consumption_time || '').slice(0, 4) === year);
  const monthly = [];
  for (let i = 1; i <= 12; i++) monthly.push({ month: i, income: 0, expense: 0 });
  const type = {};
  let cents = 0;
  records.forEach((r) => {
    const month = Number(String(r.consumption_time || '').slice(5, 7));
    if (month < 1 || month > 12) return;
    const value = Math.round((Number(r.consumptions) || 0) * 100);
    if (r.is_consumption === 'no') {
      monthly[month - 1].income = Math.round(monthly[month - 1].income * 100 + value) / 100;
    } else {
      monthly[month - 1].expense = Math.round(monthly[month - 1].expense * 100 + value) / 100;
      const key = r.consumption_type || '其他';
      type[key] = round2((type[key] || 0) + value / 100);
    }
    cents += value;
  });
  // 保持与后端一致：data 是 JSON 字符串，report.vue 里仍用 JSON.parse
  return ok(JSON.stringify({ type: type, monthly: monthly }));
}

export function getProfile() {
  const db = readLocalDb();
  return {
    nickName: db.profile.nickName || '我的账本',
    avatar: db.profile.avatarPath || DEFAULT_AVATAR
  };
}

export function setProfile(nickName, avatarPath) {
  const db = readLocalDb();
  if (nickName !== undefined && nickName !== null) db.profile.nickName = String(nickName);
  if (avatarPath) db.profile.avatarPath = String(avatarPath);
  writeDb(db);
  return getProfile();
}

export function overview() {
  const db = readLocalDb();
  const records = db.records || [];
  let min = '';
  let max = '';
  records.forEach((r) => {
    const t = String(r.consumption_time || '');
    if (!min || t < min) min = t;
    if (!max || t > max) max = t;
  });
  return {
    recordCount: records.length,
    typeCount: (db.types || []).length,
    range: records.length ? min.slice(0, 10) + ' ~ ' + max.slice(0, 10) : '暂无记录',
    lastExportAt: db.meta.lastExportAt || '',
    lastImportAt: db.meta.lastImportAt || ''
  };
}

export function register() {
  return { status: 'ok', message: '本地版本无需注册' };
}

export function login() {
  return { status: 'ok', message: '本地版本无需登录' };
}
