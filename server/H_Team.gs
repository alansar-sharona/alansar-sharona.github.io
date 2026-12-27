/**
 * منصة الأنصار — الجزء (ح): العطاءات للفريق + الصرف الجماعي + إلغاء الصرف + تفاعل الصفحة العامة
 *
 * - أي حد في الفريق (أي دور فعّال) يقدر يوزّع أي عطاء معتمد. أول تسليم في اليوم لكل عطاء → إشعار للإدارة «بدأ التوزيع».
 * - الفريق يقدر يقترح عطاء جديد → «مستني موافقة الإدارة» (مقفول ومش منشور) لحد ما الإدارة توافق.
 * - الإدارة بتتحكم في نشر العطاء على الصفحة العامة (عمود منشور_للعامة = لا → مش ظاهر).
 * - إلغاء صرف اتسجل بالغلط: الإدارة على طول — غيرهم طلب بيستنى موافقة الإدارة (تاب طلبات_إلغاء_الصرف).
 * - صرف جماعي: قائمة كل الأسر بحالتها للعطاء (dvList) وحفظ مجموعة مرة واحدة (dvBulk).
 * - إعجاب وتعليق على العطاءات والمنشورات في الصفحة العامة (تاب تفاعل_الصفحة).
 */
var DIST_ALL_ = true;          // التوزيع مفتوح لأي حساب فعّال (مش بس دور «توزيع»)
var ACT_TEAM_OK_ = false;      // بيتفتح مؤقتاً جوه actSave2/actList2 عشان الفريق يستخدم actSave/actList
var HT = {
  PEND: 'مستني موافقة الإدارة', OK: 'معتمد', REJ: 'مرفوض',
  ACT_COLS: ['حالة_الاعتماد', 'منشور_للعامة', 'أضافه'],
  T_CXL: 'طلبات_إلغاء_الصرف', CXL_HDR: ['رقم_الطلب', 'الوقت', 'رقم_التسليم', 'كود_النشاط', 'رقم_الملف', 'السبب', 'الطالب', 'الحالة', 'قرار_بواسطة', 'وقت_القرار'],
  T_RX: 'تفاعل_الصفحة', RX_HDR: ['المعرّف', 'الوقت', 'العنصر', 'النوع', 'الاسم', 'التعليق', 'الجهاز', 'يظهر']
};
function htAdmin_(u) { return u.role === 'مدير النظام' || u.role === 'إدارة'; }
function htSheet_(name, hdr) {
  var sh = ss_().getSheetByName(name);
  if (!sh) { sh = ss_().insertSheet(name); sh.appendRow(hdr); sh.setFrozenRows(1); sh.setRightToLeft(true); }
  return sh;
}
function htLog_(user, code, what, oldV, newV) {
  var lg = ss_().getSheetByName('سجل_التعديلات');
  if (lg) lg.appendRow([now_(), user, "'" + code, what, oldV == null ? '' : "'" + oldV, newV == null ? '' : "'" + newV]);
}

/* ---------- قراءة الشيتات مرة واحدة جوه الطلب (الصرف الجماعي بيفحص مئات الأسر) ---------- */
function htMemo_(fn) {
  var orig = table_, memo = {};
  table_ = function (name) { return memo[name] || (memo[name] = orig(name)); };
  try { return fn(memo); } finally { table_ = orig; }
}

