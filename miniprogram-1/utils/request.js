import * as db from './localDb.js';

const ROUTES = [
  ['/consumption/list/monthly', (d) => db.getMonthly(d.date)],
  ['/consumption/list/yearly', (d) => db.getYearly(d.date)],
  ['/consumption/listmore', (d) => db.listMore(d.page, d.per_page)],
  ['/consumption/recentremarks', (d) => db.recentRemarks(d.limit)],
  ['/consumption/list', (d) => db.list(d.page, d.per_page)],
  ['/consumption/addnewrecord', (d) => db.addRecord(d)],
  ['/consumption/addnewtype', (d) => db.addType(d.consumption_type)],
  ['/consumption/deletetype', (d) => db.deleteType(d.id)],
  ['/consumption/deleterecord', (d) => db.deleteRecord(d.id)],
  ['/consumption/modifyrecord', (d) => db.modifyRecord(d)],
  ['/consumption/type', () => db.listTypes()],
  ['/user/register', (d) => db.register(d)],
  ['/user/login', (d) => db.login(d)]
];

export default function localRequest(options) {
  const opts = options || {};
  const url = String(opts.url || '');
  const data = opts.data || {};
  const route = ROUTES.find((item) => url.indexOf(item[0]) >= 0);

  setTimeout(() => {
    if (!route) {
      const err = { errMsg: '本地数据层未找到路由: ' + url };
      console.error(err.errMsg);
      if (typeof opts.fail === 'function') opts.fail(err);
      return;
    }
    let result;
    try {
      result = route[1](data) || {};
    } catch (e) {
      console.error('本地数据层执行失败', e);
      if (typeof opts.fail === 'function') opts.fail({ errMsg: String(e && e.message || e) });
      return;
    }
    if (typeof opts.success === 'function') {
      opts.success({ data: result, statusCode: 200, errMsg: 'localRequest:ok' });
    }
    if (typeof opts.complete === 'function') opts.complete({ data: result, statusCode: 200 });
  }, 0);
}
