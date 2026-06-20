/* ────────────────────────────────────────────────────────────
 * Mock HIS UI · 医生工作站 (演示)
 *  - 全部数据从 PostgREST (/api/his/*) 动态拉取
 *  - 医嘱录入 tab 激活时调 CDS-Hook /api/cds-hooks/order-sign
 *  - 采纳建议时 POST /api/cds-hooks/adopt + INSERT mock_his.order_long
 *  - 不引入框架，纯 vanilla JS，零依赖
 * ────────────────────────────────────────────────────────────*/

const HIS_API   = '/api/his';
const CDS_API   = '/api/cds-hooks';
const HEADERS_R = { 'Accept-Profile': 'mock_his' };
const HEADERS_W = { 'Content-Profile': 'mock_his', 'Content-Type': 'application/json', 'Prefer': 'return=representation' };

const TABS = [
  { key: 'orders',   icon: 'fa-file-medical',  label: '住院医嘱' },
  { key: 'rx',       icon: 'fa-pills',          label: '处方' },
  { key: 'admit',    icon: 'fa-notes-medical',  label: '入院病历' },
  { key: 'progress', icon: 'fa-clipboard',      label: '病程记录' },
  { key: 'lab',      icon: 'fa-vials',          label: '检验报告' },
  { key: 'exam',     icon: 'fa-x-ray',          label: '影像资料' },
  { key: 'consult',  icon: 'fa-user-doctor',    label: '会诊' },
  { key: 'vital',    icon: 'fa-heart-pulse',    label: '体征' },
  { key: 'charge',   icon: 'fa-file-invoice',   label: '费用' },
];

const state = {
  patients: [],
  currentPatient: null,
  currentAdmission: null,
  currentTab: 'orders',
  cdsCards: [],
  cdsStatusCards: [],
  cdsIndex: 0,
  cdsDismissed: new Set(),
  cdsDrawerCards: [],
  cdsDrawerHistoryCards: [],
  cdsHookBusy: false,
  cdsLastSignature: '',
  cdsDockCollapsed: false,
  cdsPollTimer: null,
  confirmAction: null,
  data: {                   // 按 tab key 缓存
    orders_long: [], orders_temp: [], rx: [],
    progress: [], lab: [], exam: [], consult: [], vital: [], charge: [],
  },
};
let toastTimer = null;