/* ---------- العطاءات ---------- */
/** بديل actList: الإدارة زي ما هي + الفريق يشوف (من غير أزرار الإدارة) — ومعاه حالة الاعتماد والنشر وطلبات الإلغاء */
function actList2(pin) {
  var u = user_(pin, true), admin = htAdmin_(u), out;
  ACT_TEAM_OK_ = true;
  try { out = actList(pin); } finally { ACT_TEAM_OK_ = false; }
  var t = table_('الأنشطة'), I = t.idx, X = {};
  t.rows.forEach(function (r) {
    var c = String(r[I['كود_النشاط']] || '').trim(); if (!c) return;
    X[c] = { ap: 'حالة_الاعتماد' in I ? String(r[I['حالة_الاعتماد']] || '').trim() : '', pub: 'منشور_للعامة' in I ? String(r[I['منشور_للعامة']] || '').trim() : '',
             by: 'أضافه' in I ? String(r[I['أضافه']] || '').trim() : '' };
  });
  out.list.forEach(function (a) { var x = X[a.code] || {}; a.pend = x.ap === HT.PEND; a.rej = x.ap === HT.REJ; a.pub = x.pub !== 'لا'; a.by = x.by || ''; });
  if (!admin) out.list = out.list.filter(function (a) { return !a.rej && (!a.pend || a.by === u.name); });
  out.admin = admin; out.me = u.name;
  out.cxl = admin ? htCxlPending_() : [];
  return out;
}
/** بديل actSave: الإدارة زي ما هي (+ اعتماد/رفض/نشر) — الفريق يقترح عطاء جديد بس، ويستنى موافقة الإدارة */
function actSave2(pin, a) {
  var u = user_(pin, true), admin = htAdmin_(u); a = a || {};
  ensureCols_('الأنشطة', HT.ACT_COLS);
  if (!admin) {
    if (a.code) throw new Error('تعديل العطاء للإدارة بس — كلّم الإدارة');
    a.open = false; delete a.done;
    var res; ACT_TEAM_OK_ = true;
    try { res = actSave(pin, a); } finally { ACT_TEAM_OK_ = false; }
    htActSet_(res.code, { 'حالة_الاعتماد': HT.PEND, 'منشور_للعامة': 'لا', 'أضافه': u.name });
    try { notify_('عطاء مستني موافقة', u.name + ' اقترح عطاء جديد «' + String(a.name || '') + '» — وافق عليه أو ارفضه من إدارة العطاءات', u.name, res.code, true); } catch (e) {}
    res.pend = true;
    return res;
  }
  var extra = {}, ap = a.approve, pub = a.pub;
  delete a.approve; delete a.pub;
  var res2 = (a.code && Object.keys(a).length === 1) ? { ok: true, code: a.code, isNew: false } : actSave(pin, a);
  if (ap === true) { extra['حالة_الاعتماد'] = HT.OK; extra['مفتوح_للتوزيع'] = 'نعم'; }
  if (ap === false) { extra['حالة_الاعتماد'] = HT.REJ; extra['مفتوح_للتوزيع'] = 'لا'; extra['منشور_للعامة'] = 'لا'; }
  if (pub === true || pub === false) extra['منشور_للعامة'] = pub ? 'نعم' : 'لا';
  if (Object.keys(extra).length) {
    htActSet_(res2.code, extra);
    htLog_(u.name, res2.code, ap === true ? 'اعتماد عطاء' : ap === false ? 'رفض عطاء' : 'نشر عطاء', '', JSON.stringify(extra));
    if (ap === true || ap === false) {
      var by = htActGet_(res2.code)['أضافه'];
      if (by && typeof pushSafe_ === 'function') pushSafe_(ap ? '✅ العطاء اتوافق عليه' : '✖ العطاء اترفض', String(htActGet_(res2.code)['اسم_النشاط'] || ''), 'https://alansar-sharona.github.io/app/', 'name:' + by);
    }
  }
  try { CacheService.getScriptCache().remove('pubStats_v4'); } catch (e) {}
  return res2;
}
function htActRow_(code) {
  var t = table_('الأنشطة'), I = t.idx;
  for (var i = 0; i < t.rows.length; i++) if (String(t.rows[i][I['كود_النشاط']]).trim() === String(code)) return { t: t, i: i };
  throw new Error('العطاء مش موجود');
}
function htActGet_(code) { var x = htActRow_(code), o = {}; x.t.head.forEach(function (h, j) { if (h) o[h] = x.t.rows[x.i][j]; }); return o; }
function htActSet_(code, F) {
  var x = htActRow_(code), I = x.t.idx;
  Object.keys(F).forEach(function (k) { if (k in I) x.t.sh.getRange(x.i + 2, I[k] + 1).setValue(F[k]); });
}

/* ---------- إشعار «بدأ التوزيع» (أول تسليم في اليوم لكل عطاء) ---------- */
function dvStarted_(a, by) {
  try {
    var P = PropertiesService.getScriptProperties(), day = fmt_(now_(), 'yyyyMMdd'), k = 'DVS_' + day + '_' + a.code;
    if (P.getProperty(k)) return;
    P.setProperty(k, '1');
    Object.keys(P.getProperties()).forEach(function (x) { if (x.indexOf('DVS_') === 0 && x.indexOf('DVS_' + day + '_') !== 0) P.deleteProperty(x); });
    notify_('بدأ التوزيع', by + ' بدأ يوزّع «' + a.name + '» النهارده', by, a.code, false);
  } catch (e) {}
}

