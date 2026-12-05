/**
 * منصة الأنصار — الجزء (ج): وجبة الخير — داشبورد التبرعات والأسهم والمخزن وكشف الحساب
 * ملف جديد (G_Wagba.gs). بيعتمد على: nxSheet_ / nxRows_ / nxCol_ / nxAdmin_ (A_Help_Notifications.gs)،
 * و user_ / table_ / norm_ / arN_ (الرمز.gs).
 *
 * دوال عامة (من غير PIN):
 *   wagbaPub()                        → بيانات الداشبورد للصفحة العامة — من غير أي مبالغ مجمّعة
 * دوال الإدارة (بالـ PIN):
 *   wagbaGet(pin)                     → الإعدادات والأصناف وآخر الحركات
 *   wagbaAdd(pin, kind, rec)          → kind: don (تبرع) | exp (مصروف/شراء) | cook (صرف للطبخ) | tr (تحويل بين الأفراد)
 *   wagbaDel(pin, kind, id)
 *   wagbaStmt(pin, name, from, to)    → كشف حساب فرد
 *   wagbaSave(pin, settings, items)   → تعديل الإعدادات والأصناف
 * التوزيع:
 *   tzSearch(pin, q)                  → بحث عن أسرة بالاسم أو الرقم القومي أو رقم الملف (لأي حد بيوزّع)
 * إعداد مرة واحدة: setupWagba()
 */
var WG = {
  T_SET: 'وجبة_الإعدادات', T_ITEMS: 'وجبة_الأصناف', T_DON: 'وجبة_التبرعات', T_EXP: 'وجبة_المصروفات',
  T_COOK: 'وجبة_صرف_المخزن', T_TR: 'وجبة_التحويلات',
  OP: 'مصاريف تشغيل', GEN: 'عام', MEALS: 'وجبات', SHARES: 'أسهم'
};
var WG_SET_HDR = ['المفتاح', 'القيمة', 'شرح'];
var WG_ITEM_HDR = ['الترتيب', 'الصنف', 'الوحدة', 'المطلوب', 'سعر_الوحدة', 'الصورة', 'يظهر', 'متوفر_بالشراء'];
var WG_DON_HDR = ['المعرّف', 'التاريخ', 'المتبرع', 'إظهار_الاسم', 'النوع', 'الصنف', 'الكمية', 'المبلغ', 'وصل_لـ', 'ملاحظات', 'سجّله', 'وقت_التسجيل'];
var WG_EXP_HDR = ['المعرّف', 'التاريخ', 'النوع', 'الصنف', 'الكمية', 'المبلغ', 'صرفه', 'ملاحظات', 'سجّله', 'وقت_التسجيل'];
var WG_COOK_HDR = ['المعرّف', 'التاريخ', 'الصنف', 'الكمية', 'صرفه', 'ملاحظات', 'سجّله', 'وقت_التسجيل'];
var WG_TR_HDR = ['المعرّف', 'التاريخ', 'من', 'إلى', 'المبلغ', 'ملاحظات', 'سجّله', 'وقت_التسجيل'];
var WG_HDR = { don: [WG.T_DON, WG_DON_HDR], exp: [WG.T_EXP, WG_EXP_HDR], cook: [WG.T_COOK, WG_COOK_HDR], tr: [WG.T_TR, WG_TR_HDR] };