/* ── 工具 ──────────────────────────────────────────────────── */
const $ = (s) => document.querySelector(s);
const escapeHtml = (s) => (s ?? '').toString()
  .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const fmt = (ts, withTime = true) => {
  if (!ts) return '—';
  const d = new Date(ts);
  if (isNaN(d)) return '—';
  const pad = (n) => String(n).padStart(2,'0');
  const base = `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  return withTime ? `${base} ${pad(d.getHours())}:${pad(d.getMinutes())}` : base;
};
const toLocalInputValue = (d = new Date()) => {
  const pad = (n) => String(n).padStart(2,'0');
  return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
function toast(text, tone = 'ok') {
  const el = $('#hisToast');
  if (!el) return;
  el.className = `his-toast active ${tone}`;
  el.innerHTML = String(text).replace(/\n/g, '<br>');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.className = 'his-toast';
    el.textContent = '';
  }, tone === 'warn' ? 4200 : 3200);
}
const ageOf = (birthDate) => {
  if (!birthDate) return '—';
  const d = new Date(birthDate);
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (1000*60*60*24*365.25));
};
const setStatus = (msg) => { $('#statusInfo').textContent = msg; };
const setUpdated = () => { $('#lastUpdate').textContent = '更新于 ' + fmt(new Date()); };
const normalizeDrugName = (name) => String(name || '')
  .replace(/^停用：/, '')
  .replace(/^调整\/复核：/, '')
  .replace(/\s+/g, '')
  .trim();
const isPpiOrder = (o) => o?.category === '药品' && /泮托拉唑|奥美拉唑|艾司奥美拉唑|埃索美拉唑|兰索拉唑|雷贝拉唑/i.test(o.item_name || '');
const isPlatformTrackedOrder = (o) => isPpiOrder(o) && /药学平台|PPI|主动提醒|药师/.test(`${o.remark || ''}${o.source_recommendation_id || ''}`);
const cdsCardsForOrderStatus = () => [...(state.cdsStatusCards || []), ...(state.cdsDrawerCards || []), ...(state.cdsCards || [])]
  .filter(Boolean)
  .filter((card, idx, arr) => arr.findIndex((item) => String(item.recommendationId || item.id) === String(card.recommendationId || card.id)) === idx);
const cardDecision = (card) => String(card?.decision || '').trim();
const cardHandled = (card) => card?.handled === true || card?.status === 'adopted';
const cardReviewedDrug = (card) => normalizeDrugName(card?.reviewedOrder?.drug || card?.drug || '');
const compactIds = (values) => values
  .filter((v) => v !== undefined && v !== null && v !== '')
  .map(String);
const orderLinkIds = (order) => compactIds([order?.id, order?.source_recommendation_id, order?.source_adoption_id]);
const cardLinkIds = (card) => compactIds([
  card?.recommendationId,
  card?.id,
  card?.adoptionId,
  card?.hisOrderId,
  card?.sourceOrderId,
]);
const cardExplicitHisOrderIds = (card) => compactIds([card?.hisOrderId, card?.sourceOrderId]);
const directCardOrderMatch = (card, order) => {
  const orderIds = orderLinkIds(order);
  if (!orderIds.length) return false;
  return cardLinkIds(card).some((id) => orderIds.includes(id));
};
const drugCardOrderMatch = (card, order) => {
  const orderDrug = normalizeDrugName(order?.item_name);
  if (!orderDrug) return false;
  // 住院诊查卡携带多药清单(irDrugs)；其余卡用单一 reviewedOrder.drug
  const drugs = [cardReviewedDrug(card), ...((card?.irDrugs) || []).map(normalizeDrugName)].filter(Boolean);
  return drugs.some((drug) => drug.includes(orderDrug) || orderDrug.includes(drug));
};
const cardMatchesOrder = (card, order) => {
  if (!card || !order) return false;
  if (directCardOrderMatch(card, order)) return true;
  // 有明确 HIS 医嘱来源的卡片必须精确匹配，避免把历史 PPI 建议挂到当前同名医嘱。
  if (cardExplicitHisOrderIds(card).length > 0) return false;
  return drugCardOrderMatch(card, order);
};
const orderReviewCard = (order) => {
  if (!order) return null;
  const cards = cdsCardsForOrderStatus();
  const direct = cards.find((card) => directCardOrderMatch(card, order));
  if (direct) return direct;
  return cards.find((card) => cardMatchesOrder(card, order)) || null;
};
const historyEntries = (remark) => String(remark || '')
  .split('\n')
  .map((line) => line.trim())
  .filter(Boolean)
  .map((line) => {
    const m = line.match(/^\[([^\]]+)\]\s*(.*)$/);
    return m ? { title: m[1], detail: m[2] || '—' } : { title: '备注', detail: line };
  });
const latestHistoryIndex = (entries, keyword) => {
  for (let i = entries.length - 1; i >= 0; i -= 1) {
    if (entries[i].title.includes(keyword)) return i;
  }
  return -1;
};
const isOrderPaused = (o) => {
  if (!o || o.status !== 'active') return false;
  const entries = historyEntries(o.remark);
  const pauseIdx = latestHistoryIndex(entries, '暂停执行');
  const resumeIdx = latestHistoryIndex(entries, '恢复执行');
  return pauseIdx >= 0 && pauseIdx > resumeIdx;
};
const doctorName = () => state.currentAdmission?.attending_doctor || '测医师A';
const opStamp = (action, detail) => `[${action} ${fmt(new Date())}] ${doctorName()}：${detail || '医生操作'}`;

async function getJson(path) {
  const r = await fetch(HIS_API + path, { headers: HEADERS_R });
  if (!r.ok) throw new Error(`${path} ${r.status}`);
  return r.json();
}

/* ── 启动 ──────────────────────────────────────────────────── */
const app = {
  async init() {
    // 时钟
    setInterval(() => { $('#nowTime').textContent = fmt(new Date()); }, 1000);
    $('#nowTime').textContent = fmt(new Date());

    // tab bar 渲染
    const tb = $('#tabBar');
    tb.innerHTML = TABS.map(t =>
      `<div class="tab" data-tab="${t.key}"><i class="fa-solid ${t.icon}"></i> ${t.label}</div>`
    ).join('');
    tb.querySelectorAll('.tab').forEach(el => {
      el.addEventListener('click', () => app.switchTab(el.dataset.tab));
    });

    // 左侧 nav 高亮联动
    document.querySelectorAll('.nav-item[data-tab]').forEach(el => {
      el.addEventListener('click', () => app.switchTab(el.dataset.tab));
    });
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      app.closeTopLayer();
    });

    // 拉患者
    try {
      state.patients = await getJson('/patient?select=id,patient_no,name,gender,birth_date,allergy_history&order=id.asc');
      const sel = $('#patientSelect');
      sel.innerHTML = state.patients.map(p =>
        `<option value="${p.id}">${escapeHtml(p.name)} · ${escapeHtml(p.patient_no)} · ${p.gender} ${ageOf(p.birth_date)}岁</option>`
      ).join('');
      sel.addEventListener('change', () => app.selectPatient(Number(sel.value)));

      if (state.patients[0]) await app.selectPatient(state.patients[0].id);
    } catch (e) {
      $('#sectionPanel').innerHTML = `<div class="empty">数据库连接失败：${escapeHtml(e.message)}</div>`;
    }
  },

  /* ── 切换患者 ─────────────────────────────────────────── */
  async selectPatient(pid) {
    setStatus('正在加载患者数据…');
    state.currentPatient = state.patients.find(p => p.id === pid);
    state.cdsDismissed = app.loadDismissedCds();
    state.cdsCards = [];
    state.cdsStatusCards = [];
    state.cdsIndex = 0;
    state.cdsLastSignature = '';
    state.cdsDockCollapsed = false;  // 切换患者重置收起态，新患者建议可自动弹

    // 取最新住院记录
    const admissions = await getJson(`/admission?patient_id=eq.${pid}&order=admit_date.desc&limit=1`);
    state.currentAdmission = admissions[0];

    // 渲染头条
    app.renderPatientBar();

    // 拉所有维度数据（并行）
    const aid = state.currentAdmission?.id;
    if (!aid) {
      $('#sectionPanel').innerHTML = `<div class="empty">该患者无住院记录</div>`;
      setStatus('无住院记录');
      return;
    }
    const [diag, ol, ot, rx, pn, lr, er, cs, vs, ci] = await Promise.all([
      getJson(`/diagnosis?admission_id=eq.${aid}&order=diag_type.asc`),
      getJson(`/order_long?admission_id=eq.${aid}&order=start_at.desc`),
      getJson(`/order_temp?admission_id=eq.${aid}&order=exec_at.desc`),
      getJson(`/prescription?admission_id=eq.${aid}&order=prescribed_at.desc`),
      getJson(`/progress_note?admission_id=eq.${aid}&order=recorded_at.desc`),
      getJson(`/lab_report?admission_id=eq.${aid}&order=reported_at.desc`),
      getJson(`/exam_report?admission_id=eq.${aid}&order=reported_at.desc`),
      getJson(`/consultation?admission_id=eq.${aid}&order=requested_at.desc`),
      getJson(`/vital_sign?admission_id=eq.${aid}&order=measured_at.desc&limit=200`),
      getJson(`/charge_item?admission_id=eq.${aid}&order=charged_at.desc&limit=200`),
    ]);
    state.data = { diag, orders_long: ol, orders_temp: ot, rx, progress: pn, lab: lr, exam: er, consult: cs, vital: vs, charge: ci };

    setStatus(`已加载 ${ol.length+ot.length} 医嘱 / ${rx.length} 处方 / ${lr.length} 检验 / ${er.length} 影像 / ${pn.length} 病程`);
    setUpdated();
    app.switchTab(state.currentTab);
  },

  /* ── 渲染患者头条 ─────────────────────────────────── */
  renderPatientBar() {
    const p = state.currentPatient;
    const a = state.currentAdmission;
    if (!p || !a) { $('#patientBar').innerHTML = '<div class="patient-field">无患者</div>'; return; }
    const riskClass = a.risk_assessment === '高危' ? '' : a.risk_assessment === '中危' ? 'mid' : 'low';
    const primaryDiag = (state.data.diag || []).find(d => d.diag_type === 'primary');
    $('#patientBar').innerHTML = `
      <div class="patient-field"><span class="patient-label">姓名</span><span class="patient-val">${escapeHtml(p.name)}</span></div>
      <div class="patient-field"><span class="patient-label">性别/年龄</span><span class="patient-val">${escapeHtml(p.gender)} / ${ageOf(p.birth_date)}岁</span></div>
      <div class="patient-field"><span class="patient-label">住院号</span><span class="patient-val">${escapeHtml(a.inpatient_no)}</span></div>
      <div class="patient-field"><span class="patient-label">床号</span><span class="patient-val">${escapeHtml(a.bed_no)}</span></div>
      <div class="patient-field"><span class="patient-label">科室</span><span class="patient-val">${escapeHtml(a.dept_name)}</span></div>
      <div class="patient-field"><span class="patient-label">主管医师</span><span class="patient-val">${escapeHtml(a.attending_doctor)}（${escapeHtml(a.attending_title || '')}）</span></div>
      <div class="patient-field"><span class="patient-label">主要诊断</span><span class="patient-val highlight">${escapeHtml(primaryDiag?.diag_name || a.admit_diagnosis || '—')}</span></div>
      <div class="patient-field"><span class="patient-label">入院日期</span><span class="patient-val">${fmt(a.admit_date, false)}</span></div>
      <div class="patient-field"><span class="patient-label">风险</span><span class="badge-risk ${riskClass}">${escapeHtml(a.risk_assessment || '—')}</span></div>
    `;
  },

  /* ── 切换 tab ─────────────────────────────────────── */
  switchTab(key) {
    state.currentTab = key;
    document.querySelectorAll('.tab').forEach(el => el.classList.toggle('active', el.dataset.tab === key));
    document.querySelectorAll('.nav-item[data-tab]').forEach(el => el.classList.toggle('active', el.dataset.tab === key));

    const panel = $('#sectionPanel');
    const a = state.currentAdmission;
    if (!a) { panel.innerHTML = `<div class="empty">请选择患者</div>`; return; }
    if (key !== 'orders') app.stopCdsPolling();
    switch (key) {
      case 'orders':   panel.innerHTML = app.renderOrders();   app.startCdsPolling(); break;
      case 'rx':       panel.innerHTML = app.renderRx();       break;
      case 'admit':    panel.innerHTML = app.renderAdmit();    break;
      case 'progress': panel.innerHTML = app.renderProgress(); break;
      case 'lab':      panel.innerHTML = app.renderLab();      break;
      case 'exam':     panel.innerHTML = app.renderExam();     break;
      case 'consult':  panel.innerHTML = app.renderConsult();  break;
      case 'vital':    panel.innerHTML = app.renderVital();    break;
      case 'charge':   panel.innerHTML = app.renderCharge();   break;
    }
  },

  /* ── 渲染：医嘱 ───────────────────────────────────── */
  renderOrders() {
    const ol = state.data.orders_long || [];
    const ot = state.data.orders_temp || [];
    const tagFor = (cat, name) => {
      if (cat === '药品' && /紫杉醇|卡铂|顺铂|奥沙利|多西他赛|长春|环磷|阿霉素|甲氨蝶呤|吉西他滨/.test(name)) return '<span class="mark-chemo">化疗</span>';
      if (cat === '药品' && /头孢|青霉|美罗培南|万古|莫西|哌拉|甲硝唑|利奈唑胺|替加环素/.test(name)) return '<span class="mark-abx">抗菌</span>';
      return '';
    };
    const sourceTag = (o) => {
      const card = orderReviewCard(o);
      if (card) {
        const decision = cardDecision(card);
        const handled = cardHandled(card);
        if (decision === 'reject') {
          return handled
            ? `<span class="mark-review-done" title="医生已知晓药师不采纳 AI 建议的结论">医生已知晓</span>`
            : `<span class="mark-review-rejected" title="药师已不采纳 AI 建议，等待医生知晓">药师已拒绝</span>`;
        }
        if (decision === 'amend') {
          return handled
            ? `<span class="mark-review-done" title="医生已按药师建议处理">已退改</span>`
            : `<span class="mark-review-amend" title="药师要求医生退改该医嘱">要求退改</span>`;
        }
        return handled
          ? `<span class="mark-review-done" title="医生已采纳药师建议">已采纳</span>`
          : `<span class="mark-pharm" title="药师已确认 AI 点评，等待医生处理">药师建议</span>`;
      }
      return o.source_recommendation_id
        ? `<span class="mark-pharm" title="由药师审核建议采纳生成">药师建议</span>`
        : isPlatformTrackedOrder(o)
          ? `<span class="mark-review-pending" title="AI 点评已触发，等待药师确认">待药师确认</span>`
        : '';
    };
    const remarkLine = (o) => o.source_recommendation_id
      ? `<div class="order-remark">来源：药师审核建议 · 证据链已绑定</div>`
      : (o.remark ? `<div class="order-remark">${escapeHtml(o.remark)}</div>` : '');
    const orderStatus = (o) => {
      if (o.status === 'cancelled') return { cls: 'cancelled', text: '已撤' };
      if (o.status === 'stopped') return { cls: 'stopped', text: '已停' };
      if (isOrderPaused(o)) return { cls: 'paused', text: '暂停中' };
      return { cls: 'active', text: '执行中' };
    };
    const orderActions = (o) => {
      const paused = isOrderPaused(o);
      const canOperate = o.status === 'active';
      const primary = canOperate
        ? paused
          ? `<button class="btn-small" onclick="event.stopPropagation(); app.resumeLongOrder(${o.id})">恢复</button>`
          : `<button class="btn-small" onclick="event.stopPropagation(); app.pauseLongOrder(${o.id})">暂停</button>`
        : '';
      const stopBtn = canOperate ? `<button class="btn-small warn" onclick="event.stopPropagation(); app.stopLongOrderManually(${o.id})">停用</button>` : '';
      return `
        <div class="order-actions">
          ${primary}
          ${stopBtn}
          <button class="btn-small ghost" onclick="event.stopPropagation(); app.showOrderHistory(${o.id})">${o.source_recommendation_id ? '建议' : '历史'}</button>
          <span class="order-more">
            <button class="btn-small ghost" onclick="event.stopPropagation()">更多</button>
            <span class="order-more-menu">
              <button class="btn-danger-small" onclick="event.stopPropagation(); app.deleteLongOrder(${o.id})">删除医嘱</button>
            </span>
          </span>
        </div>`;
    };
    const pendingCount = app.pendingCdsCount();
    const rowsL = ol.map((o,i) => {
      const st = orderStatus(o);
      return `
      <tr class="order-row ${isOrderPaused(o) ? 'order-paused' : ''}" onclick="app.openSuggestionsForOrder(${o.id})" title="点击查看该医嘱相关药师建议">
        <td class="col-no">${i+1}</td>
        <td>${fmt(o.start_at)}</td>
        <td>${o.stop_at ? fmt(o.stop_at) : '<span class="status-active">进行中</span>'}</td>
        <td>${escapeHtml(o.category)}</td>
        <td class="order-name-cell"><div class="order-name-main"><span class="drug-name">${escapeHtml(o.item_name)}</span>${tagFor(o.category, o.item_name)}${sourceTag(o)} ${o.spec ? `<span class="drug-spec">${escapeHtml(o.spec)}</span>` : ''}</div>${remarkLine(o)}</td>
        <td>${escapeHtml(o.dose || '')} ${escapeHtml(o.unit || '')}</td>
        <td>${escapeHtml(o.route || '')}</td>
        <td>${escapeHtml(o.frequency || '')}</td>
        <td>${escapeHtml(o.ordered_by)}</td>
        <td><span class="status-${st.cls}">${st.text}</span></td>
        <td>${orderActions(o)}</td>
      </tr>`;
    }).join('') || `<tr><td colspan="11" class="empty">无长期医嘱</td></tr>`;
    const rowsT = ot.map((o,i) => `
      <tr>
        <td class="col-no">${i+1}</td>
        <td>${fmt(o.exec_at)}</td>
        <td>${escapeHtml(o.category)}</td>
        <td><span class="drug-name">${escapeHtml(o.item_name)}</span>${tagFor(o.category, o.item_name)}</td>
        <td>${escapeHtml(o.dose || '')} ${escapeHtml(o.unit || '')}</td>
        <td>${escapeHtml(o.route || '')}</td>
        <td>${escapeHtml(o.ordered_by)}</td>
        <td>${o.status === 'executed' ? '已执行' : o.status === 'cancelled' ? '已撤' : '待执行'}</td>
      </tr>`).join('') || `<tr><td colspan="8" class="empty">无临时医嘱</td></tr>`;
    return `
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-file-medical"></i> 长期医嘱<span class="right">共 ${ol.length} 条 · <button class="btn-small cds-suggest-btn" onclick="app.openCdsDrawer()">查看药师建议<span id="cdsSuggestionBadge" class="cds-suggest-badge active ${pendingCount === 0 ? 'zero' : ''}">${pendingCount}</span></button></span></div>
        <div class="section-sub"><span class="tag">按开立时间倒序</span></div>
        <table class="his-table order-long-table">
          <colgroup>
            <col style="width:38px" />
            <col style="width:118px" />
            <col style="width:118px" />
            <col style="width:52px" />
            <col />
            <col style="width:96px" />
            <col style="width:92px" />
            <col style="width:62px" />
            <col style="width:72px" />
            <col style="width:66px" />
            <col style="width:186px" />
          </colgroup>
          <thead><tr><th class="col-no">#</th><th>开始时间</th><th>结束时间</th><th>类别</th><th>名称</th><th>剂量</th><th>途径</th><th>频次</th><th>医师</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>${rowsL}</tbody>
        </table>
      </div>
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-clock-rotate-left"></i> 临时医嘱<span class="right">共 ${ot.length} 条</span></div>
        <table class="his-table">
          <thead><tr><th class="col-no">#</th><th>执行时间</th><th>类别</th><th>名称</th><th>剂量</th><th>途径</th><th>医师</th><th>状态</th></tr></thead>
          <tbody>${rowsT}</tbody>
        </table>
      </div>
    `;
  },

  /* ── 渲染：处方 ───────────────────────────────────── */
  async renderRx() { return ''; },

  /* ── 渲染：入院病历 ───────────────────────────────── */
  renderAdmit() {
    const a = state.currentAdmission;
    const p = state.currentPatient;
    const diag = state.data.diag || [];
    const tagFor = (t) => ({primary:'主要', secondary:'次要', admit:'入院', discharge:'出院', complication:'并发症'}[t] || t);
    const diagRows = diag.map(d => `<tr><td>${escapeHtml(tagFor(d.diag_type))}</td><td><strong>${escapeHtml(d.diag_name)}</strong></td><td>${escapeHtml(d.diag_code || '—')}</td><td>${fmt(d.diag_date, false)}</td></tr>`).join('');
    return `
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-notes-medical"></i> 入院病历</div>
        <div class="info-grid">
          <div class="info-label">姓名</div><div class="info-value"><strong>${escapeHtml(p.name)}</strong></div>
          <div class="info-label">性别 / 年龄</div><div class="info-value">${escapeHtml(p.gender)} / ${ageOf(p.birth_date)}岁</div>
          <div class="info-label">身份证</div><div class="info-value" style="font-family:monospace">${escapeHtml(p.id_card)}</div>
          <div class="info-label">联系电话</div><div class="info-value" style="font-family:monospace">${escapeHtml(p.phone || '—')}</div>
          <div class="info-label">血型</div><div class="info-value">${escapeHtml(p.blood_type || '—')}</div>
          <div class="info-label">民族</div><div class="info-value">${escapeHtml(p.ethnicity || '—')}</div>
          <div class="info-label">婚姻</div><div class="info-value">${escapeHtml(p.marital_status || '—')}</div>
          <div class="info-label">地址</div><div class="info-value">${escapeHtml(p.address || '—')}</div>
          <div class="info-label">入院日期</div><div class="info-value">${fmt(a.admit_date)}</div>
          <div class="info-label">入院途径</div><div class="info-value">${escapeHtml(a.admit_route || '—')}</div>
          <div class="info-label">科室 / 病区</div><div class="info-value">${escapeHtml(a.dept_name)} / ${escapeHtml(a.ward)}</div>
          <div class="info-label">床位</div><div class="info-value">${escapeHtml(a.bed_no)}</div>
        </div>
      </div>

      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-list"></i> 诊断列表</div>
        <table class="his-table">
          <thead><tr><th style="width:80px">类型</th><th>诊断</th><th style="width:120px">ICD-10</th><th style="width:100px">日期</th></tr></thead>
          <tbody>${diagRows || `<tr><td colspan="4" class="empty">暂无诊断</td></tr>`}</tbody>
        </table>
      </div>

      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-comment-medical"></i> 主诉</div>
        <div class="text-block">${escapeHtml(a.chief_complaint)}</div>
      </div>
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-history"></i> 现病史</div>
        <div class="text-block">${escapeHtml(a.present_illness)}</div>
      </div>
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-clipboard-list"></i> 既往史</div>
        <div class="text-block">${escapeHtml(a.past_history || '—')}</div>
      </div>
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-people-roof"></i> 家族史</div>
        <div class="text-block">${escapeHtml(a.family_history || '—')}</div>
      </div>
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-stethoscope"></i> 入院查体</div>
        <div class="text-block">${escapeHtml(a.physical_exam || '—')}</div>
      </div>
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-triangle-exclamation"></i> 过敏史</div>
        <div class="text-block" style="color:#c0392b; font-weight:bold">${escapeHtml(p.allergy_history || '无明确过敏史')}</div>
      </div>
    `;
  },

  /* ── 渲染：处方 ───────────────────────────────────── */
  renderRx() {
    const list = state.data.rx || [];
    if (list.length === 0) return `<div class="empty">无处方</div>`;
    const typeLabel = { inpatient:'住院', chemo:'化疗', antibiotic:'抗菌', discharge:'出院带药', outpatient:'门诊', tpn:'肠外营养', narcotic:'麻醉' };
    return list.map(rx => `
      <div class="section-box">
        <div class="section-header">
          <i class="fa-solid fa-pills"></i> 处方 ${escapeHtml(rx.rx_no)}
          <span class="right">
            <span class="tag" style="background:#fff9e6;color:#7a4a00">${typeLabel[rx.rx_type] || rx.rx_type}</span>
            状态：${rx.status === 'dispensed' ? '<span style="color:#1a6a1a">已发药</span>' : rx.status === 'pending' ? '<span style="color:#888">待审</span>' : rx.status === 'reviewing' ? '<span style="color:#d97706">审核中</span>' : rx.status === 'approved' ? '<span style="color:#1a6a1a">已审通过</span>' : rx.status}
          </span>
        </div>
        <div class="section-sub">
          <span class="tag">开方：${escapeHtml(rx.prescribed_by)} · ${fmt(rx.prescribed_at)}</span>
          ${rx.reviewed_by ? `<span class="tag">审方：${escapeHtml(rx.reviewed_by)} · ${rx.review_result || ''}</span>` : ''}
          ${rx.dispensed_by ? `<span class="tag">发药：${escapeHtml(rx.dispensed_by)} · ${fmt(rx.dispensed_at)}</span>` : ''}
          <span class="tag" style="margin-left:auto">合计 ¥${(rx.total_amount || 0).toFixed(2)}</span>
        </div>
        ${rx.review_comment ? `<div class="text-block" style="background:#fff9e6"><strong>审方意见：</strong>${escapeHtml(rx.review_comment)}</div>` : ''}
        <div id="rx-items-${rx.id}" data-rxid="${rx.id}"></div>
      </div>
    `).join('') + `<script>app.loadRxItems()<\/script>`;
  },

  async loadRxItems() {
    const list = state.data.rx || [];
    for (const rx of list) {
      const items = await getJson(`/prescription_item?prescription_id=eq.${rx.id}`);
      const target = document.getElementById(`rx-items-${rx.id}`);
      if (!target) continue;
      target.innerHTML = `
        <table class="his-table">
          <thead><tr><th class="col-no">#</th><th>药品</th><th>规格</th><th>单次剂量</th><th>途径</th><th>频次</th><th>天数</th><th>总量</th><th>单价</th><th>金额</th><th>用法</th></tr></thead>
          <tbody>${items.map((it,i) => `
            <tr>
              <td class="col-no">${i+1}</td>
              <td><span class="drug-name">${escapeHtml(it.drug_name)}</span></td>
              <td>${escapeHtml(it.spec || '—')}</td>
              <td>${it.dose} ${escapeHtml(it.dose_unit || '')}</td>
              <td>${escapeHtml(it.route || '')}</td>
              <td>${escapeHtml(it.frequency || '')}</td>
              <td>${it.duration_days || '—'}</td>
              <td>${it.total_quantity || 0} ${escapeHtml(it.qty_unit || '')}</td>
              <td>¥${(it.unit_price || 0).toFixed(2)}</td>
              <td>¥${(it.amount || 0).toFixed(2)}</td>
              <td style="font-size:11px;color:#5a6a7a">${escapeHtml(it.usage_remark || '')}</td>
            </tr>`).join('')}</tbody>
        </table>`;
    }
  },

  /* ── 渲染：病程 ───────────────────────────────────── */
  renderProgress() {
    const list = state.data.progress || [];
    if (list.length === 0) return `<div class="empty">无病程记录</div>`;
    return `
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-clipboard"></i> 病程记录<span class="right">共 ${list.length} 条 · 按时间倒序</span></div>
        <div class="note-list">${
          list.map(n => `
            <div class="note-item">
              <div class="note-meta">
                <span class="note-type-tag">${escapeHtml(n.note_type)}</span>
                <span>${fmt(n.recorded_at)}</span>
                <span>记录人：${escapeHtml(n.recorded_by)}</span>
              </div>
              <div class="note-body">${escapeHtml(n.content)}</div>
            </div>`).join('')
        }</div>
      </div>`;
  },

  /* ── 渲染：检验 ───────────────────────────────────── */
  renderLab() {
    const list = state.data.lab || [];
    if (list.length === 0) return `<div class="empty">无检验报告</div>`;
    return list.map(r => `
      <div class="section-box">
        <div class="section-header">
          <i class="fa-solid fa-vials"></i> ${escapeHtml(r.category)} · ${escapeHtml(r.report_no)}
          ${r.is_critical ? '<span class="mark-crit">危急值</span>' : ''}
          <span class="right">报告 ${fmt(r.reported_at)} · ${escapeHtml(r.reported_by)}</span>
        </div>
        <div class="section-sub">
          <span class="tag">样本：${escapeHtml(r.specimen || '—')}</span>
          <span class="tag">送检：${fmt(r.ordered_at)} ${escapeHtml(r.ordered_by)}</span>
        </div>
        ${r.conclusion ? `<div class="text-block"><strong>结论：</strong>${escapeHtml(r.conclusion)}</div>` : ''}
        <div id="lab-items-${r.id}"></div>
      </div>
    `).join('') + `<script>app.loadLabItems()<\/script>`;
  },

  async loadLabItems() {
    for (const r of state.data.lab || []) {
      const items = await getJson(`/lab_item?report_id=eq.${r.id}&order=id.asc`);
      const target = document.getElementById(`lab-items-${r.id}`);
      if (!target) continue;
      target.innerHTML = `
        <table class="his-table">
          <thead><tr><th style="width:120px">项目代码</th><th>项目名称</th><th>结果</th><th>单位</th><th>参考范围</th><th>异常</th></tr></thead>
          <tbody>${items.map(it => `
            <tr>
              <td style="font-family:monospace">${escapeHtml(it.item_code)}</td>
              <td>${escapeHtml(it.item_name)}</td>
              <td class="abn-${it.abnormal_flag||''}">${it.value_num != null ? it.value_num : escapeHtml(it.value_text || '—')}</td>
              <td>${escapeHtml(it.unit || '—')}</td>
              <td>${it.ref_low != null ? `${it.ref_low}–${it.ref_high}` : escapeHtml(it.ref_text || '—')}</td>
              <td class="abn-${it.abnormal_flag||''}">${escapeHtml(it.abnormal_flag || '')}</td>
            </tr>`).join('')}</tbody>
        </table>`;
    }
  },

  /* ── 渲染：影像 ───────────────────────────────────── */
  renderExam() {
    const list = state.data.exam || [];
    if (list.length === 0) return `<div class="empty">无影像报告</div>`;
    return list.map(r => `
      <div class="section-box">
        <div class="section-header">
          <i class="fa-solid fa-x-ray"></i> ${escapeHtml(r.modality)} · ${escapeHtml(r.exam_name)}
          ${r.is_critical ? '<span class="mark-crit">危急</span>' : ''}
          <span class="right">报告 ${fmt(r.reported_at)} · ${escapeHtml(r.reported_by)}</span>
        </div>
        <div class="section-sub">
          <span class="tag">部位：${escapeHtml(r.body_part || '—')}</span>
          <span class="tag">检查时间：${fmt(r.examined_at)}</span>
          <span class="tag">报告编号：${escapeHtml(r.report_no)}</span>
        </div>
        <div class="text-block"><strong>影像所见：</strong><br>${escapeHtml(r.findings)}</div>
        <div class="text-block" style="background:#eff6ff"><strong>影像诊断：</strong>${escapeHtml(r.impression)}</div>
      </div>
    `).join('');
  },

  /* ── 渲染：会诊 ───────────────────────────────────── */
  renderConsult() {
    const list = state.data.consult || [];
    if (list.length === 0) return `<div class="empty">无会诊记录</div>`;
    return `
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-user-doctor"></i> 会诊记录<span class="right">共 ${list.length} 条</span></div>
        <table class="his-table">
          <thead><tr><th>编号</th><th>申请时间</th><th>请方</th><th>应方</th><th>会诊医师</th><th>缓急</th><th>申请原因</th><th>会诊意见</th></tr></thead>
          <tbody>${list.map(c => `
            <tr>
              <td>${escapeHtml(c.consult_no)}</td>
              <td>${fmt(c.requested_at)}</td>
              <td>${escapeHtml(c.requesting_dept)}</td>
              <td>${escapeHtml(c.responding_dept)}</td>
              <td>${escapeHtml(c.consultant || '—')}</td>
              <td>${c.urgency === 'emergency' ? '<span style="color:#c0392b;font-weight:bold">急</span>' : c.urgency === 'urgent' ? '<span style="color:#d97706;font-weight:bold">较急</span>' : '普通'}</td>
              <td>${escapeHtml(c.reason || '')}</td>
              <td>${escapeHtml(c.opinion || '<待回复>')}</td>
            </tr>`).join('')}</tbody>
        </table>
      </div>`;
  },

  /* ── 渲染：体征 ───────────────────────────────────── */
  renderVital() {
    const list = state.data.vital || [];
    if (list.length === 0) return `<div class="empty">无体征记录</div>`;
    return `
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-heart-pulse"></i> 体征记录<span class="right">最近 ${list.length} 条</span></div>
        <table class="his-table">
          <thead><tr><th>时间</th><th>T (℃)</th><th>P (bpm)</th><th>R (/min)</th><th>BP (mmHg)</th><th>SpO₂ (%)</th><th>疼痛</th><th>记录护士</th></tr></thead>
          <tbody>${list.map(v => `
            <tr>
              <td>${fmt(v.measured_at)}</td>
              <td class="${v.temperature && v.temperature >= 38.0 ? 'abn-H' : ''}">${v.temperature || '—'}</td>
              <td>${v.pulse || '—'}</td>
              <td>${v.respiratory || '—'}</td>
              <td>${v.bp_systolic || '—'}/${v.bp_diastolic || '—'}</td>
              <td class="${v.spo2 && v.spo2 < 95 ? 'abn-L' : ''}">${v.spo2 || '—'}</td>
              <td>${v.pain_score != null ? v.pain_score : '—'}</td>
              <td>${escapeHtml(v.recorded_by)}</td>
            </tr>`).join('')}</tbody>
        </table>
      </div>`;
  },

  /* ── 渲染：收费 ───────────────────────────────────── */
  renderCharge() {
    const list = state.data.charge || [];
    if (list.length === 0) return `<div class="empty">无收费记录</div>`;
    const total = list.reduce((s, c) => s + (Number(c.total_amount) || 0), 0);
    return `
      <div class="section-box">
        <div class="section-header"><i class="fa-solid fa-file-invoice"></i> 费用明细<span class="right">合计 ¥${total.toFixed(2)} · 共 ${list.length} 条</span></div>
        <table class="his-table">
          <thead><tr><th>时间</th><th>类别</th><th>项目</th><th>数量</th><th>单价</th><th>金额</th><th>支付</th><th>账单</th></tr></thead>
          <tbody>${list.map(c => `
            <tr>
              <td>${fmt(c.charged_at)}</td>
              <td>${escapeHtml(c.category)}</td>
              <td>${escapeHtml(c.item_name)}</td>
              <td>${c.quantity} ${escapeHtml(c.unit || '')}</td>
              <td>¥${(Number(c.unit_price)||0).toFixed(2)}</td>
              <td>¥${(Number(c.total_amount)||0).toFixed(2)}</td>
              <td>${escapeHtml(c.payer || '—')}</td>
              <td style="font-family:monospace">${escapeHtml(c.bill_no || '—')}</td>
            </tr>`).join('')}</tbody>
        </table>
      </div>`;
  },

  startCdsPolling() {
    app.stopCdsPolling();
    void app.triggerCdsHook(false);
    state.cdsPollTimer = window.setInterval(() => {
      if (state.currentTab === 'orders') void app.triggerCdsHook(false);
    }, 1200);
  },

  stopCdsPolling() {
    if (state.cdsPollTimer) {
      window.clearInterval(state.cdsPollTimer);
      state.cdsPollTimer = null;
    }
  },

  /* ── CDS-Hook：进医嘱录入 tab 时自动调 ─────────────── */
  async triggerCdsHook(manual = false) {
    if (!state.currentPatient || !state.currentAdmission || state.cdsHookBusy) return;
    state.cdsHookBusy = true;
    try {
      const cards = await app.fetchCdsCards(manual);
      state.cdsStatusCards = cards || [];
      if (cards.length === 0) {
        if (manual) {
          state.cdsCards = [];
          state.cdsIndex = 0;
          app.updateCdsBadge();
          app.refreshOrdersPanelFromCds();
          app.renderCdsDock(true);
        }
        return;
      }
      app.enqueueCdsCards(cards, manual);
    } catch (e) { /* 端点未上线，跳过 */ }
    finally {
      state.cdsHookBusy = false;
    }
  },

  async fetchCdsCards(includeHistory = false, options = {}) {
    const r = await fetch(CDS_API + '/order-sign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        patientId: state.currentPatient.id,
        encounterId: options.ignoreEncounter ? null : state.currentAdmission.id,
        doctorUserId: 1,
        doctorName: '测医师A',
        includeHistory,
      }),
    });
    if (!r.ok) return [];
    const body = await r.json();
    return body?.data?.cards || body?.cards || [];
  },

  refreshOrdersPanelFromCds() {
    if (state.currentTab !== 'orders') return;
    const panel = $('#sectionPanel');
    if (!panel) return;
    const top = panel.scrollTop;
    panel.innerHTML = app.renderOrders();
    panel.scrollTop = top;
  },

  cdsKey(card) {
    return String(card?.recommendationId || card?.id || `${card?.summary || ''}|${card?.recommendation || ''}`);
  },

  dismissedStorageKey() {
    return `mock-his-cds-dismissed:${state.currentPatient?.id || 'unknown'}`;
  },

  loadDismissedCds() {
    try {
      return new Set(JSON.parse(localStorage.getItem(app.dismissedStorageKey()) || '[]'));
    } catch (_) {
      return new Set();
    }
  },

  saveDismissedCds() {
    try {
      localStorage.setItem(app.dismissedStorageKey(), JSON.stringify([...state.cdsDismissed]));
    } catch (_) { /* ignore localStorage failures in demo */ }
  },

  isHandledCds(card) {
    return card?.handled === true || card?.status === 'adopted';
  },

  pendingCdsCount() {
    return (state.cdsCards || []).filter((card) =>
      !app.isHandledCds(card) && !state.cdsDismissed.has(app.cdsKey(card))
    ).length;
  },

  shouldStopReviewedOrder(card) {
    const text = [
      card?.summary,
      card?.reason,
      card?.recommendation,
      card?.detail,
      card?.decisionLabel,
    ].filter(Boolean).join(' ');
    return /不能用|禁用|停用|撤销|不符合适应症|适应证不符|适应证需复核|未匹配/.test(text);
  },

  updateCdsBadge() {
    const badge = $('#cdsSuggestionBadge');
    if (!badge) return;
    const count = app.pendingCdsCount();
    badge.textContent = String(count);
    badge.classList.add('active');
    badge.classList.toggle('zero', count === 0);
  },

  enqueueCdsCards(cards, manual = false) {
    const incoming = (cards || []).filter((card) =>
      manual || !state.cdsDismissed.has(app.cdsKey(card))
    );
    if (incoming.length === 0) {
      if (manual) {
        state.cdsCards = cards || [];
        state.cdsIndex = 0;
        app.updateCdsBadge();
        app.refreshOrdersPanelFromCds();
        app.renderCdsDock(true);
      }
      return;
    }
    const signature = incoming.map((card) => app.cdsKey(card)).join('|');
    if (!manual && signature === state.cdsLastSignature && state.cdsCards.length > 0) {
      app.refreshOrdersPanelFromCds();
      if (!state.cdsDockCollapsed) app.renderCdsDock();
      return;
    }
    state.cdsLastSignature = signature;
    const merged = [...state.cdsCards];
    incoming.forEach((card) => {
      const key = app.cdsKey(card);
      const idx = merged.findIndex((item) => app.cdsKey(item) === key);
      if (idx >= 0) merged[idx] = card;
      else merged.push(card);
    });
    state.cdsCards = merged;
    state.cdsIndex = Math.min(state.cdsIndex, Math.max(merged.length - 1, 0));
    app.updateCdsBadge();
    app.refreshOrdersPanelFromCds();
    if (manual) app.renderCdsDock();
    else if (!state.cdsDockCollapsed && app.pendingCdsCount() > 0) app.renderCdsDock();
  },

  currentCdsCard() {
    return state.cdsCards[state.cdsIndex] || null;
  },

  async openCdsDrawer() {
    if (!state.currentPatient || !state.currentAdmission || state.cdsHookBusy) return;
    state.cdsHookBusy = true;
    try {
      const cards = await app.fetchCdsCards(true);
      state.cdsCards = cards || [];
      state.cdsStatusCards = cards || [];
      state.cdsDrawerCards = app.cardsForCurrentOrders(cards || []);
      const currentKeys = new Set(state.cdsDrawerCards.map((card) => app.cdsKey(card)));
      state.cdsDrawerHistoryCards = (cards || []).filter((card) => !currentKeys.has(app.cdsKey(card)));
      state.cdsIndex = 0;
      app.updateCdsBadge();
      app.refreshOrdersPanelFromCds();
      app.renderCdsDrawer();
      $('#cdsDrawer').classList.add('active');
    } catch (e) {
      toast('读取药师建议失败：' + e.message, 'warn');
    } finally {
      state.cdsHookBusy = false;
    }
  },

  closeCdsDrawer() {
    $('#cdsDrawer').classList.remove('active');
  },

  cardsForCurrentOrders(cards) {
    const orders = state.data.orders_long || [];
    const used = new Set();
    const aligned = [];
    orders.forEach((order) => {
      (cards || []).forEach((card) => {
        const key = app.cdsKey(card);
        if (used.has(key) || !cardMatchesOrder(card, order)) return;
        used.add(key);
        aligned.push({
          ...card,
          matchedOrderText: `${order.item_name || '医嘱'} ${order.dose || ''}${order.unit || ''} ${order.route || ''} ${order.frequency || ''}`.replace(/\s+/g, ' ').trim(),
          matchedOrderStartedAt: order.start_at,
        });
      });
    });
    return aligned;
  },

  renderCdsDrawer() {
    const body = $('#cdsDrawerBody');
    const summary = $('#cdsDrawerSummary');
    if (!body || !summary) return;
    // 按药师签名时间倒序（新→旧）；回写 state 保证点击索引与渲染一致
    const byTimeDesc = (a, b) => (Date.parse(b.pharmacistSignedAt || b.matchedOrderStartedAt || '') || 0)
      - (Date.parse(a.pharmacistSignedAt || a.matchedOrderStartedAt || '') || 0);
    state.cdsDrawerCards = [...(state.cdsDrawerCards || [])].sort(byTimeDesc);
    state.cdsDrawerHistoryCards = [...(state.cdsDrawerHistoryCards || [])].sort(byTimeDesc);
    const currentCards = state.cdsDrawerCards;
    const historyCards = state.cdsDrawerHistoryCards;
    const cards = [...currentCards, ...historyCards];
    const pending = cards.filter((card) => !app.isHandledCds(card) && !state.cdsDismissed.has(app.cdsKey(card))).length;
    const closed = cards.filter((card) => !app.isHandledCds(card) && state.cdsDismissed.has(app.cdsKey(card))).length;
    const done = cards.filter((card) => app.isHandledCds(card)).length;
    summary.textContent = `当前医嘱相关 ${currentCards.length} 条 · 历史建议 ${historyCards.length} 条 · 待处理 ${pending} 条 · 已处理 ${done} 条 · 已关闭未处理 ${closed} 条`;
    if (cards.length === 0) {
      body.innerHTML = `
        <div class="cds-drawer-empty">
          <strong>当前医嘱暂无可对应药师建议</strong>
          <span>这里按左侧长期医嘱逐条匹配药师建议；已不在当前 HIS 医嘱列表中的历史建议不在此处混排。</span>
        </div>`;
      return;
    }
    const renderCard = (card, idx) => {
      const handled = app.isHandledCds(card);
      const hiddenPending = !handled && state.cdsDismissed.has(app.cdsKey(card));
      const status = handled ? '已处理' : hiddenPending ? '已关闭未处理' : '待处理';
      const statusClass = handled ? 'done' : hiddenPending ? 'muted' : 'pending';
      const severityLabel = card.severityLabel || ({ critical: '高危', warning: '需处理', info: '一般提醒' }[card.severity] || '一般提醒');
      return `
        <button class="cds-drawer-item" onclick="app.openCdsCardFromDrawer(${idx})">
          <div class="cds-drawer-item-main">
            <div class="cds-drawer-item-title">
              <span class="cds-src-tag" style="font-size:11px;font-weight:700;padding:1px 6px;border-radius:3px;margin-right:6px;${card.source === 'inpatient_review' ? 'background:#2563eb;color:#fff;' : 'background:#eef2f7;color:#5b7a9d;'}">${card.source === 'inpatient_review' ? '住院诊查' : '前置审方'}</span>
              <span>${escapeHtml(card.summary || '药师审核建议')}</span>
              <span class="cds-drawer-status ${statusClass}">${escapeHtml(status)}</span>
            </div>
            <div class="cds-drawer-item-desc">${escapeHtml(app.cdsShortReason(card))}</div>
            <div class="cds-drawer-item-meta">
              <span>${escapeHtml(severityLabel)}</span>
              <span>药师 ${escapeHtml(card.pharmacistName || '—')}</span>
              <span>${fmt(card.pharmacistSignedAt)}</span>
              ${card.matchedOrderText ? `<span>医嘱 ${escapeHtml(card.matchedOrderText)}</span>` : ''}
              <span>证据链 ${escapeHtml(card.recommendationId || '—')}</span>
            </div>
          </div>
          <i class="fa-solid fa-chevron-right"></i>
        </button>`;
    };
    const sections = [];
    if (currentCards.length) {
      sections.push(`
        <div class="cds-drawer-section-title">当前医嘱相关</div>
        ${currentCards.map((card, idx) => renderCard(card, idx)).join('')}`);
    }
    if (historyCards.length) {
      sections.push(`
        <div class="cds-drawer-section-title">历史建议（原医嘱不在当前列表）</div>
        <div class="cds-drawer-section-note">这些记录保留给追溯查看，不会和左侧当前医嘱强行对应。</div>
        ${historyCards.map((card, idx) => renderCard(card, currentCards.length + idx)).join('')}`);
    }
    body.innerHTML = sections.join('');
  },

  openCdsCardFromDrawer(index) {
    const list = [...(state.cdsDrawerCards || []), ...(state.cdsDrawerHistoryCards || [])];
    const card = list[Math.max(0, Math.min(index, list.length - 1))];
    state.cdsCards = card ? [card] : [];
    state.cdsIndex = 0;
    app.closeCdsDrawer();
    app.renderCdsDock(true);
  },

  cdsReviewedDrug(card) {
    const reviewed = card?.reviewedOrder || {};
    const suggested = card?.suggestedOrder || {};
    return reviewed.drug || card?.drug || suggested.drug || '当前 PPI 医嘱';
  },

  cdsEvidenceMeta(source) {
    const parts = [];
    const section = source?.section || source?.title;
    const pageNo = source?.pageNo || source?.page_no;
    const paragraphId = source?.paragraphId || source?.paragraph_id;
    const score = source?.retrievalScore || source?.retrieval_score;
    if (section && section !== '—') parts.push(section);
    if (pageNo && pageNo !== '—') parts.push(`第 ${pageNo} 页`);
    if (paragraphId && paragraphId !== '—') parts.push(`段落 ${paragraphId}`);
    if (score && score !== '—') parts.push(`匹配度 ${score}`);
    return parts.join(' · ');
  },

  renderCdsEvidence(card) {
    const sources = Array.isArray(card?.evidenceSources) ? card.evidenceSources.filter(Boolean) : [];
    if (!sources.length) {
      return `
        <div class="cds-field compact">
          <div class="cds-field-label">用药依据</div>
          <div class="cds-field-val muted">${escapeHtml(card?.evidencePlaceholder || '未带回可核验条款，请回药学平台查看证据包。')}</div>
        </div>`;
    }
    const source = sources[0];
    const name = source.sourceName || source.docTitle || source.doc_title || source.doc_id || source.source_type || '依据来源';
    const quote = source.quote || source.quote_text || '—';
    const meta = app.cdsEvidenceMeta(source);
    return `
      <div class="cds-field compact">
        <div class="cds-field-label">用药依据</div>
        <div class="cds-field-val">
          <div class="cds-evidence-row">
            <div class="cds-evidence-quote"><strong>依据：</strong>${escapeHtml(quote)}</div>
            <div class="cds-evidence-meta">${escapeHtml(name)}${meta ? ` · ${escapeHtml(meta)}` : ''}</div>
          </div>
        </div>
      </div>`;
  },

  cdsShortReason(card) {
    if (card?.statusOnly) return String(card.reason || '—');
    const text = String(card?.reason || '');
    if (/PPI|泮托拉唑|奥美拉唑|适应证/.test(text)) {
      return '当前资料未发现明确 PPI 适应证，需医生确认是否有未记录依据。';
    }
    return text || '药师已完成审核，请结合依据处理。';
  },

  cdsActionEffect(card, handled, stopReviewedOrder, hasSuggestedOrder) {
    if (card?.statusOnly) return String(card.actionEffect || '');
    if (handled) return '已处理，可作为历史留痕查看。';
    if (hasSuggestedOrder) return '采纳后生成医嘱。';
    if (stopReviewedOrder || card?.decision === 'approve') return '采纳后停用/暂停当前医嘱。';
    if (card?.decision === 'reject') return '仅记录知晓，不改医嘱。';
    return '确认后记录知晓。';
  },

  renderCdsDock(showEmpty = false) {
    const dock = $('#cdsDock');
    const shell = $('#cdsCardShell');
    if (!dock || !shell) return;
    const stack = shell.closest('.cds-card-stack');
    if (stack) stack.classList.toggle('single', (state.cdsCards || []).length <= 1);
    const card = app.currentCdsCard();
    if (!card) {
      if (showEmpty) {
        shell.innerHTML = `
          <div class="cds-card-head">
            <i class="fa-solid fa-lightbulb"></i>
            <span class="cds-card-title">临床决策支持 · 药师审核建议</span>
            <span class="cds-card-meta">
              <span>当前患者</span>
              <span class="cds-card-count">0</span>
              <button class="cds-card-close" onclick="app.closeCdsDock()" title="关闭"><i class="fa-solid fa-xmark"></i></button>
            </span>
          </div>
          <div class="cds-empty-history">
            <strong>暂无药师建议记录</strong>
            <span>该患者当前没有待处理建议，也没有已处理历史。后续 HIS 新开风险医嘱后，药学平台会主动生成提醒。</span>
          </div>`;
        dock.classList.add('active');
      } else {
        dock.classList.remove('active');
        shell.innerHTML = '';
      }
      app.updateCdsBadge();
      return;
    }
    const hasSuggestedOrder = !!(card.suggestedOrder && card.suggestedOrder.drug);
    const handled = app.isHandledCds(card);
    const stopReviewedOrder = !hasSuggestedOrder && app.shouldStopReviewedOrder(card);
    const hiddenPending = !handled && state.cdsDismissed.has(app.cdsKey(card));
    const severityLabel = card.severityLabel || ({ critical: '高危', warning: '需处理', info: '一般提醒' }[card.severity] || '一般提醒');
    const reviewedDrug = app.cdsReviewedDrug(card);
    const reviewed = card.reviewedOrder || {};
    const drugLine = `${reviewedDrug} ${reviewed.dose || card.dose || ''}${reviewed.unit || card.unit || ''} ${reviewed.route || card.route || ''} ${reviewed.frequency || card.frequency || ''}`.replace(/\s+/g, ' ').trim();
    const directConclusion = card.statusOnly
      ? (card.summary || '药师建议状态')
      : stopReviewedOrder || (!hasSuggestedOrder && card.decision === 'approve')
        ? `建议停用/暂停 ${reviewedDrug}`
        : hasSuggestedOrder
          ? '建议引用药师方案生成医嘱'
          : card.decision === 'reject'
            ? '药师未采纳 AI 建议'
            : '药师建议确认知晓';
    const actionEffect = app.cdsActionEffect(card, handled, stopReviewedOrder, hasSuggestedOrder);
    const statusText = card.statusText || (handled
      ? `已处理${card.adoptedAt ? ' · ' + fmt(card.adoptedAt) : ''}`
      : hiddenPending ? '已关闭未处理' : '待医生处理');
    const primaryText = hasSuggestedOrder
      ? '引用并形成医嘱'
      : stopReviewedOrder ? '采纳并停用医嘱' : '确认知晓（不新增医嘱）';
    const pharmacistDisplay = card.pharmacistDisplay || (card.pharmacistName ? `${escapeHtml(card.pharmacistName)} · ${fmt(card.pharmacistSignedAt)}` : '—');
    const evidenceIdLabel = card.evidenceIdLabel || '证据链 ID';
    shell.innerHTML = `
      <div class="cds-card-head">
        <i class="fa-solid fa-lightbulb"></i>
        <span class="cds-card-title">临床决策支持 · 药师审核建议</span>
        <span class="cds-card-meta">
          <span>CDS-Hook · order-sign</span>
          <span class="cds-card-count">${state.cdsIndex + 1}/${state.cdsCards.length}</span>
          <span class="cds-status-pill ${handled ? 'done' : hiddenPending ? 'muted' : ''}">${escapeHtml(statusText)}</span>
          <button class="cds-card-close" onclick="app.closeCdsDock()" title="收起建议队列"><i class="fa-solid fa-xmark"></i></button>
        </span>
      </div>
      <div class="cds-alert-strip">
        <i class="fa-solid fa-triangle-exclamation"></i>
        <div><strong>${escapeHtml(directConclusion)}</strong><span>${escapeHtml(actionEffect)}</span></div>
      </div>
      <div class="cds-card-body">
        <div class="cds-field compact"><div class="cds-field-label">当前医嘱</div><div class="cds-field-val"><strong>${escapeHtml(drugLine)}</strong></div></div>
        <div class="cds-field compact"><div class="cds-field-label">原因</div><div class="cds-field-val">${escapeHtml(app.cdsShortReason(card))}</div></div>
        ${app.renderCdsEvidence(card)}
        <div class="cds-field compact"><div class="cds-field-label">药师建议</div><div class="cds-field-val">${escapeHtml(card.recommendation || '—')}</div></div>
        ${hasSuggestedOrder ? `
        <div class="cds-field compact"><div class="cds-field-label">建议医嘱</div><div class="cds-field-val">
          <strong>${escapeHtml(card.suggestedOrder.drug)}</strong> ${escapeHtml(card.suggestedOrder.dose || '')} ${escapeHtml(card.suggestedOrder.route || '')} ${escapeHtml(card.suggestedOrder.frequency || '')}
        </div></div>` : ''}
        <div class="cds-field compact"><div class="cds-field-label">药师签名</div><div class="cds-field-val">${pharmacistDisplay}</div></div>
      </div>
      <div class="cds-card-foot">
        <button class="cds-nav-btn" onclick="app.prevCds()" ${state.cdsIndex <= 0 ? 'disabled' : ''} title="上一条"><i class="fa-solid fa-chevron-left"></i></button>
        <button class="cds-nav-btn" onclick="app.nextCds()" ${state.cdsIndex >= state.cdsCards.length - 1 ? 'disabled' : ''} title="下一条"><i class="fa-solid fa-chevron-right"></i></button>
        <div class="cds-evidence-id">${escapeHtml(evidenceIdLabel)}：${escapeHtml(card.recommendationId || '—')}</div>
        <button class="cds-action-btn" onclick="${handled ? 'app.closeCdsDock()' : 'app.dismissCds()'}">${handled ? '关闭' : '稍后处理'}</button>
        ${handled ? '' : `<button class="cds-action-btn primary" id="cdsConfirmBtn" onclick="app.adoptCds()">
          <i class="fa-solid fa-check"></i> ${primaryText}
        </button>`}
      </div>`;
    dock.classList.add('active');
  },

  renderOrderReviewStatus(order, status = 'pending') {
    const isLinkedMissing = status === 'linked-missing';
    const isNoSuggestion = status === 'none';
    const title = isLinkedMissing ? '当前医嘱未匹配到建议详情' : isNoSuggestion ? '当前医嘱暂无药师建议' : '等待药师确认';
    const statusText = isLinkedMissing ? '未匹配' : isNoSuggestion ? '未绑定' : '处理中';
    const reason = isLinkedMissing
      ? '该医嘱有“药师建议”标记，但系统没有找到和此医嘱 ID 对应的建议详情。'
      : isNoSuggestion
        ? '这条医嘱当前没有绑定药师建议。'
        : 'AI 点评或药师确认尚未完成。';
    const recommendation = isLinkedMissing
      ? '请点击“查看药师建议”查看本患者历史建议；如需处理，请以列表中的具体建议为准。'
      : isNoSuggestion
        ? '可从“查看药师建议”查看本患者全部历史记录。'
        : '建议生成后会自动展示，医生无需套用历史建议。';
    const effect = isLinkedMissing || isNoSuggestion ? '' : '药师确认后自动显示。';
    state.cdsCards = [{
      statusOnly: true,
      handled: true,
      statusText,
      severity: 'info',
      summary: title,
      reason,
      recommendation,
      actionEffect: effect,
      evidencePlaceholder: '匹配到建议详情后，将展示可核验指南/说明书条款。',
      evidenceIdLabel: '医嘱 ID',
      recommendationId: String(order.id || '—'),
      pharmacistDisplay: '—',
      reviewedOrder: {
        drug: order.item_name || '医嘱',
        dose: order.dose || '',
        unit: order.unit || '',
        route: order.route || '',
        frequency: order.frequency || '',
      },
    }];
    state.cdsIndex = 0;
    app.renderCdsDock(true);
  },

  nextCds() {
    if (state.cdsIndex < state.cdsCards.length - 1) {
      state.cdsIndex += 1;
      app.renderCdsDock();
    }
  },

  prevCds() {
    if (state.cdsIndex > 0) {
      state.cdsIndex -= 1;
      app.renderCdsDock();
    }
  },

  removeCurrentCds(markDismissed = false) {
    const card = app.currentCdsCard();
    if (card && markDismissed) {
      state.cdsDismissed.add(app.cdsKey(card));
      app.saveDismissedCds();
    }
    state.cdsCards.splice(state.cdsIndex, 1);
    state.cdsIndex = Math.min(state.cdsIndex, Math.max(state.cdsCards.length - 1, 0));
    app.updateCdsBadge();
    app.renderCdsDock();
  },

  dismissCds() {
    app.removeCurrentCds(true);
    if (state.cdsCards.length === 0) toast('已收起当前药师建议，可通过“查看药师建议”再次打开', 'ok');
  },

  closeCdsDock() {
    // 仅收起浮窗，不标记忽略；徽标保留条数，点「查看药师建议」可再次打开
    state.cdsDockCollapsed = true;
    app.updateCdsBadge();
    $('#cdsDock').classList.remove('active');
    toast('已收起，点右上「查看药师建议」可再次打开', 'ok');
  },

  async adoptCds() {
    const card = app.currentCdsCard();
    if (!card) return;
    if (app.isHandledCds(card)) {
      toast('这条药师建议已处理，可在历史记录中回看', 'warn');
      return;
    }
    // 1) 需要调整/停用时，HIS 先形成医嘱；2) 再把 HIS 医嘱号回传药学平台留痕。
    const so = card.suggestedOrder || {};
    const hasSuggestedOrder = !!so.drug;
    const stopReviewedOrder = !hasSuggestedOrder && app.shouldStopReviewedOrder(card);
    const newId = hasSuggestedOrder ? Date.now() : null;
    let targetStoppedOrderId = null;
    if (hasSuggestedOrder) {
      try {
        const r = await fetch(HIS_API + '/order_long', {
          method: 'POST',
          headers: HEADERS_W,
          body: JSON.stringify({
            id: newId,
            admission_id: state.currentAdmission.id,
            patient_id: state.currentPatient.id,
            start_at: new Date().toISOString(),
            category: '药品',
            item_name: so.drug,
            spec: so.spec, dose: so.dose, unit: so.unit, route: so.route, frequency: so.frequency,
            ordered_by: '测医师A',
            signed_at: new Date().toISOString(),
            status: 'active',
            source_recommendation_id: card.recommendationId,
            remark: '来源：药师审核 AI 建议',
          }),
        });
        if (!r.ok) {
          throw new Error('mock_his order_long ' + r.status);
        }
      } catch (e) {
        toast('HIS 生成医嘱失败：' + e.message, 'warn');
        return;
      }
    } else if (stopReviewedOrder) {
      const target = app.findReviewedLongOrder(card);
      if (!target) {
        toast('未找到可停用的相关 PPI 医嘱，请刷新医嘱列表后再试', 'warn');
        return;
      }
      targetStoppedOrderId = target.id;
    }

    let adoptResp;
    try {
      const r = await fetch(CDS_API + '/adopt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          recommendationId: card.recommendationId,
          doctorUserId: 1,
          adoptedAt: new Date().toISOString(),
          hisOrderId: newId || targetStoppedOrderId,
        }),
      });
      if (!r.ok) throw new Error('cds adopt ' + r.status);
      adoptResp = await r.json();
    } catch (e) {
      toast('医嘱已生成，但采纳回传失败：' + e.message, 'warn');
      return;
    }

    const adoptionId = adoptResp?.data?.adoptionId || null;
    if (hasSuggestedOrder) {
      await app.markLongOrderFromPharmacist(newId, card.recommendationId, adoptionId, '来源：药师审核 AI 建议');
    } else if (stopReviewedOrder && targetStoppedOrderId) {
      await app.stopLongOrderFromPharmacist(
        targetStoppedOrderId,
        card.recommendationId,
        adoptionId,
        '医生采纳药师建议：PPI 适应证未明确/需复核，已停用该 PPI 医嘱并保留证据链'
      );
    } else {
      const reviewed = card.reviewedOrder || {};
      const target = (state.data.orders_long || []).find((o) =>
        o.status === 'active' &&
        reviewed.drug &&
        String(o.item_name || '').includes(String(reviewed.drug).replace('停用：', '').replace('调整/复核：', ''))
      );
      if (target) {
        await app.markLongOrderFromPharmacist(
          target.id,
          card.recommendationId,
          adoptionId,
          '药师建议：PPI 适应证需复核；医生已确认知晓，不新增同名医嘱'
        );
      }
    }

    state.cdsDismissed.delete(app.cdsKey(card));
    app.saveDismissedCds();
    toast(hasSuggestedOrder
      ? `已采纳建议并形成医嘱\n医嘱号：${newId}\n采纳记录：${adoptResp?.data?.adoptionId || '—'}`
      : stopReviewedOrder
        ? `已采纳药师建议并停用相关 PPI 医嘱\n医嘱号：${targetStoppedOrderId}\n采纳记录：${adoptResp?.data?.adoptionId || '—'}`
        : `已确认药师建议：仅留痕和标记，不新增 PPI 医嘱\n采纳记录：${adoptResp?.data?.adoptionId || '—'}`, 'ok');
    app.removeCurrentCds(true);
    // 重新拉医嘱
    await app.selectPatient(state.currentPatient.id);
  },

  async markLongOrderFromPharmacist(orderId, recommendationId, adoptionId, remark) {
    if (!orderId) return;
    try {
      await fetch(HIS_API + `/order_long?id=eq.${orderId}`, {
        method: 'PATCH',
        headers: HEADERS_W,
        body: JSON.stringify({
          source_recommendation_id: recommendationId,
          source_adoption_id: adoptionId,
          remark,
        }),
      });
    } catch (e) {
      console.warn('mark pharmacist source failed', e);
    }
  },

  findReviewedLongOrder(card) {
    const reviewed = card?.reviewedOrder || {};
    const drug = normalizeDrugName(reviewed.drug);
    const activeOrders = (state.data.orders_long || []).filter((o) => o.status === 'active');
    const ppiPattern = /泮托拉唑|奥美拉唑|艾司奥美拉唑|埃索美拉唑|兰索拉唑|雷贝拉唑|PPI/i;
    if (drug) {
      const exact = activeOrders.find((o) => normalizeDrugName(o.item_name).includes(drug) || drug.includes(normalizeDrugName(o.item_name)));
      if (exact) return exact;
    }
    return activeOrders.find((o) => ppiPattern.test(o.item_name || '')) || null;
  },

  async stopLongOrderFromPharmacist(orderId, recommendationId, adoptionId, remark) {
    if (!orderId) return;
    try {
      const r = await fetch(HIS_API + `/order_long?id=eq.${orderId}`, {
        method: 'PATCH',
        headers: HEADERS_W,
        body: JSON.stringify({
          stop_at: new Date().toISOString(),
          status: 'stopped',
          source_recommendation_id: recommendationId,
          source_adoption_id: adoptionId,
          remark,
        }),
      });
      if (!r.ok) throw new Error('stop order_long ' + r.status);
    } catch (e) {
      toast('停用医嘱失败：' + e.message, 'warn');
      throw e;
    }
  },

  async openSuggestionsForOrder(orderId) {
    const order = (state.data.orders_long || []).find((o) => Number(o.id) === Number(orderId));
    if (!order) return;
    const linkedIds = [order.source_recommendation_id, order.source_adoption_id].filter((v) => v !== undefined && v !== null && v !== '');
    if (!linkedIds.length && !isPlatformTrackedOrder(order)) {
      app.renderOrderReviewStatus(order, 'none');
      return;
    }
    const sourceIds = [...linkedIds, order.id];
    if (state.cdsHookBusy) return;
    state.cdsHookBusy = true;
    try {
      const matchesSource = (card) => {
        const ids = [card.recommendationId, card.adoptionId, card.hisOrderId, card.sourceOrderId, card.id].filter((v) => v !== undefined && v !== null && v !== '');
        return ids.some((v) => sourceIds.some((sourceId) => String(v) === String(sourceId)));
      };
      const pickCard = (cards) => (cards || []).filter((card) => {
        return matchesSource(card);
      }).sort((a, b) => {
        const exactA = matchesSource(a) ? 1 : 0;
        const exactB = matchesSource(b) ? 1 : 0;
        if (exactA !== exactB) return exactB - exactA;
        const pendingA = !app.isHandledCds(a) && !state.cdsDismissed.has(app.cdsKey(a)) ? 1 : 0;
        const pendingB = !app.isHandledCds(b) && !state.cdsDismissed.has(app.cdsKey(b)) ? 1 : 0;
        if (pendingA !== pendingB) return pendingB - pendingA;
        const timeA = Date.parse(a.pharmacistSignedAt || a.createdAt || '');
        const timeB = Date.parse(b.pharmacistSignedAt || b.createdAt || '');
        return (Number.isFinite(timeB) ? timeB : 0) - (Number.isFinite(timeA) ? timeA : 0);
      })[0];
      const currentCards = await app.fetchCdsCards(true);
      state.cdsStatusCards = currentCards || [];
      app.refreshOrdersPanelFromCds();
      let picked = pickCard(currentCards);
      if (!picked) {
        const allCards = await app.fetchCdsCards(true, { ignoreEncounter: true });
        state.cdsStatusCards = allCards || [];
        app.refreshOrdersPanelFromCds();
        picked = pickCard(allCards);
      }
      state.cdsCards = picked ? [picked] : [];
      state.cdsIndex = 0;
      app.updateCdsBadge();
      if (picked) {
        app.renderCdsDock(true);
      } else {
        app.renderOrderReviewStatus(order, 'linked-missing');
      }
    } finally {
      state.cdsHookBusy = false;
    }
  },

  async patchLongOrder(orderId, patch) {
    const r = await fetch(HIS_API + `/order_long?id=eq.${orderId}`, {
      method: 'PATCH',
      headers: HEADERS_W,
      body: JSON.stringify(patch),
    });
    if (!r.ok) throw new Error('order_long patch ' + r.status);
    return r.json().catch(() => []);
  },

  orderWithRemark(order, entry) {
    const oldRemark = String(order?.remark || '').trim();
    return oldRemark ? `${oldRemark}\n${entry}` : entry;
  },

  async pauseLongOrder(id) {
    const order = (state.data.orders_long || []).find((o) => Number(o.id) === Number(id));
    if (!order || order.status !== 'active') return;
    if (isOrderPaused(order)) {
      toast('该医嘱已经处于暂停中', 'warn');
      return;
    }
    app.openConfirm({
      title: '暂停长期医嘱',
      body: `确认暂停「${order.item_name}」？暂停会写入医嘱操作留痕，医嘱本身仍保留在长期医嘱列表中。`,
      okText: '暂停',
      onOk: async () => {
        try {
          await app.patchLongOrder(id, {
            remark: app.orderWithRemark(order, opStamp('暂停执行', '医生暂停长期医嘱，等待后续评估或恢复')),
          });
          toast('医嘱已暂停，并写入操作留痕', 'ok');
          await app.selectPatient(state.currentPatient.id);
        } catch (e) {
          toast('暂停医嘱失败：' + e.message, 'warn');
        }
      },
    });
  },

  async resumeLongOrder(id) {
    const order = (state.data.orders_long || []).find((o) => Number(o.id) === Number(id));
    if (!order || order.status !== 'active') return;
    if (!isOrderPaused(order)) {
      toast('该医嘱当前不在暂停状态', 'warn');
      return;
    }
    app.openConfirm({
      title: '恢复长期医嘱',
      body: `确认恢复「${order.item_name}」？恢复后医嘱状态显示为执行中，并保留暂停/恢复记录。`,
      okText: '恢复',
      onOk: async () => {
        try {
          await app.patchLongOrder(id, {
            remark: app.orderWithRemark(order, opStamp('恢复执行', '医生恢复长期医嘱执行')),
          });
          toast('医嘱已恢复，并写入操作留痕', 'ok');
          await app.selectPatient(state.currentPatient.id);
        } catch (e) {
          toast('恢复医嘱失败：' + e.message, 'warn');
        }
      },
    });
  },

  async stopLongOrderManually(id) {
    const order = (state.data.orders_long || []).find((o) => Number(o.id) === Number(id));
    if (!order || order.status !== 'active') return;
    app.openConfirm({
      title: '停用长期医嘱',
      body: `确认停用「${order.item_name}」？停用后会写入结束时间，不再作为进行中医嘱显示。`,
      okText: '停用',
      tone: 'danger',
      onOk: async () => {
        try {
          await app.patchLongOrder(id, {
            stop_at: new Date().toISOString(),
            status: 'stopped',
            remark: app.orderWithRemark(order, opStamp('停用医嘱', '医生停用长期医嘱')),
          });
          toast('医嘱已停用，并写入操作留痕', 'ok');
          await app.selectPatient(state.currentPatient.id);
        } catch (e) {
          toast('停用医嘱失败：' + e.message, 'warn');
        }
      },
    });
  },

  showOrderHistory(id) {
    const order = (state.data.orders_long || []).find((o) => Number(o.id) === Number(id));
    if (!order) return;
    if (order.source_recommendation_id) {
      app.openSuggestionsForOrder(id);
      return;
    }
    const entries = historyEntries(order.remark);
    const rows = entries.length
      ? entries.map((e, i) => `
        <tr>
          <td class="col-no">${i + 1}</td>
          <td>${escapeHtml(e.title)}</td>
          <td>${escapeHtml(e.detail)}</td>
        </tr>`).join('')
      : `<tr><td colspan="3" class="empty">暂无人工操作留痕</td></tr>`;
    $('#historyTitle').textContent = `医嘱操作历史 · ${order.item_name}`;
    $('#historyBody').innerHTML = `
      <div class="history-summary">
        <strong>${escapeHtml(order.item_name)}</strong>
        <span>${escapeHtml(order.dose || '')}${escapeHtml(order.unit || '')} · ${escapeHtml(order.route || '—')} · ${escapeHtml(order.frequency || '—')}</span>
      </div>
      <table class="his-table">
        <thead><tr><th class="col-no">#</th><th style="width:220px">操作</th><th>详情</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    `;
    $('#historyModal').classList.add('active');
  },

  closeHistory() {
    $('#historyModal').classList.remove('active');
  },

  closeTopLayer() {
    const layers = [
      ['#confirmModal', () => app.closeConfirm()],
      ['#historyModal', () => app.closeHistory()],
      ['#orderEntryModal', () => app.closeOrderEntry()],
      ['#cdsDrawer', () => app.closeCdsDrawer()],
      ['#cdsDock', () => app.closeCdsDock()],
    ];
    for (const [selector, close] of layers) {
      const el = $(selector);
      if (el?.classList.contains('active')) {
        close();
        return;
      }
    }
  },

  async deleteLongOrder(id) {
    if (!id) return;
    const order = (state.data.orders_long || []).find((o) => Number(o.id) === Number(id));
    app.openConfirm({
      title: '删除长期医嘱',
      body: `确认删除「${order?.item_name || '该长期医嘱'}」？删除后演示库会真实移除这条记录。`,
      okText: '删除',
      tone: 'danger',
      onOk: async () => {
        try {
          const r = await fetch(HIS_API + `/order_long?id=eq.${id}`, {
            method: 'DELETE',
            headers: HEADERS_W,
          });
          if (!r.ok) throw new Error('delete order_long ' + r.status);
          toast('医嘱已删除', 'ok');
          await app.selectPatient(state.currentPatient.id);
        } catch (e) {
          toast('删除医嘱失败：' + e.message, 'warn');
        }
      },
    });
  },

  openConfirm({ title, body, okText = '确认', tone = 'default', onOk }) {
    state.confirmAction = onOk;
    $('#confirmTitle').textContent = title || '确认操作';
    $('#confirmBody').textContent = body || '确认继续？';
    const okBtn = $('#confirmOkBtn');
    okBtn.textContent = okText;
    okBtn.className = `modal-btn confirm ${tone === 'danger' ? 'danger' : ''}`;
    $('#confirmModal').classList.add('active');
  },

  closeConfirm() {
    $('#confirmModal').classList.remove('active');
    state.confirmAction = null;
  },

  async confirmModalOk() {
    const action = state.confirmAction;
    app.closeConfirm();
    if (typeof action === 'function') await action();
  },

  /* ── 工具栏：刷新 / 新建医嘱 ───────────────────────── */
  reload() { if (state.currentPatient) app.selectPatient(state.currentPatient.id); },
  openOrderEntry() {
    app.switchTab('orders');
    if (!state.currentPatient || !state.currentAdmission) {
      toast('请先选择住院患者', 'warn');
      return;
    }
    $('#orderEntryStartAt').value = toLocalInputValue(new Date());
    $('#orderEntryFooterInfo').textContent =
      `${state.currentPatient.name} · ${state.currentAdmission.inpatient_no} · ${state.currentAdmission.bed_no}`;
    $('#orderEntryModal').classList.add('active');
  },
  closeOrderEntry() { $('#orderEntryModal').classList.remove('active'); },
  async submitOrderEntry() {
    const btn = $('#orderEntrySubmitBtn');
    if (btn?.dataset?.busy === '1') return;
    try {
      btn.dataset.busy = '1';
      btn.disabled = true;
      btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> 正在保存';

      if (!state.currentPatient || !state.currentAdmission) {
        throw new Error('请先选择住院患者，患者资料加载完成后再保存医嘱');
      }

      const drugName = $('#orderEntryDrug').value.trim();
      const dose = $('#orderEntryDose').value.trim();
      const unit = $('#orderEntryUnit').value.trim();
      const route = $('#orderEntryRoute').value.trim();
      const frequency = $('#orderEntryFrequency').value.trim();
      const startAtRaw = $('#orderEntryStartAt').value;
      const startAtDate = startAtRaw ? new Date(startAtRaw) : new Date();
      if (Number.isNaN(startAtDate.getTime())) {
        throw new Error('开始时间格式不正确，请重新选择开始时间');
      }
      const startAt = startAtDate.toISOString();
      const doctor = $('#orderEntryDoctor').value.trim() || '测医师A';
      if (!drugName || !dose || !unit || !route || !frequency) {
        throw new Error('药品名称、剂量、单位、途径、频次不能为空');
      }

      const newId = Date.now() * 1000 + Math.floor(Math.random() * 1000);
      const payload = {
        id: newId,
        admission_id: state.currentAdmission.id,
        patient_id: state.currentPatient.id,
        start_at: startAt,
        category: $('#orderEntryCategory').value,
        item_name: drugName,
        spec: $('#orderEntrySpec').value.trim(),
        dose,
        unit,
        route,
        frequency,
        ordered_by: doctor,
        signed_at: new Date().toISOString(),
        status: 'active',
        remark: $('#orderEntryRemark').value.trim(),
      };

      const hisResp = await fetch(HIS_API + '/order_long', {
        method: 'POST',
        headers: HEADERS_W,
        body: JSON.stringify(payload),
      });
      if (!hisResp.ok) {
        const msg = await hisResp.text().catch(() => '');
        throw new Error(`Mock HIS 写入失败 ${hisResp.status} ${msg}`);
      }

      $('#orderEntryModal').classList.remove('active');
      toast(`HIS 医嘱已保存：${drugName} ${dose}${unit} ${route} ${frequency}\n正在同步药学平台，请稍后查看工作台提醒`, 'ok');
      await app.selectPatient(state.currentPatient.id);
      app.notifyPharmacyOrderCreated({
        orderId: String(newId),
        patientSourceId: String(state.currentPatient.id),
        encounterSourceId: String(state.currentAdmission.id),
        drugName,
        dosage: dose,
        dosageUnit: unit,
        route,
        frequency,
        startAt,
        status: 'active',
        prescriberName: doctor,
        remark: payload.remark,
      });
    } catch (e) {
      toast(e.message || '保存医嘱失败', 'warn');
    } finally {
      if (btn) {
        btn.dataset.busy = '0';
        btn.disabled = false;
        btn.innerHTML = '<i class="fa-solid fa-check"></i> 保存并提交';
      }
    }
  },
  async notifyPharmacyOrderCreated(payload) {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const notifyResp = await fetch(CDS_API + '/order-created', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify(payload),
      });
      clearTimeout(timer);
      if (!notifyResp.ok) {
        toast('药学平台同步未确认，可稍后刷新工作台查看', 'warn');
        return;
      }
      const body = await notifyResp.json().catch(() => ({}));
      const notifyOk = body?.code === 0 || body?.success === true || body?.data?.ok === true;
      const rowsWritten = body?.data?.rowsWritten ?? 0;
      toast(notifyOk ? `药学平台已生成主动提醒（CDR 写入 ${rowsWritten} 条）` : '药学平台同步未确认，可稍后刷新工作台查看', notifyOk ? 'ok' : 'warn');
    } catch (e) {
      toast('HIS 已保存；药学平台同步稍后可刷新确认', 'warn');
    }
  },
};

window.addEventListener('DOMContentLoaded', () => app.init());