/* ---------- الصرف الجماعي ---------- */
/** كل الأسر بحالتها للعطاء: ok (مستحق) / reason / dup (استلم) — للقائمة اللي بيتعلّم منها */
function dvList(pin, code) {
  var u = user_(pin);
  return htMemo_(function (M) {
    var a = activities_()[code];
    if (!a) throw new Error('العطاء ده مش موجود');
    if (a.pend) throw new Error('العطاء ده مستني موافقة الإدارة');
    // التسليمات: صفوف العطاء ده بس (أسرع بكتير) — check_ بيدوّر بالكود أصلاً
    var d = table_('التسليمات'), cC = col_(d, 'كود_النشاط');
    M['التسليمات'] = { sh: d.sh, head: d.head, idx: d.idx, rows: d.rows.filter(function (r) { return String(r[cC]).trim() === code; }) };
    var f = table_('الأسر'), cF = col_(f, 'رقم_الملف'), out = [];
    f.rows.forEach(function (r, i) {
      var fn = String(r[cF]).trim(); if (!fn) return;
      var c = check_(a, { t: f, r: r, row: i + 2, method: 'صرف جماعي' });
      out.push({ fn: c.card.fn, name: c.card.name, rg: c.card.region, gr: c.card.grade, m: c.card.members, st: c.card.status,
                 ok: c.ok, reason: c.reason || '', dup: !!c.dup, dupId: c.dupId || '', qty: c.qty, pre: !!(c.listRow || c.kafala) });
    });
    return { act: { code: a.code, name: a.name, unit: a.unit, freq: a.freq, elig: a.elig, qty: a.qty }, items: out, admin: htAdmin_(u) };
  });
}
/** حفظ صرف مجموعة أسر مرة واحدة — items = [{fn, qty?}] — بيرجّع اللي اتسجل واللي اترفض وسببه */
function dvBulk(pin, code, items, note) {
  var u = user_(pin);
  if (!items || !items.length) throw new Error('مفيش أسر متعلّمة');
  if (items.length > 400) throw new Error('الحد 400 أسرة في المرة الواحدة');
  var lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    return htMemo_(function () {
      var a = activities_()[code];
      if (!a) throw new Error('العطاء ده مش موجود');
      if (a.pend) throw new Error('العطاء ده مستني موافقة الإدارة');
      var d = table_('التسليمات'), I = d.idx, t = now_(), dt = actDate_(a) || t, per = period_(a.freq, dt);
      var saved = [], failed = [], seen = {}, add = [];
      items.forEach(function (it) {
        var q = String(it && it.fn != null ? it.fn : it).trim();
        if (!q || seen[q]) return; seen[q] = 1;
        try {
          var fam = findFamily_(q);
          if (!fam) { failed.push({ fn: q, reason: 'مش لاقي الأسرة' }); return; }
          fam.method = 'صرف جماعي';
          var c = check_(a, fam);
          if (!c.ok) { failed.push({ fn: c.card.fn, name: c.card.name, reason: c.reason }); return; }
          var q2 = (it.qty === '' || it.qty == null) ? c.qty : Number(norm_(it.qty));
          var id;
          if (c.listRow && a.freq === 'مرة واحدة') {
            var rv = d.rows[c.listRow - 2];
            rv[I['التاريخ']] = dt; rv[I['الكمية']] = q2; rv[I['الحالة']] = 'تم التسليم'; rv[I['طريقة_التحقق']] = 'صرف جماعي';
            rv[I['المسلِّم']] = u.name; rv[I['الفترة']] = per ? "'" + per : ''; rv[I['وقت_التسجيل']] = t; if (note) rv[I['ملاحظات']] = note;
            d.sh.getRange(c.listRow, 1, 1, d.head.length).setValues([rv]);
            id = rv[I['رقم_التسليم']];
          } else {
            id = nextId_(d.rows, I['رقم_التسليم'], 'D');
            var row = new Array(d.head.length).fill('');
            row[I['رقم_التسليم']] = id; row[I['كود_النشاط']] = a.code; row[I['رقم_الملف']] = Number(c.card.fn) || c.card.fn;
            row[I['التاريخ']] = dt; row[I['الكمية']] = q2; row[I['الوحدة']] = a.unit; row[I['الحالة']] = 'تم التسليم';
            row[I['طريقة_التحقق']] = 'صرف جماعي'; row[I['المسلِّم']] = u.name; row[I['ملاحظات']] = note || '';
            row[I['الفترة']] = per ? "'" + per : ''; row[I['وقت_التسجيل']] = t;
            d.rows.push(row); add.push(row);
          }
          if (c.kafala) {
            var k = table_('صرف_الكفالات'), kr = new Array(k.head.length).fill('');
            kr[col_(k, 'رقم_الصرف')] = nextId_(k.rows, col_(k, 'رقم_الصرف'), 'S'); kr[col_(k, 'رقم_الكفالة')] = c.kafala.id;
            kr[col_(k, 'الشهر')] = "'" + per; kr[col_(k, 'المبلغ')] = q2; kr[col_(k, 'تاريخ_الصرف')] = t; kr[col_(k, 'المستلم')] = c.card.name;
            kr[col_(k, 'ملاحظات')] = 'صرف جماعي — ' + id + ' — ' + u.name;
            k.sh.appendRow(kr); k.rows.push(kr);
          }
          saved.push({ fn: c.card.fn, name: c.card.name, qty: q2, id: id });
        } catch (e) { failed.push({ fn: q, reason: e.message }); }
      });
      if (add.length) d.sh.getRange(d.sh.getLastRow() + 1, 1, add.length, d.head.length).setValues(add);
      SpreadsheetApp.flush();
      if (saved.length) { dvStarted_(a, u.name); try { CacheService.getScriptCache().remove('pubStats_v4'); } catch (e) {} }
      return { saved: saved, failed: failed, unit: a.unit, time: fmt_(t, 'hh:mm a') };
    });
  } finally { lock.releaseLock(); }
}