var WG_DEF_SET = [
  ['يظهر', 'نعم', 'نعم = الداشبورد يظهر أول الصفحة العامة'],
  ['العنوان', 'مشروع وجبة الخير — رمضان 1448', ''],
  ['الوجبات_يوميا', 1400, 'المستهدف في اليوم'],
  ['عدد_الأيام', 30, 'أيام المشروع'],
  ['سعر_الوجبة', 75, 'للمتبرع — بالجنيه تقريبًا'],
  ['سعر_السهم', 500, 'بالجنيه'],
  ['أسهم_الذبيحة', 140, ''],
  ['الذبائح_المستهدفة', 15, ''],
  ['تشغيل_المطلوب', 126500, 'مصاريف تشغيل ومصاريف أخرى (طباخين، رواتب وإيجار وأبحاث، سكسك…) — مش بيظهر للناس، بتظهر النسبة بس'],
  ['رابط_البث', 'https://www.facebook.com/share/1GfQH8Bg2s/', ''],
  ['رابط_الأسهم', 'https://www.facebook.com/share/154jSjgs18D/', 'ماسنجر/فيسبوك الأخ المسؤول عن الأسهم'],
  ['واتساب_العيني', '201037561426', 'رقم واتساب التبرعات العينية'],
  ['أيام_البث', 'الثلاثاء،الأربعاء،الخميس،الجمعة،السبت', 'الأحد والاتنين أجازة'],
  ['ساعة_البث', 20, 'بتوقيت مصر (8 م = 9 م السعودية)'],
  ['بداية_البث', '2026-12-10', 'أول يوم بث — 1 رجب 1448 (الخميس 10 ديسمبر 2026 فلكيًا — عدّله لو اتغير يوم)'],
  ['تشغيل_المتوفر', 0, 'المتوفر لمصاريف التشغيل (من ملف الحسابات) — مش بيظهر للناس، بتظهر النسبة بس'],
  ['المستلمين', 'حذيفة،رجب،مصطفى عبد الغني،علي شلقامي،محمد ربيع،علي جمعه', 'اللي بيستلموا ويصرفوا'],
  ['إشعار_الذبيحة_فاضل', 20, 'إشعار للمتابعين لما الذبيحة الحالية يفضل عليها العدد ده من الأسهم']
];
var WG_IMG = 'https://alansar-sharona.github.io/img/wagba/';
var WG_COMMONS = 'https://commons.wikimedia.org/wiki/Special:FilePath/';
var WG_DEF_ITEMS = [
  [1, 'أرز', 'كيلو', 2400, 22, WG_IMG + 'rice.jpg', 'نعم'],
  [2, 'زيت', 'لتر', 540, 60, WG_IMG + 'oil.jpg', 'نعم'],
  [3, 'مكرونة', 'كيلو', 960, 17.5, WG_COMMONS + 'Whole_wheat_penne,_cooked_and_uncooked.jpg?width=480', 'نعم'],
  [4, 'بطاطس', 'كيلو', 3600, 7, WG_IMG + 'potato.jpg', 'نعم'],
  [5, 'بصل', 'كيلو', 180, 7, WG_IMG + 'onion.jpg', 'نعم'],
  [6, 'طماطم', 'عداية', 54, 350, WG_IMG + 'tomato.jpg', 'نعم'],
  [7, 'أنابيب غاز', 'أنبوبة', 90, 250, WG_IMG + 'gas.jpg', 'نعم'],
  [8, 'أطباق', 'طبق', 25000, 3, WG_COMMONS + 'Aluminium_take-out_food_tray_with_cover.jpg?width=480', 'نعم'],
  [9, 'أكياس', 'كيلو', 75, 55, WG_IMG + 'bags.jpg', 'نعم'],
  [10, 'توابل وملح وتغليف ونظافة', 'جنيه', 15132, 1, '', 'نعم']
];

function setupWagba() {
  var s = nxSheet_(WG.T_SET, WG_SET_HDR);
  if (s.getLastRow() < 2) s.getRange(2, 1, WG_DEF_SET.length, 3).setValues(WG_DEF_SET);
  var it = nxSheet_(WG.T_ITEMS, WG_ITEM_HDR);
  if (it.getLastRow() < 2) it.getRange(2, 1, WG_DEF_ITEMS.length, WG_ITEM_HDR.length).setValues(WG_DEF_ITEMS);
  Object.keys(WG_HDR).forEach(function (k) { nxSheet_(WG_HDR[k][0], WG_HDR[k][1]); });
  return 'تمام — تابات وجبة الخير جاهزة';
}

