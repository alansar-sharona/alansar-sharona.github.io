/**
 * تعديلات كوبو المستنية (README خطوات 2–7) — بتتشغل مرة واحدة من محرر Apps Script ثم تتمسح.
 * بتعمل نسخة احتياطية في تاب «كوبو_نسخة_احتياطية» قبل أي تعديل، وبتتخطى أي حاجة موجودة خلاص.
 */
function zzKoboPending() {
  var tok = PropertiesService.getScriptProperties().getProperty('KOBO_TOKEN'), H = { Authorization: 'Token ' + tok };
  var U = NX.KOBO_BASE + '/api/v2/assets/' + KOBO_ASSET + '/';
  var a = JSON.parse(UrlFetchApp.fetch(U + '?format=json', { headers: H }).getContentText());
  var js = JSON.stringify(a.content), bs = nxSheet_('كوبو_نسخة_احتياطية', ['الوقت', 'النسخة', 'جزء', 'المحتوى']), now = new Date();
  for (var q = 0, pt = 1; q < js.length; q += 40000, pt++) bs.appendRow([now, a.deployed_version_id, pt, js.slice(q, q + 40000)]);
  var S = a.content.survey, C = a.content.choices, log = [];
  function nm(x) { return x.name || x.$autoname || ''; }
  function idx(n) { for (var i = 0; i < S.length; i++) if (nm(S[i]) === n) return i; return -1; }
  function endOf(g) { var i = idx(g), d = 0; for (var k = i; k < S.length; k++) { var t = S[k].type; if (/^begin_/.test(t)) d++; if (/^end_/.test(t)) { d--; if (d === 0) return k; } } return -1; }
  function row(o) { var r = { type: o.type, name: o.name }; if (o.label) r.label = [o.label]; if (o.hint) r.hint = [o.hint];
    ['relevant', 'required', 'constraint', 'appearance', 'repeat_count'].forEach(function (k) { if (o[k]) r[k] = o[k]; });
    if (o.cm) r.constraint_message = [o.cm]; return r; }
  function ins(at, rows) { S.splice.apply(S, [at, 0].concat(rows)); }

  // 5) الأقارب: relative_fn / relative_rel ← relative_n + repeat relatives_r
  if (idx('relative_n') < 0) {
    ['relative_fn', 'relative_rel'].forEach(function (n) { var i = idx(n); if (i >= 0) S.splice(i, 1); });
    ins(idx('relative') + 1, [row({ type: 'integer', name: 'relative_n', label: 'عدد الأقارب اللي ليهم أبحاث في الجمعية', hint: 'اكتب العدد، وهتظهرلك خانة لكل قريب',
      relevant: "${relative} = 'yes'", required: 'true', constraint: '. >= 1 and . <= 10', cm: 'من 1 لـ 10' })]);
    ins(endOf('g_family') + 1, [
      row({ type: 'begin_repeat', name: 'relatives_r', label: 'الأقارب اللي ليهم أبحاث في الجمعية', relevant: "${relative} = 'yes'", repeat_count: '${relative_n}' }),
      row({ type: 'text', name: 'rel_id', label: 'رقم ملف القريب أو رقمه القومي', required: 'true', constraint: "regex(., '^([0-9]{5}|[23][0-9]{13})$')", cm: 'رقم الملف 5 أرقام، أو الرقم القومي 14 رقم', appearance: 'numbers' }),
      row({ type: 'text', name: 'rel_rel', label: 'صلة القرابة', required: 'true' }),
      { type: 'end_repeat' }]);
    log.push('relatives');
  }
  // 6) خانات «أخرى»
  [['m_rel', 'm_rel_other', 'اكتب صلة القرابة', "${m_rel} = 'other'"],
   ['appliances', 'appliances_other', 'أجهزة تانية (اكتبها)', "selected(${appliances}, 'other')"],
   ['inc_other', 'inc_other_desc', 'الدخل الآخر ده إيه؟', "selected(${income}, 'other')"]].forEach(function (x) {
    if (idx(x[1]) >= 0 || idx(x[0]) < 0) return;
    ins(idx(x[0]) + 1, [row({ type: 'text', name: x[1], label: x[2], relevant: x[3], required: 'true' })]); log.push(x[1]);
  });
  var ad = idx('assets_desc'); if (ad >= 0 && S[ad].required !== "selected(${assets}, 'other')") { S[ad].required = "selected(${assets}, 'other')"; log.push('assets_desc'); }
  // 7) مرفقات أخرى بعد آخر صفحة للاستمارة الورقية
  if (idx('att_n') < 0) {
    var last = idx('paper_p6') >= 0 ? idx('paper_p6') : idx('paper_p2'), px = S[idx('doc_ids')].parameters, A = [row({ type: 'integer', name: 'att_n', label: 'عدد المرفقات الأخرى (لحد 7)',
      hint: 'أي مستند تاني: روشتة، تقرير طبي، عقد إيجار… اكتب العدد وهتظهر خانة رفع لكل واحد', constraint: '. >= 0 and . <= 7', cm: 'من 0 لـ 7' })];
    for (var k = 1; k <= 7; k++) { var r = row({ type: 'image', name: 'att_' + k, label: 'مرفق ' + k, relevant: 'coalesce(${att_n},0) >= ' + k }); if (px) r.parameters = px; A.push(r); }
    ins(last + 1, A); log.push('attachments');
  }
  // 2–4) الاختيارات: المناطق + حالة المبنى
  function hasC(l, n) { return C.some(function (c) { return c.list_name === l && c.name === n; }); }
  function cIdx(l, n) { for (var i = 0; i < C.length; i++) if (C[i].list_name === l && C[i].name === n) return i; return -1; }
  function lastC(l) { var j = -1; C.forEach(function (c, i) { if (c.list_name === l) j = i; }); return j; }
  function addC(l, n, lab, extra, at) { if (hasC(l, n)) return; var tpl = C[lastC(l)], c = JSON.parse(JSON.stringify(tpl)); delete c.$kuid; delete c.$autovalue; delete c.$autoname;
    c.name = n; c.label = [lab]; for (var k in extra) c[k] = extra[k]; C.splice(at == null ? lastC(l) + 1 : at, 0, c); log.push(l + ':' + n); }
  addC('region', 'oqda', 'العقدة (5)', {}); addC('region', 'salam', 'عزبة السلام (6)', {});
  var zf = (function () { var z = C[lastC('zone')]; for (var k in z) if (['list_name', 'name', 'label', '$kuid', '$autovalue', '$autoname'].indexOf(k) < 0) return k; return 'region'; })();
  var o1 = {}; o1[zf] = 'oqda'; addC('zone', 'oqda', 'العقدة', o1); var o2 = {}; o2[zf] = 'salam'; addC('zone', 'salam', 'عزبة السلام', o2);
  var bi = cIdx('bstate', 'bad'); if (bi >= 0) { C[bi].label = ['آيل للسقوط']; addC('bstate', 'poor', 'رديء / سيء', {}, bi); }

  Logger.log('changes: ' + log.join(', ') + ' — zone filter col: ' + zf);
  if (!log.length) { Logger.log('مفيش تعديلات — كله موجود'); return; }
  var r = UrlFetchApp.fetch(U + '?format=json', { method: 'patch', headers: H, contentType: 'application/json', payload: JSON.stringify({ content: a.content }), muteHttpExceptions: true });
  Logger.log('patch ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200)); if (r.getResponseCode() >= 300) return;
  var v = JSON.parse(r.getContentText()).version_id;
  var d = UrlFetchApp.fetch(U + 'deployment/?format=json', { method: 'patch', headers: H, contentType: 'application/json', payload: JSON.stringify({ active: true, version_id: v }), muteHttpExceptions: true });
  Logger.log('deploy ' + d.getResponseCode() + ' ' + d.getContentText().slice(0, 400));
}