/* ---------- إلغاء صرف اتسجل بالغلط ---------- */
/** الإدارة: بيتلغي على طول. غيرهم: طلب بيستنى موافقة الإدارة */
function dvCancel(pin, id, reason) {
  var u = user_(pin, true); id = String(id || '').trim(); reason = String(reason || '').trim();
  if (!id) throw new Error('رقم التسليم مش موجود');
  if (!reason) throw new Error('اكتب سبب الإلغاء');
  var x = htDelivRow_(id);
  if (htAdmin_(u)) { htDoCancel_(id, u.name, reason); return { done: true }; }
  var sh = htSheet_(HT.T_CXL, HT.CXL_HDR), rows = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues() : [];
  if (rows.some(function (r) { return String(r[2]) === id && String(r[7]) === 'مستني'; })) return { pending: true, again: true };
  var rid = 'C' + fmt_(now_(), 'yyMMddHHmmss');
  sh.appendRow([rid, now_(), "'" + id, x.code, "'" + x.fn, reason, u.name, 'مستني', '', '']);
  try { notify_('طلب إلغاء صرف', u.name + ' طالب يلغي تسليم ملف ' + x.fn + ' في «' + x.actName + '» — السبب: ' + reason, u.name, rid, true); } catch (e) {}
  return { pending: true };
}
/** قرار الإدارة على طلب إلغاء */
function dvCancelDecide(pin, rid, approve) {
  var u = user_(pin, true); if (!htAdmin_(u)) throw new Error('القرار للإدارة بس');
  var sh = htSheet_(HT.T_CXL, HT.CXL_HDR), n = sh.getLastRow() - 1; if (n < 1) throw new Error('الطلب مش موجود');
  var v = sh.getRange(2, 1, n, 10).getValues();
  for (var i = 0; i < v.length; i++) if (String(v[i][0]) === String(rid)) {
    if (String(v[i][7]) !== 'مستني') throw new Error('الطلب ده اتاخد فيه قرار خلاص');
    if (approve) htDoCancel_(String(v[i][2]).replace(/^'/, ''), u.name, String(v[i][5]) + ' (طلب ' + v[i][6] + ')');
    sh.getRange(i + 2, 8, 1, 3).setValues([[approve ? 'اتلغى' : 'اترفض', u.name, now_()]]);
    if (typeof pushSafe_ === 'function') pushSafe_(approve ? '✅ إلغاء التسليم اتوافق عليه' : '✖ طلب إلغاء التسليم اترفض', 'ملف ' + String(v[i][4]).replace(/^'/, ''), 'https://alansar-sharona.github.io/tawzee/', 'name:' + v[i][6]);
    return { ok: true };
  }
  throw new Error('الطلب مش موجود');
}
function htCxlPending_() {
  var sh = ss_().getSheetByName(HT.T_CXL); if (!sh || sh.getLastRow() < 2) return [];
  var acts = activities_();
  return sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues().filter(function (r) { return String(r[7]) === 'مستني'; }).map(function (r) {
    return { rid: String(r[0]), at: r[1] instanceof Date ? fmt_(r[1], 'dd/MM hh:mm a') : String(r[1]), id: String(r[2]).replace(/^'/, ''), code: String(r[3]),
             act: acts[String(r[3])] ? acts[String(r[3])].name : String(r[3]), fn: String(r[4]).replace(/^'/, ''), reason: String(r[5]), by: String(r[6]) };
  });
}
function htDelivRow_(id) {
  var d = table_('التسليمات'), I = d.idx;
  for (var i = d.rows.length - 1; i >= 0; i--) if (String(d.rows[i][I['رقم_التسليم']]).trim() === id) {
    var r = d.rows[i], code = String(r[I['كود_النشاط']]).trim(), a = activities_()[code] || { name: code };
    if (String(r[I['الحالة']]).trim() !== 'تم التسليم') throw new Error('التسليم ده مش متسجل «تم التسليم» (يمكن اتلغى قبل كده)');
    return { d: d, i: i, r: r, code: code, a: a, actName: a.name, fn: String(r[I['رقم_الملف']]).trim() };
  }
  throw new Error('التسليم ده مش موجود');
}
function htDoCancel_(id, by, reason) {
  var lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var x = htDelivRow_(id), d = x.d, I = d.idx, r = x.r.slice(), a = x.a;
    // لو العطاء بكشف (الكشف فقط / مرة واحدة وفيه مدرجين) والأسرة ما لهاش صف كشف تاني → يرجع «مدرج بالكشف»
    var hasList = false, otherList = false;
    d.rows.forEach(function (y, j) {
      if (String(y[I['كود_النشاط']]).trim() !== x.code || String(y[I['الحالة']]).trim() !== 'مدرج بالكشف') return;
      hasList = true; if (String(y[I['رقم_الملف']]).trim() === x.fn) otherList = true;
    });
    var backToList = (a.elig === 'الكشف فقط' || (hasList && a.freq === 'مرة واحدة')) && !otherList;
    var old = JSON.stringify({ q: r[I['الكمية']], by: r[I['المسلِّم']], t: r[I['وقت_التسجيل']] instanceof Date ? fmt_(r[I['وقت_التسجيل']], 'yyyy-MM-dd HH:mm') : '' });
    if (backToList) {
      r[I['الحالة']] = 'مدرج بالكشف'; r[I['التاريخ']] = ''; r[I['طريقة_التحقق']] = 'ترحيل من كشف'; r[I['المسلِّم']] = ''; r[I['الفترة']] = ''; r[I['وقت_التسجيل']] = '';
    } else r[I['الحالة']] = 'ملغي';
    r[I['ملاحظات']] = [String(r[I['ملاحظات']] || '').trim(), 'اتلغى: ' + reason + ' — ' + by + ' — ' + fmt_(now_(), 'dd/MM/yyyy')].filter(String).join(' | ');
    d.sh.getRange(x.i + 2, 1, 1, d.head.length).setValues([r]);
    // صرف الكفالة اللي اتسجل مع التسليم ده
    var ks = ss_().getSheetByName('صرف_الكفالات');
    if (ks && ks.getLastRow() > 1) {
      var k = table_('صرف_الكفالات'), cN = k.idx['ملاحظات'];
      if (cN != null) for (var j = k.rows.length - 1; j >= 0; j--) if ((' ' + String(k.rows[j][cN]) + ' ').indexOf(' ' + id + ' ') >= 0) { k.sh.deleteRow(j + 2); break; }
    }
    htLog_(by, x.code, 'إلغاء تسليم ' + id + ' — ملف ' + x.fn + ' — ' + reason, old, backToList ? 'مدرج بالكشف' : 'ملغي');
    try { CacheService.getScriptCache().remove('pubStats_v4'); } catch (e) {}
    return true;
  } finally { lock.releaseLock(); }
}

/* ---------- تفاعل الصفحة العامة: إعجاب وتعليق ---------- */
/** key = «a:اسم العطاء|التاريخ» أو «p:لينك البوست» */
function pubReacts() {
  var C = CacheService.getScriptCache(), hit = C.get('pubReacts'); if (hit) return JSON.parse(hit);
  var sh = ss_().getSheetByName(HT.T_RX), out = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 8).getValues().forEach(function (r) {
    var k = String(r[2]); if (!k) return; var o = out[k] || (out[k] = { l: 0, c: [] });
    if (String(r[3]) === 'إعجاب') o.l++;
    else if (String(r[3]) === 'تعليق' && String(r[7]) !== 'لا') o.c.push({ n: String(r[4]).slice(0, 40), t: String(r[5]).slice(0, 400), d: r[1] instanceof Date ? fmt_(r[1], 'yyyy-MM-dd') : '' });
  });
  Object.keys(out).forEach(function (k) { out[k].c = out[k].c.slice(-30); });
  try { C.put('pubReacts', JSON.stringify(out), 60); } catch (e) {}
  return out;
}
function pubReact(key, kind, name, text, dev) {
  key = String(key || '').slice(0, 300); dev = String(dev || '').slice(0, 60);
  if (!/^[ap]:/.test(key)) throw new Error('طلب غير صحيح');
  if (!/^[\w-]{6,60}$/.test(dev)) throw new Error('طلب غير صحيح');
  var C = CacheService.getScriptCache(), rk = 'rx_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, dev));
  var cnt = Number(C.get(rk) || 0); if (cnt > 20) throw new Error('استنى شوية وجرّب تاني'); C.put(rk, String(cnt + 1), 600);
  var sh = htSheet_(HT.T_RX, HT.RX_HDR), lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    if (kind === 'like') {
      var n = sh.getLastRow() - 1, v = n > 0 ? sh.getRange(2, 3, n, 5).getValues() : [];
      for (var i = 0; i < v.length; i++) if (String(v[i][0]) === key && String(v[i][1]) === 'إعجاب' && String(v[i][4]) === dev) { sh.deleteRow(i + 2); C.remove('pubReacts'); return { liked: false }; }
      sh.appendRow(['L' + Date.now(), now_(), key, 'إعجاب', '', '', dev, '']); C.remove('pubReacts'); return { liked: true };
    }
    if (kind === 'comment') {
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 40); text = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 400);
      if (text.length < 2) throw new Error('اكتب تعليقك');
      if (/https?:\/\/|www\./i.test(text)) throw new Error('التعليق مينفعش يكون فيه لينكات');
      var id = 'M' + Date.now();
      sh.appendRow([id, now_(), key, 'تعليق', name || 'فاعل خير', text, dev, 'نعم']); C.remove('pubReacts');
      try { notify_('تعليق على الصفحة', (name || 'فاعل خير') + ': ' + text.slice(0, 120), name || 'زائر', id, false); } catch (e) {}
      return { ok: true };
    }
    throw new Error('طلب غير صحيح');
  } finally { lock.releaseLock(); }
}
/** الإدارة: آخر التعليقات + إخفاء/إظهار */
function rxList(pin) {
  var u = user_(pin, true); if (!htAdmin_(u)) throw new Error('للإدارة بس');
  var sh = ss_().getSheetByName(HT.T_RX); if (!sh || sh.getLastRow() < 2) return [];
  var n = sh.getLastRow() - 1, v = sh.getRange(2, 1, n, 8).getValues(), out = [];
  for (var i = v.length - 1; i >= 0 && out.length < 100; i--) if (String(v[i][3]) === 'تعليق')
    out.push({ id: String(v[i][0]), at: v[i][1] instanceof Date ? fmt_(v[i][1], 'dd/MM hh:mm a') : '', key: String(v[i][2]), name: String(v[i][4]), text: String(v[i][5]), show: String(v[i][7]) !== 'لا' });
  return out;
}
function rxHide(pin, id, show) {
  var u = user_(pin, true); if (!htAdmin_(u)) throw new Error('للإدارة بس');
  var sh = ss_().getSheetByName(HT.T_RX), n = sh ? sh.getLastRow() - 1 : 0; if (n < 1) throw new Error('مش موجود');
  var ids = sh.getRange(2, 1, n, 1).getValues();
  for (var i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(id)) { sh.getRange(i + 2, 8).setValue(show ? 'نعم' : 'لا'); CacheService.getScriptCache().remove('pubReacts'); return { ok: true }; }
  throw new Error('مش موجود');
}

/** إعداد مرة واحدة: الأعمدة والتابات + الكود المقترح يظهر للباحثين وفي المراجعة */
function setupTeam() {
  ensureCols_('الأنشطة', HT.ACT_COLS);
  ensureCols_('الأسر', ['عدد_الأيتام']);
  htSheet_(HT.T_CXL, HT.CXL_HDR); htSheet_(HT.T_RX, HT.RX_HDR);
  var sh = ss_().getSheetByName('إعدادات_التقييم'), msg = [];
  if (sh && sh.getLastRow() > 1) {
    var v = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
    v.forEach(function (r, i) { if (['مفعّل_للباحثين', 'يظهر_في_المراجعة'].indexOf(String(r[0]).trim()) >= 0) { sh.getRange(i + 2, 2).setValue('نعم'); msg.push(r[0] + ' = نعم'); } });
  }
  return 'تم: الأعمدة والتابات — ' + (msg.join(' | ') || 'مش لاقي إعدادات_التقييم');
}

/** كوبو: سؤال «عدد الأيتام» بعد «عدد المرضى» — بيتشغل مرة واحدة من المحرر (نسخة احتياطية الأول، وبيتخطى لو موجود) */
function zzKoboOrphans() {
  var tok = PropertiesService.getScriptProperties().getProperty('KOBO_TOKEN'), H = { Authorization: 'Token ' + tok };
  var U = NX.KOBO_BASE + '/api/v2/assets/' + KOBO_ASSET + '/';
  var a = JSON.parse(UrlFetchApp.fetch(U + '?format=json', { headers: H }).getContentText());
  var S = a.content.survey;
  function nm(x) { return x.name || x.$autoname || ''; }
  function idx(n) { for (var i = 0; i < S.length; i++) if (nm(S[i]) === n) return i; return -1; }
  if (idx('orphans') >= 0) { Logger.log('موجود خلاص'); return 'موجود خلاص'; }
  var js = JSON.stringify(a.content), bs = nxSheet_('كوبو_نسخة_احتياطية', ['الوقت', 'النسخة', 'جزء', 'المحتوى']), now = new Date();
  for (var q = 0, pt = 1; q < js.length; q += 40000, pt++) bs.appendRow([now, a.deployed_version_id, pt, js.slice(q, q + 40000)]);
  var at = idx('sick_n'); if (at < 0) throw new Error('مش لاقي sick_n');
  S.splice(at + 1, 0, { type: 'integer', name: 'orphans', label: ['عدد الأيتام (أطفال تحت 18 سنة والدهم متوفي)'], hint: ['اكتب 0 لو مفيش أيتام'],
    constraint: '. >= 0 and . <= ${members}', constraint_message: ['عدد الأيتام مينفعش يكون أكبر من عدد الأفراد'] });
  var r = UrlFetchApp.fetch(U + '?format=json', { method: 'patch', headers: H, contentType: 'application/json', payload: JSON.stringify({ content: a.content }), muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('patch ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  var v = JSON.parse(r.getContentText()).version_id;
  var d = UrlFetchApp.fetch(U + 'deployment/?format=json', { method: 'patch', headers: H, contentType: 'application/json', payload: JSON.stringify({ active: true, version_id: v }), muteHttpExceptions: true });
  Logger.log('deploy ' + d.getResponseCode() + ' ' + d.getContentText().slice(0, 300));
  return 'deploy ' + d.getResponseCode();
}

/** كوبو: شيل سؤال «عدد الأيتام» (قرار أحمد 12/12 — العدد بيتحسب لوحده من الحالة الاجتماعية وأفراد الأسرة) */
function zzKoboOrphansRemove() {
  var tok = PropertiesService.getScriptProperties().getProperty('KOBO_TOKEN'), H = { Authorization: 'Token ' + tok };
  var U = NX.KOBO_BASE + '/api/v2/assets/' + KOBO_ASSET + '/';
  var a = JSON.parse(UrlFetchApp.fetch(U + '?format=json', { headers: H }).getContentText());
  var S = a.content.survey, i = -1;
  for (var k = 0; k < S.length; k++) if ((S[k].name || S[k].$autoname) === 'orphans') i = k;
  if (i < 0) { Logger.log('مش موجود'); return 'مش موجود'; }
  var js = JSON.stringify(a.content), bs = nxSheet_('كوبو_نسخة_احتياطية', ['الوقت', 'النسخة', 'جزء', 'المحتوى']), now = new Date();
  for (var q = 0, pt = 1; q < js.length; q += 40000, pt++) bs.appendRow([now, a.deployed_version_id, pt, js.slice(q, q + 40000)]);
  S.splice(i, 1);
  var r = UrlFetchApp.fetch(U + '?format=json', { method: 'patch', headers: H, contentType: 'application/json', payload: JSON.stringify({ content: a.content }), muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error('patch ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 300));
  var v = JSON.parse(r.getContentText()).version_id;
  var d = UrlFetchApp.fetch(U + 'deployment/?format=json', { method: 'patch', headers: H, contentType: 'application/json', payload: JSON.stringify({ active: true, version_id: v }), muteHttpExceptions: true });
  Logger.log('deploy ' + d.getResponseCode());
  return 'deploy ' + d.getResponseCode();
}

/* ===== استعلام تكافل وكرامة (27/12) — الفريق بيستعلم من موقع الوزارة من مصر ويسجّل النتيجة هنا ===== */
var TK_TAB = 'استعلام_تكافل', TK_HDR = ['الرقم_القومي', 'رقم_الملف', 'الاسم', 'الصلة', 'النتيجة', 'المبلغ', 'ملاحظات', 'تاريخ_الاستعلام', 'بواسطة'];
function tkUser_(pin) { var u = user_(pin, true); if (!(htAdmin_(u) || u.role === 'باحث')) throw new Error('للإدارة والباحثين بس'); return u; }
function tkRead_() {
  var sh = htSheet_(TK_TAB, TK_HDR), v = sh.getDataRange().getValues(), o = {};
  for (var i = 1; i < v.length; i++) { var n = String(v[i][0]).replace(/\D/g, ''); if (n) o[n] = { row: i + 1, fn: String(v[i][1]).replace(/^'/, ''), res: String(v[i][4]), amt: Number(v[i][5]) || 0, note: String(v[i][6] || ''), at: v[i][7] instanceof Date ? fmt_(v[i][7], 'yyyy-MM-dd') : String(v[i][7] || ''), by: String(v[i][8] || '') }; }
  return { sh: sh, o: o };
}
function tkList(pin) {
  tkUser_(pin);
  var t = table_('الأسر'), I = t.idx, M = table_('أفراد_الأسرة'), MI = M.idx, R = tkRead_().o, out = [], fam = {};
  var g = function (r, I, k) { return k in I ? String(r[I[k]] == null ? '' : r[I[k]]).replace(/^'/, '').trim() : ''; };
  var nid = function (s) { s = String(s || '').replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }).replace(/\D/g, ''); return s; };
  t.rows.forEach(function (r) {
    var fn = g(r, I, 'رقم_الملف'), st = g(r, I, 'حالة_الملف'); if (!fn || st === 'محذوف' || st === 'متوفى') return;
    var zn = g(r, I, 'منطقة_التوزيع') || g(r, I, 'المنطقة'), n = nid(g(r, I, 'الرقم_القومي'));
    fam[fn] = { zn: zn, st: st, tk: Number(g(r, I, 'تكافل_وكرامة')) || 0 };
    out.push({ fn: fn, zn: zn, st: st, name: g(r, I, 'اسم_رب_الأسرة'), rel: 'رب الأسرة', nid: n, ok: /^[23]\d{13}$/.test(n), h: 1 });
  });
  M.rows.forEach(function (r) {
    var fn = g(r, MI, 'رقم_الملف'); if (!fam[fn]) return;
    var n = nid(g(r, MI, 'الرقم_القومي'));
    out.push({ fn: fn, zn: fam[fn].zn, st: fam[fn].st, name: g(r, MI, 'الاسم'), rel: g(r, MI, 'صلة_القرابة'), nid: n, ok: /^[23]\d{13}$/.test(n), h: 0 });
  });
  out.forEach(function (x) { var q = x.ok && R[x.nid]; if (q) { x.res = q.res; x.amt = q.amt; x.note = q.note; x.at = q.at; x.by = q.by; } x.ftk = fam[x.fn].tk; });
  return out;
}
function tkSave(pin, d) {
  var u = tkUser_(pin), lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    var n = String(d.nid || '').replace(/\D/g, ''), fn = String(d.fn || '').trim();
    if (!/^[23]\d{13}$/.test(n)) throw new Error('الرقم القومي لازم يكون 14 رقم');
    var RES = ['مستفيد', 'غير مستفيد', 'موقوف', 'مرفوض'];
    if (RES.indexOf(d.res) < 0) throw new Error('اختار النتيجة');
    var amt = d.res === 'مستفيد' ? Math.max(0, Math.round(Number(d.amt) || 0)) : 0;
    if (d.res === 'مستفيد' && !amt) throw new Error('اكتب المبلغ');
    var T = tkRead_(), sh = T.sh, row = [ "'" + n, "'" + fn, String(d.name || ''), String(d.rel || ''), d.res, amt, String(d.note || '').slice(0, 300), now_(), u.name ];
    if (T.o[n]) sh.getRange(T.o[n].row, 1, 1, row.length).setValues([row]); else sh.appendRow(row);
    T.o[n] = { fn: fn, res: d.res, amt: amt };
    // مجموع تكافل الأسرة = مجموع المستفيدين من أفرادها (رب الأسرة + التابعين)
    var t = table_('الأسر'), I = t.idx, ri = -1;
    for (var i = 0; i < t.rows.length; i++) if (String(t.rows[i][I['رقم_الملف']]).replace(/^'/, '').trim() === fn) { ri = i; break; }
    if (ri < 0) return { ok: true, ftk: null };
    var M = table_('أفراد_الأسرة'), MI = M.idx, ids = [String(t.rows[ri][I['الرقم_القومي']]).replace(/\D/g, '')];
    M.rows.forEach(function (r) { if (String(r[MI['رقم_الملف']]).replace(/^'/, '').trim() === fn) ids.push(String(r[MI['الرقم_القومي']]).replace(/\D/g, '')); });
    ids = ids.filter(function (x) { return /^[23]\d{13}$/.test(x); });
    var tot = 0, all = true; ids.forEach(function (x) { var q = T.o[x]; if (!q) all = false; else if (q.res === 'مستفيد') tot += q.amt; });
    var cur = Number(t.rows[ri][I['تكافل_وكرامة']]) || 0, upd = null;
    if ((tot > 0 || all) && tot !== cur) {
      var r = ri + 2, dlt = tot - cur;
      t.sh.getRange(r, I['تكافل_وكرامة'] + 1).setValue(tot || '');
      ['مجموع_الإيرادات', 'صافي_الدخل'].forEach(function (k) { if (k in I) { var v = Number(t.rows[ri][I[k]]) || 0; t.sh.getRange(r, I[k] + 1).setValue(v + dlt); } });
      if ('تاريخ_آخر_تحديث' in I) t.sh.getRange(r, I['تاريخ_آخر_تحديث'] + 1).setValue(now_());
      htLog_(u.name + ' (استعلام تكافل)', fn, 'تكافل_وكرامة', cur, tot); upd = tot;
    }
    return { ok: true, ftk: upd === null ? cur : upd, changed: upd !== null };
  } finally { lock.releaseLock(); }
}