/* ---------- أدوات ---------- */
function wgNum_(v) { var n = Number(String(v == null ? '' : v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/[,،٬\s]/g, '')); return isFinite(n) ? n : 0; }
function wgSet_() {
  var o = {}; WG_DEF_SET.forEach(function (r) { o[r[0]] = r[1]; });
  var t = nxRows_(nxSheet_(WG.T_SET, WG_SET_HDR));
  t.rows.forEach(function (r) { if (String(r[0]).trim()) o[String(r[0]).trim()] = r[1]; });
  o.people = String(o['المستلمين'] || '').split(/[،,]/).map(function (x) { return x.trim(); }).filter(String);
  return o;
}
function wgItems_() {
  var t = nxRows_(nxSheet_(WG.T_ITEMS, WG_ITEM_HDR)), h = t.hdr, out = [];
  var c = function (n) { return nxCol_(h, [n]); };
  t.rows.forEach(function (r) {
    var n = String(r[c('الصنف')] || '').trim(); if (!n) return;
    out.push({ o: wgNum_(r[c('الترتيب')]) || 99, name: n, unit: String(r[c('الوحدة')] || '').trim(), req: wgNum_(r[c('المطلوب')]), price: wgNum_(r[c('سعر_الوحدة')]), img: String(r[c('الصورة')] || '').trim() || wgDefImg_(n), show: !/^لا$/.test(String(r[c('يظهر')]).trim()), bought: h.indexOf('متوفر_بالشراء') >= 0 ? wgNum_(r[c('متوفر_بالشراء')]) : 0 });
  });
  return out.sort(function (a, b) { return a.o - b.o; });
}
function wgDefImg_(n) { var x = WG_DEF_ITEMS.filter(function (r) { return r[1] === n; })[0]; return x ? x[5] : ''; }
function wgTable_(kind) {
  var d = WG_HDR[kind], t = nxRows_(nxSheet_(d[0], d[1])), h = t.hdr;
  return t.rows.map(function (r, i) {
    var o = { _row: i + 2 }; h.forEach(function (k, j) { o[k] = r[j]; }); return o;
  }).filter(function (o) { return String(o['المعرّف'] || '').trim(); });
}
function wgDay_(d) { return d instanceof Date ? Utilities.formatDate(d, 'Africa/Cairo', 'yyyy-MM-dd') : String(d || '').slice(0, 10); }
function wgDate_(s) {
  s = String(s || '').trim(); if (!s) return new Date();
  var m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); if (!m) throw new Error('التاريخ مش مظبوط');
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12);
}

/* ---------- الحسابات ---------- */
function wgCalc_() {
  var S = wgSet_(), items = wgItems_(), don = wgTable_('don'), exp = wgTable_('exp'), cook = wgTable_('cook');
  var got = {}, used = {}, opCov = 0, opExp = 0, shares = 0, donors = {}, nDon = 0;
  items.forEach(function (i) { got[i.name] = i.bought || 0; used[i.name] = 0; });
  var byName = {}; items.forEach(function (i) { byName[i.name] = i; });
  don.forEach(function (d) {
    var type = String(d['النوع']).trim(), item = String(d['الصنف']).trim(), q = wgNum_(d['الكمية']), amt = wgNum_(d['المبلغ']);
    nDon++; var dn = String(d['المتبرع'] || '').trim(); donors[dn ? arN_(dn) : '#' + d['المعرّف']] = 1;
    if (type === WG.SHARES) shares += q;
    else if (type === 'عيني' && got[item] != null) got[item] += q;
    else if (type === 'نقدي') {
      if (item === WG.OP) opCov += amt;
      else if (byName[item]) got[item] += byName[item].unit === 'جنيه' ? amt : (byName[item].price ? amt / byName[item].price : 0);
    }
  });
  exp.forEach(function (e) {
    var type = String(e['النوع']).trim(), item = String(e['الصنف']).trim();
    if (type === 'شراء صنف' && got[item] != null) got[item] += byName[item].unit === 'جنيه' ? wgNum_(e['المبلغ']) : wgNum_(e['الكمية']);
    else if (type === WG.OP) opExp += wgNum_(e['المبلغ']);
  });
  cook.forEach(function (k) { var it = String(k['الصنف']).trim(); if (used[it] != null) used[it] += wgNum_(k['الكمية']); });
  var perSheep = wgNum_(S['أسهم_الذبيحة']) || 140, goal = wgNum_(S['الذبائح_المستهدفة']) || 15;
  var mealsT = (wgNum_(S['الوجبات_يوميا']) || 1400) * (wgNum_(S['عدد_الأيام']) || 30);
  var sheep = { shares: shares, per: perSheep, goal: goal, done: Math.min(goal, Math.floor(shares / perSheep)), cur: shares % perSheep, total: goal * perSheep };
  sheep.curNo = sheep.done + 1; sheep.left = perSheep - sheep.cur;
  var cov = [Math.min(1, shares / sheep.total)];
  var list = items.map(function (i) {
    var r = i.req > 0 ? Math.min(1, got[i.name] / i.req) : 1; cov.push(r);
    return { name: i.name, unit: i.unit, req: i.req, got: Math.round(got[i.name] * 100) / 100, left: Math.max(0, Math.round((i.req - got[i.name]) * 100) / 100), pct: Math.round(r * 100), meals: Math.floor(r * mealsT), stock: Math.round((got[i.name] - used[i.name]) * 100) / 100, bought: i.bought || 0, price: i.price, img: i.img, show: i.show, money: i.unit === 'جنيه' };
  });
  var opReq = wgNum_(S['تشغيل_المطلوب']), opGot = Math.max(opCov + wgNum_(S['تشغيل_المتوفر']), opExp);
  return { S: S, sheep: sheep, items: list, mealsT: mealsT, mealsCov: Math.floor(Math.min.apply(null, cov) * mealsT), donors: Object.keys(donors).length, nDon: nDon, opPct: opReq > 0 ? Math.min(100, Math.round(opGot / opReq * 100)) : 0, don: don, exp: exp, cook: cook };
}

/* ---------- الصفحة العامة ---------- */
function wagbaPub() {
  var c = CacheService.getScriptCache(), hit = c.get('wagbaPub');
  if (hit) return JSON.parse(hit);
  var C = wgCalc_(), S = C.S;
  var out = { show: /^نعم$/.test(String(S['يظهر']).trim()), title: String(S['العنوان'] || ''), mealPrice: wgNum_(S['سعر_الوجبة']), sharePrice: wgNum_(S['سعر_السهم']),
    live: { url: String(S['رابط_البث'] || ''), days: String(S['أيام_البث'] || ''), hour: wgNum_(S['ساعة_البث']) || 20, start: wgDay_(S['بداية_البث']) },
    sharesUrl: String(S['رابط_الأسهم'] || ''), wa: String(S['واتساب_العيني'] || '').replace(/\D/g, ''),
    sheep: C.sheep, mealsT: C.mealsT, mealsCov: C.mealsCov, perDay: wgNum_(S['الوجبات_يوميا']), days: wgNum_(S['عدد_الأيام']), donors: C.donors, opPct: C.opPct,
    items: C.items.filter(function (i) { return i.show; }).map(function (i) {
      // البنود اللي وحدتها جنيه بتظهر نسبة بس — من غير مبالغ
      return i.money ? { name: i.name, money: true, pct: i.pct, meals: i.meals, img: i.img } : { name: i.name, unit: i.unit, req: i.req, got: i.got, left: i.left, pct: i.pct, meals: i.meals, img: i.img };
    }),
    latest: C.don.slice(-6).reverse().map(function (d) {
      var nm = /^نعم$/.test(String(d['إظهار_الاسم']).trim()) && String(d['المتبرع']).trim() ? String(d['المتبرع']).trim().split(' ').slice(0, 2).join(' ') : 'فاعل خير';
      var t = String(d['النوع']).trim(), q = wgNum_(d['الكمية']), it = String(d['الصنف']).trim(), u = '';
      C.items.forEach(function (i) { if (i.name === it) u = i.unit; });
      var what = t === WG.SHARES ? q + ' ' + (q === 1 ? 'سهم' : q <= 10 ? 'أسهم' : 'سهم') : t === 'عيني' ? (q ? q + ' ' + u + ' ' : '') + it : t === 'نقدي' && it === WG.MEALS && q ? q + ' وجبة' : 'تبرع نقدي';
      return { n: nm, w: what, d: wgDay_(d['التاريخ']) };
    }),
    at: Utilities.formatDate(new Date(), 'Africa/Cairo', 'yyyy-MM-dd HH:mm') };
  c.put('wagbaPub', JSON.stringify(out), 60);
  return out;
}

/* ---------- الإدارة ---------- */
function wgAdm_(pin) { return nxAdmin_(pin); }
function wagbaGet(pin) {
  wgAdm_(pin);
  var C = wgCalc_(), clean = function (a) { return a.slice(-60).reverse().map(function (o) { var x = {}; Object.keys(o).forEach(function (k) { if (k !== '_row') x[k] = o[k] instanceof Date ? wgDay_(o[k]) : o[k]; }); return x; }); };
  var S = {}; Object.keys(C.S).forEach(function (k) { if (k !== 'people') S[k] = C.S[k]; });
  return { set: S, people: C.S.people, items: C.items, sheep: C.sheep, mealsT: C.mealsT, mealsCov: C.mealsCov, donors: C.donors, opPct: C.opPct,
    don: clean(C.don), exp: clean(C.exp), cook: clean(C.cook), tr: clean(wgTable_('tr')) };
}
function wagbaAdd(pin, kind, rec) {
  var u = wgAdm_(pin); rec = rec || {};
  if (!WG_HDR[kind]) throw new Error('نوع غير معروف');
  var S = wgSet_(), items = wgItems_().map(function (i) { return i.name; }), people = S.people;
  var dt = wgDate_(rec.date), now = new Date(), id = kind.toUpperCase() + Utilities.formatDate(now, 'Africa/Cairo', 'yyMMddHHmmss') + Math.floor(Math.random() * 90 + 10);
  var who = function (k, lbl) { var v = String(rec[k] || '').trim(); if (people.indexOf(v) < 0) throw new Error('اختار ' + lbl + ' من القايمة'); return v; };
  var q = wgNum_(rec.qty), amt = wgNum_(rec.amount), note = String(rec.note || '').slice(0, 300), row;
  if (kind === 'don') {
    var type = String(rec.type || '').trim(), item = String(rec.item || '').trim();
    if ([WG.SHARES, 'عيني', 'نقدي'].indexOf(type) < 0) throw new Error('اختار نوع التبرع');
    if (type === WG.SHARES) { if (!(q > 0) || q % 1) throw new Error('اكتب عدد الأسهم'); item = WG.SHARES; amt = amt || q * (wgNum_(S['سعر_السهم']) || 500); }
    if (type === 'عيني') { if (items.indexOf(item) < 0) throw new Error('اختار الصنف'); if (!(q > 0)) throw new Error('اكتب الكمية'); }
    if (type === 'نقدي') { if (!(amt > 0)) throw new Error('اكتب المبلغ'); if ([WG.MEALS, WG.OP, WG.GEN].indexOf(item) < 0 && items.indexOf(item) < 0) item = WG.GEN;
      if (item === WG.MEALS && !q) q = Math.floor(amt / (wgNum_(S['سعر_الوجبة']) || 75)); }
    row = [id, dt, String(rec.donor || '').trim().slice(0, 80), rec.showName ? 'نعم' : 'لا', type, item, q || '', amt || '', String(rec.to || '').trim().slice(0, 60), note, u.name, now];
  } else if (kind === 'exp') {
    var et = String(rec.type || '').trim(), ei = String(rec.item || '').trim();
    if (['شراء صنف', WG.OP, 'أخرى'].indexOf(et) < 0) throw new Error('اختار نوع المصروف');
    if (et === 'شراء صنف' && items.indexOf(ei) < 0) throw new Error('اختار الصنف اللي اتشرى');
    if (!(amt > 0)) throw new Error('اكتب المبلغ');
    row = [id, dt, et, ei.slice(0, 80), q || '', amt, who('by', 'اللي صرف'), note, u.name, now];
  } else if (kind === 'cook') {
    var ci = String(rec.item || '').trim(); if (items.indexOf(ci) < 0) throw new Error('اختار الصنف'); if (!(q > 0)) throw new Error('اكتب الكمية');
    row = [id, dt, ci, q, String(rec.by || '').trim().slice(0, 60), note, u.name, now];
  } else {
    var f = who('from', 'اللي حوّل'), t = who('to', 'اللي استلم'); if (f === t) throw new Error('اختار اتنين مختلفين'); if (!(amt > 0)) throw new Error('اكتب المبلغ');
    row = [id, dt, f, t, amt, note, u.name, now];
  }
  nxSheet_(WG_HDR[kind][0], WG_HDR[kind][1]).appendRow(row);
  CacheService.getScriptCache().remove('wagbaPub');
  return { ok: true, id: id };
}
function wagbaDel(pin, kind, id) {
  wgAdm_(pin);
  if (!WG_HDR[kind]) throw new Error('نوع غير معروف');
  var r = wgTable_(kind).filter(function (o) { return String(o['المعرّف']) === String(id); })[0];
  if (!r) throw new Error('السطر ده مش موجود');
  nxSheet_(WG_HDR[kind][0]).deleteRow(r._row);
  CacheService.getScriptCache().remove('wagbaPub');
  return { ok: true };
}
function wagbaStmt(pin, name, from, to) {
  wgAdm_(pin);
  name = String(name || '').trim();
  var f = from ? wgDay_(wgDate_(from)) : '0000', t = to ? wgDay_(wgDate_(to)) : '9999', inR = function (d) { var x = wgDay_(d); return x >= f && x <= t; };
  var C = wgCalc_(), tr = wgTable_('tr'), all = { cash: 0, exp: 0, trIn: 0, trOut: 0 };
  // الرصيد الكلي (من غير فلتر تاريخ)
  C.don.forEach(function (d) { if (String(d['وصل_لـ']).trim() === name && String(d['النوع']).trim() !== 'عيني') all.cash += wgNum_(d['المبلغ']); });
  C.exp.forEach(function (e) { if (String(e['صرفه']).trim() === name) all.exp += wgNum_(e['المبلغ']); });
  tr.forEach(function (x) { if (String(x['إلى']).trim() === name) all.trIn += wgNum_(x['المبلغ']); if (String(x['من']).trim() === name) all.trOut += wgNum_(x['المبلغ']); });
  var bal = all.cash + all.trIn - all.trOut - all.exp;
  var don = C.don.filter(function (d) { return String(d['وصل_لـ']).trim() === name && inR(d['التاريخ']); }).map(function (d) {
    return { d: wgDay_(d['التاريخ']), n: String(d['المتبرع'] || 'فاعل خير'), t: String(d['النوع']), i: String(d['الصنف']), q: wgNum_(d['الكمية']), a: wgNum_(d['المبلغ']) }; });
  var exp = C.exp.filter(function (e) { return String(e['صرفه']).trim() === name && inR(e['التاريخ']); }).map(function (e) {
    return { d: wgDay_(e['التاريخ']), t: String(e['النوع']), i: String(e['الصنف'] || ''), q: wgNum_(e['الكمية']), a: wgNum_(e['المبلغ']), note: String(e['ملاحظات'] || '') }; });
  var trs = tr.filter(function (x) { return (String(x['من']).trim() === name || String(x['إلى']).trim() === name) && inR(x['التاريخ']); }).map(function (x) {
    return { d: wgDay_(x['التاريخ']), f: String(x['من']), t: String(x['إلى']), a: wgNum_(x['المبلغ']) }; });
  var sum = function (a, k) { return a.reduce(function (s, x) { return s + (x[k] || 0); }, 0); };
  return { name: name, from: f === '0000' ? '' : f, to: t === '9999' ? '' : t, balance: Math.round(bal * 100) / 100,
    pCash: sum(don.filter(function (x) { return x.t !== 'عيني'; }), 'a'), pExp: sum(exp, 'a'),
    pTrIn: sum(trs.filter(function (x) { return x.t === name; }), 'a'), pTrOut: sum(trs.filter(function (x) { return x.f === name; }), 'a'),
    don: don, exp: exp, tr: trs };
}
function wagbaSave(pin, settings, items) {
  wgAdm_(pin);
  if (settings && typeof settings === 'object') {
    var sh = nxSheet_(WG.T_SET, WG_SET_HDR), t = nxRows_(sh);
    Object.keys(settings).forEach(function (k) {
      var ok = WG_DEF_SET.some(function (r) { return r[0] === k; }); if (!ok) return;
      var v = String(settings[k] == null ? '' : settings[k]).slice(0, 300), i = -1;
      t.rows.forEach(function (r, j) { if (String(r[0]).trim() === k) i = j; });
      if (i >= 0) sh.getRange(i + 2, 2).setValue(v); else sh.appendRow([k, v, '']);
    });
  }
  if (items && items.length) {
    var ish = nxSheet_(WG.T_ITEMS, WG_ITEM_HDR);
    ish.getRange(1, 1, 1, WG_ITEM_HDR.length).setValues([WG_ITEM_HDR]).setFontWeight('bold');
    var rows = items.slice(0, 40).map(function (x, i) {
      var n = String(x.name || '').trim(); if (!n) return null;
      var img = String(x.img || '').trim(); if (img && !/^https:\/\//.test(img)) img = '';
      return [i + 1, n.slice(0, 60), String(x.unit || '').slice(0, 20), wgNum_(x.req), wgNum_(x.price), img, x.show === false ? 'لا' : 'نعم', wgNum_(x.bought)];
    }).filter(Boolean);
    if (ish.getLastRow() > 1) ish.getRange(2, 1, ish.getLastRow() - 1, WG_ITEM_HDR.length).clearContent();
    ish.getRange(2, 1, rows.length, WG_ITEM_HDR.length).setValues(rows);
  }
  CacheService.getScriptCache().remove('wagbaPub');
  return { ok: true };
}

/* ---------- إشعارات وجبة الخير (بتتنادي من puScan) ---------- */
var WG_DAYS = ['الأحد', 'الاتنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
function wgScan_(old, snap, out) {
  var p; try { CacheService.getScriptCache().remove('wagbaPub'); p = wagbaPub(); } catch (e) { return; }
  if (!p.show) return;
  var w = { done: p.sheep.done, curNo: p.sheep.curNo, near: old && old.wg ? old.wg.near : 0, items: {}, live: old && old.wg ? old.wg.live : '' };
  p.items.forEach(function (i) { w.items[i.name] = i.pct >= 100; });
  var o = old && old.wg;
  if (o) {
    if (w.done > (o.done || 0)) out.push(['🐄 اكتملت الذبيحة رقم ' + w.done, 'الحمد لله — اكتملت الذبيحة رقم ' + w.done + ' من ' + p.sheep.goal + ' في وجبة الخير. شارك بسهم في الذبيحة اللي بعدها', '#wagba']);
    var nearN = wgNum_(wgSet_()['إشعار_الذبيحة_فاضل']) || 20;
    if (p.sheep.done < p.sheep.goal && p.sheep.cur > 0 && p.sheep.left <= nearN && w.near !== p.sheep.curNo) {
      out.push(['⏳ فاضل ' + p.sheep.left + ' سهم', 'وتكمل الذبيحة رقم ' + p.sheep.curNo + ' في وجبة الخير — السهم ' + p.sharePrice + ' ج', '#wagba']); w.near = p.sheep.curNo;
    }
    Object.keys(w.items).forEach(function (k) { if (w.items[k] && o.items && o.items[k] === false) out.push(['✅ اكتمل: ' + k, 'الحمد لله اكتمل صنف «' + k + '» في وجبة الخير — شوف الأصناف الناقصة', '#wagba']); });
  }
  // تذكير قبل البث (7:30 – 8 م بتوقيت مصر في أيام البث)
  var n = new Date(), day = WG_DAYS[Number(Utilities.formatDate(n, 'Africa/Cairo', 'u')) % 7], hm = Utilities.formatDate(n, 'Africa/Cairo', 'HH:mm'), today = Utilities.formatDate(n, 'Africa/Cairo', 'yyyy-MM-dd');
  var h = p.live.hour, from = ('0' + (h - 1)).slice(-2) + ':30', to = ('0' + h).slice(-2) + ':00';
  if (p.live.url && (!p.live.start || today >= p.live.start) && p.live.days.indexOf(day) >= 0 && hm >= from && hm < to && w.live !== today) {
    out.push(['🔴 البث المباشر بعد شوية', 'بث وجبة الخير الساعة ' + (h > 12 ? h - 12 : h) + ' م بتوقيت مصر (' + (h + 1 > 12 ? h + 1 - 12 : h + 1) + ' م السعودية) — استنونا على صفحة الجمعية', '#wagba']); w.live = today;
  }
  snap.wg = w;
}

/* ---------- بحث التوزيع بالاسم ---------- */
function tzSearch(pin, q) {
  user_(pin);
  q = norm_(q).trim(); if (q.length < 2) throw new Error('اكتب حرفين على الأقل');
  var t = table_('الأسر'), I = t.idx, d = q.replace(/\D/g, ''), digits = d.length >= 3 && d.length === q.replace(/\s/g, '').length;
  var toks = arN_(q).split(' ').filter(String), out = [];
  t.rows.forEach(function (r) {
    var fn = String(r[I['رقم_الملف']]).trim(); if (!fn) return;
    var nid = norm_(r[I['الرقم_القومي']]).replace(/\D/g, ''), ok;
    if (digits) ok = fn === d || (d.length >= 4 && nid.indexOf(d) >= 0);
    else { var n = arN_(r[I['اسم_رب_الأسرة']]); ok = toks.every(function (k) { return n.indexOf(k) >= 0; }); }
    if (ok) out.push({ fn: fn, name: String(r[I['اسم_رب_الأسرة']]), rg: String(r[I['منطقة_التوزيع']] || r[I['المنطقة']] || ''), nid4: nid.slice(-4), st: String(r[I['حالة_الملف']] || '') });
  });
  return { list: out.slice(0, 30), total: out.length };
}
