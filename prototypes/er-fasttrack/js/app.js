/* ============================================================
   ER FastTrack — Application engine
   Vanilla JS SPA. No build step, no external dependencies.
   Renders patient + clinician screens, holds shared in-memory
   state so a patient created in the intake flow appears on the
   nurse dashboard.
   ============================================================ */

const App = (() => {
  'use strict';

  /* ---------------- State ---------------- */
  const state = {
    mode: 'patient',            // 'patient' | 'clinician' | 'case'
    route: 'welcome',           // current patient/clinician screen
    patients: ERData.seedPatients(),
    draft: null,                // patient being created
    flow: [],                   // active adaptive question list
    qIndex: 0,                  // current question index
    activePatientId: null,      // clinician detail view
    nextId: 248
  };

  const $ = (sel, root = document) => root.querySelector(sel);
  const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]));

  function nowTime() {
    return new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  }

  /* ---------------- Toast ---------------- */
  function toast(msg, kind = '') {
    let wrap = $('.toast-wrap');
    if (!wrap) { wrap = el('<div class="toast-wrap" aria-live="polite"></div>'); document.body.appendChild(wrap); }
    const t = el(`<div class="toast ${kind}"><span class="ico" aria-hidden="true">${kind === 'ok' ? '✓' : 'ℹ'}</span><span>${esc(msg)}</span></div>`);
    wrap.appendChild(t);
    setTimeout(() => t.remove(), 3200);
  }

  /* ---------------- Modal ---------------- */
  function openModal(node) {
    const backdrop = el('<div class="modal-backdrop" role="dialog" aria-modal="true"></div>');
    backdrop.appendChild(node);
    backdrop.addEventListener('click', (e) => { if (e.target === backdrop) backdrop.remove(); });
    document.addEventListener('keydown', function esc(e){ if (e.key === 'Escape'){ backdrop.remove(); document.removeEventListener('keydown', esc);} });
    document.body.appendChild(backdrop);
    const f = backdrop.querySelector('button, input, select, [tabindex]'); if (f) f.focus();
    return backdrop;
  }

  /* ================================================================
     RENDER ROOT
     ================================================================ */
  function render() {
    const root = $('#view');
    root.innerHTML = '';
    // reflect mode on the mode switch
    document.querySelectorAll('.mode-switch button').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.mode === state.mode)));

    if (state.mode === 'patient')   root.appendChild(renderPatient());
    else if (state.mode === 'clinician') root.appendChild(renderClinician());
    else root.appendChild(renderCase());

    // move focus to the new screen heading for screen-reader users
    const h = root.querySelector('h1, h2'); if (h) { h.setAttribute('tabindex','-1'); h.focus({ preventScroll: false }); }
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function go(route) { state.route = route; render(); }
  function setMode(mode) {
    state.mode = mode;
    if (mode === 'patient' && !['welcome'].includes(state.route)) { /* keep route if mid-flow */ }
    if (mode === 'clinician') state.route = state.activePatientId ? 'detail' : 'dashboard';
    if (mode === 'case') state.route = 'case';
    render();
  }

  /* ================================================================
     PATIENT MODE
     ================================================================ */
  const PATIENT_STEPS = ['basics','reason','symptoms','review','measurements','confirm'];

  function deviceWrap(inner, progress) {
    const prog = progress
      ? `<div class="progress"><span class="count">Step ${progress.i} of ${progress.n}</span><div class="bar"><i style="width:${Math.round(progress.i/progress.n*100)}%"></i></div></div>`
      : '';
    const d = el(`<div class="device"><div class="device-top">${prog}</div><div class="screen" id="patient-screen"></div></div>`);
    d.querySelector('.screen').appendChild(inner);
    return d;
  }

  function renderPatient() {
    switch (state.route) {
      case 'welcome':      return scrWelcome();
      case 'basics':       return deviceWrap(scrBasics(), { i:1, n:6 });
      case 'reason':       return deviceWrap(scrReason(), { i:2, n:6 });
      case 'symptoms':     return deviceWrap(scrSymptom(), { i:3, n:6 });
      case 'review':       return deviceWrap(scrReview(), { i:4, n:6 });
      case 'measurements': return deviceWrap(scrMeasurements(), { i:5, n:6 });
      case 'confirm':      return deviceWrap(scrConfirm(), { i:6, n:6 });
      case 'waiting':      return deviceWrap(scrWaiting());
      case 'changed-confirm': return deviceWrap(scrChangedConfirm());
      default:             return scrWelcome();
    }
  }

  /* ---- 1. Welcome ---- */
  function scrWelcome() {
    const wrap = el(`<div class="device"><div class="screen">
      <p class="eyebrow">ER FastTrack</p>
      <h1 class="screen-title">Get checked in faster.</h1>
      <p class="lede">Answer a few questions about what you're experiencing. Your information will be available to our clinical team for review.</p>
      <div class="choice-list" style="margin-bottom:16px">
        <button class="btn btn-primary" id="start">Start check-in</button>
        <button class="btn btn-emergency" id="help"><span aria-hidden="true">🆘</span> I need immediate help</button>
      </div>
      <div class="note note-brand"><span class="ico" aria-hidden="true">ℹ️</span>
        <div><strong>This tool does not replace emergency care.</strong> If you feel you are in danger, tell a staff member now or call emergency services.</div>
      </div>
      <p style="text-align:center;margin-top:18px"><button class="btn btn-quiet" id="to-case">View the design case study →</button></p>
    </div></div>`);
    $('#start', wrap).onclick = () => { startDraft(); go('basics'); };
    $('#help', wrap).onclick = () => openImmediateHelp();
    $('#to-case', wrap).onclick = () => setMode('case');
    return wrap;
  }

  function openImmediateHelp() {
    const m = el(`<div class="modal">
      <h2>Getting you help</h2>
      <p class="lede">If this is a life-threatening emergency, please:</p>
      <div class="note note-urgent"><span class="ico" aria-hidden="true">🚨</span>
        <div>Tell a staff member at the front desk immediately, or call your local emergency number. Do not wait to finish check-in.</div>
      </div>
      <p style="margin-top:8px;color:var(--ink-2);font-size:var(--fs-sm)">A member of our team has been notified that someone requested immediate help at the kiosk. (Prototype: no real alert is sent.)</p>
      <div class="btn-row"><button class="btn btn-secondary" id="mclose">Back</button></div>
    </div>`);
    const bd = openModal(m);
    $('#mclose', m).onclick = () => bd.remove();
  }

  function startDraft() {
    state.draft = {
      id: state.nextId, name: '', dob: '', language: 'English',
      concern: null, concernLabel: '', reason: '',
      reported: {}, painReported: null, painNote: '',
      measured: {}, status: 'await', checkin: nowTime(),
      timeline: [], notes: [], priority: null, conditionChanges: []
    };
  }

  /* ---- 2. Basic information ---- */
  function scrBasics() {
    const d = state.draft;
    const wrap = el(`<div>
      <h1 class="screen-title">A few basics</h1>
      <p class="lede">We only ask what we need. You can use a nickname or the ID on your wristband.</p>
      <div class="field">
        <label for="f-name">Name or patient ID</label>
        <input id="f-name" autocomplete="off" inputmode="text" value="${esc(d.name)}" placeholder="e.g. J. Rivera or wristband #">
      </div>
      <div class="field">
        <label for="f-dob">Date of birth <span class="hint">(helps us find your records)</span></label>
        <input id="f-dob" type="date" value="${esc(d.dob)}">
      </div>
      <div class="field">
        <label for="f-lang">Preferred language</label>
        <select id="f-lang">
          ${['English','Spanish','Mandarin','Vietnamese','Arabic','Tagalog','French','Other'].map(l => `<option ${l===d.language?'selected':''}>${l}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="f-reason">In a few words, why are you here today?</label>
        <input id="f-reason" autocomplete="off" value="${esc(d.reason)}" placeholder="e.g. trouble breathing">
      </div>
      <div class="btn-row">
        <button class="btn btn-secondary" id="back">Back</button>
        <button class="btn btn-primary" id="next">Continue</button>
      </div>
    </div>`);
    $('#back', wrap).onclick = () => go('welcome');
    $('#next', wrap).onclick = () => {
      d.name = $('#f-name', wrap).value.trim() || `Patient #${d.id}`;
      d.dob = $('#f-dob', wrap).value;
      d.language = $('#f-lang', wrap).value;
      d.reason = $('#f-reason', wrap).value.trim();
      go('reason');
    };
    return wrap;
  }

  /* ---- 3. Reason for visit (chief concern) ---- */
  function scrReason() {
    const d = state.draft;
    const wrap = el(`<div>
      <h1 class="screen-title">What brought you to the ER today?</h1>
      <p class="lede">Choose the one that fits best. We'll only ask follow-up questions about what you pick.</p>
      <div class="choice-list" role="group" aria-label="Main reason for visit"></div>
      <div class="btn-row"><button class="btn btn-secondary" id="back">Back</button></div>
    </div>`);
    const list = $('.choice-list', wrap);
    ERData.CONCERNS.forEach(c => {
      const b = el(`<button class="choice ${d.concern===c.id?'selected':''}" role="button" aria-pressed="${d.concern===c.id}">
        <span class="ico" aria-hidden="true">${c.icon}</span><span>${esc(c.label)}</span><span class="tick" aria-hidden="true">✓</span></button>`);
      b.onclick = () => {
        d.concern = c.id; d.concernLabel = c.label;
        d.reported = {}; d.painReported = null;
        state.flow = ERData.FLOWS[c.id] || [];
        state.qIndex = 0;
        go('symptoms');
      };
      list.appendChild(b);
    });
    $('#back', wrap).onclick = () => go('basics');
    return wrap;
  }

  /* ---- 4. Adaptive symptom intake (one question per screen) ---- */
  function scrSymptom() {
    const d = state.draft;
    const flow = state.flow;
    const q = flow[state.qIndex];
    if (!q) { go('review'); return el('<div></div>'); }

    const totalWithin = flow.length;
    const wrap = el(`<div>
      <p class="eyebrow">${esc(d.concernLabel)}</p>
      <h2 class="screen-title">${esc(q.text)}</h2>
      ${q.hint ? `<p class="lede">${esc(q.hint)}</p>` : ''}
      <div id="qbody"></div>
      <div class="btn-row"><button class="btn btn-secondary" id="back">Back</button><button class="btn btn-primary" id="next" ${q.type==='single'?'style="display:none"':''}>Continue</button></div>
      <p style="text-align:center;color:var(--ink-3);font-size:var(--fs-xs);margin-top:10px">Question ${state.qIndex+1} of ${totalWithin} for this concern</p>
    </div>`);
    const body = $('#qbody', wrap);

    const advance = () => {
      if (state.qIndex < flow.length - 1) { state.qIndex++; go('symptoms'); }
      else go('review');
    };

    if (q.type === 'single') {
      const g = el('<div class="choice-list" role="group"></div>');
      q.options.forEach(o => {
        const sel = d.reported[q.id] === o.v;
        const b = el(`<button class="choice ${sel?'selected':''}" aria-pressed="${sel}"><span>${esc(o.label)}</span><span class="tick" aria-hidden="true">✓</span></button>`);
        b.onclick = () => { d.reported[q.id] = o.v; advance(); };
        g.appendChild(b);
      });
      body.appendChild(g);
    } else if (q.type === 'multi') {
      const cur = new Set(d.reported[q.id] || []);
      const g = el('<div class="choice-list" role="group"></div>');
      q.options.forEach(o => {
        const b = el(`<button class="choice ${cur.has(o.v)?'selected':''}" aria-pressed="${cur.has(o.v)}"><span>${esc(o.label)}</span><span class="tick" aria-hidden="true">✓</span></button>`);
        b.onclick = () => {
          if (o.v === 'none') { cur.clear(); cur.add('none'); }
          else { cur.delete('none'); cur.has(o.v) ? cur.delete(o.v) : cur.add(o.v); }
          d.reported[q.id] = [...cur];
          g.querySelectorAll('.choice').forEach((btn,i) => {
            const val = q.options[i].v; const on = cur.has(val);
            btn.classList.toggle('selected', on); btn.setAttribute('aria-pressed', String(on));
          });
        };
        g.appendChild(b);
      });
      body.appendChild(g);
      $('#next', wrap).onclick = advance;
    } else if (q.type === 'scale') {
      const val = (d.painReported == null ? 0 : d.painReported);
      const s = el(`<div>
        <div style="display:flex;justify-content:space-between;font-size:var(--fs-2xl);font-weight:800;color:var(--brand-ink)"><span id="pv">${val}</span><span style="color:var(--ink-3);font-size:var(--fs-md);align-self:flex-end">/ 10</span></div>
        <input id="prange" type="range" min="0" max="10" step="1" value="${val}" style="width:100%;height:44px" aria-label="Discomfort from 0 to 10">
        <div style="display:flex;justify-content:space-between;color:var(--ink-3);font-size:var(--fs-xs)"><span>No discomfort</span><span>Worst imaginable</span></div>
      </div>`);
      body.appendChild(s);
      const r = $('#prange', s), pv = $('#pv', s);
      r.oninput = () => { pv.textContent = r.value; d.painReported = Number(r.value); };
      d.painReported = d.painReported == null ? 0 : d.painReported;
      $('#next', wrap).onclick = advance;
    } else if (q.type === 'text') {
      const ta = el(`<div class="field"><input id="qtext" value="${esc(d.reported[q.id]||'')}" placeholder="Type a few words"></div>`);
      body.appendChild(ta);
      $('#next', wrap).onclick = () => { d.reported[q.id] = $('#qtext', ta).value.trim(); if (d.reason==='') d.reason = d.reported[q.id]; advance(); };
    }

    $('#back', wrap).onclick = () => {
      if (state.qIndex > 0) { state.qIndex--; go('symptoms'); }
      else go('reason');
    };
    return wrap;
  }

  /* Build human-readable reported chips for a patient/draft */
  function reportedItems(p) {
    const items = [];
    const r = p.reported || {};
    const push = (txt) => txt && items.push(txt);
    if (r.onset) push(ERData.LABELS.onset[r.onset]);
    if (r.sudden) push(ERData.LABELS.sudden[r.sudden]);
    if (r.worse) push(ERData.LABELS.worse[r.worse]);
    if (r.speak) push(ERData.LABELS.speak[r.speak]);
    if (r.active && (p.concern==='breathing')) push(ERData.LABELS.active[r.active]);
    if (r.airway) push(ERData.LABELS.airway[r.airway]);
    if (r.swelling) push(ERData.LABELS.swelling[r.swelling]);
    if (r.amount) push(ERData.LABELS.amount[r.amount]);
    if (r.controlled) push(ERData.LABELS.controlled[r.controlled]);
    if (r.spread === 'yes') push('Discomfort radiates');
    if (r.breath_too === 'yes') push('With shortness of breath/sweating');
    if (Array.isArray(r.symptoms) && r.symptoms.length && !(r.symptoms.length===1 && r.symptoms[0]==='none'))
      push('Also: ' + r.symptoms.filter(x=>x!=='none').map(x=>x.replace('_',' ')).join(', '));
    if (r.describe) push('“' + r.describe + '”');
    if (typeof p.painReported === 'number') push('Pain reported: ' + p.painReported + '/10');
    if (p.painNote) push(p.painNote);
    return items;
  }

  /* ---- 5. Patient-reported information review ---- */
  function scrReview() {
    const d = state.draft;
    const items = reportedItems(d);
    const wrap = el(`<div>
      <h2 class="screen-title">Please review what you told us</h2>
      <p class="lede">Make sure this looks right. You can go back and change anything.</p>
      <div class="data-card card-reported">
        <h3><span aria-hidden="true">🗣️</span> Reported by you <span class="badge">You said</span></h3>
        <p class="sub">This is what you described. Staff will confirm it during your assessment.</p>
        <ul style="margin:0;padding-left:18px">
          <li>Reason: <strong>${esc(d.concernLabel || d.reason || '—')}</strong></li>
          ${items.map(i => `<li>${esc(i)}</li>`).join('') || '<li>No additional details</li>'}
        </ul>
      </div>
      <div class="note"><span class="ico" aria-hidden="true">🔒</span><div>Your self-report helps staff prepare. It is never treated as a medical measurement or a final decision.</div></div>
      <div class="btn-row"><button class="btn btn-secondary" id="back">Go back</button><button class="btn btn-primary" id="next">Looks right</button></div>
    </div>`);
    $('#back', wrap).onclick = () => { state.flow = ERData.FLOWS[d.concern]||[]; state.qIndex = Math.max(0,state.flow.length-1); go('symptoms'); };
    $('#next', wrap).onclick = () => go('measurements');
    return wrap;
  }

  /* ---- 6. Measurements (only if actually obtained) ---- */
  function scrMeasurements() {
    const d = state.draft;
    const wrap = el(`<div>
      <h2 class="screen-title">Measurements</h2>
      <p class="lede">If a staff member or a connected device has taken any readings, they can be entered here. Otherwise, skip this — nothing is invented.</p>
      <div class="data-card card-measured">
        <h3><span aria-hidden="true">📟</span> Measured (device / staff) <span class="badge">Measured</span></h3>
        <p class="sub">Left blank unless obtained from a validated device.</p>
        <div class="field"><label for="m-spo2">SpO₂ (%)</label><input id="m-spo2" inputmode="numeric" placeholder="e.g. 97" value="${d.measured.spo2??''}"></div>
        <div class="field"><label for="m-hr">Heart rate (bpm)</label><input id="m-hr" inputmode="numeric" placeholder="e.g. 78" value="${d.measured.hr??''}"></div>
        <div class="field"><label for="m-temp">Temperature (°F)</label><input id="m-temp" inputmode="decimal" placeholder="e.g. 98.6" value="${d.measured.temp??''}"></div>
      </div>
      <div class="btn-row"><button class="btn btn-secondary" id="skip">Skip — none taken</button><button class="btn btn-primary" id="next">Continue</button></div>
    </div>`);
    const collect = () => {
      const v = (id) => { const x = $(id, wrap).value.trim(); return x === '' ? undefined : Number(x); };
      d.measured = {};
      const spo2 = v('#m-spo2'), hr = v('#m-hr'), temp = v('#m-temp');
      if (spo2 !== undefined && !Number.isNaN(spo2)) d.measured.spo2 = spo2;
      if (hr !== undefined && !Number.isNaN(hr)) d.measured.hr = hr;
      if (temp !== undefined && !Number.isNaN(temp)) d.measured.temp = temp;
    };
    $('#skip', wrap).onclick = () => { d.measured = {}; go('confirm'); };
    $('#next', wrap).onclick = () => { collect(); go('confirm'); };
    return wrap;
  }

  /* ---- 7. Final check-in confirmation ---- */
  function scrConfirm() {
    const d = state.draft;
    const flag = ERFlags.evaluate(d);
    const measured = Object.keys(d.measured);
    const wrap = el(`<div>
      <h2 class="screen-title">Ready to send to the clinical team</h2>
      <p class="lede">Here's a summary. Nothing here decides your priority — a nurse reviews everything.</p>

      <div class="data-card card-reported">
        <h3><span aria-hidden="true">🗣️</span> Patient reported <span class="badge">You said</span></h3>
        <ul style="margin:0;padding-left:18px">${reportedItems(d).map(i=>`<li>${esc(i)}</li>`).join('') || '<li>—</li>'}</ul>
      </div>

      <div class="data-card card-measured">
        <h3><span aria-hidden="true">📟</span> Measured <span class="badge">Measured</span></h3>
        ${measured.length ? `<dl class="kv">${measured.map(k=>{const v=ERData.VITALS[k];const ab=ERData.isAbnormal(k,d.measured[k]);return `<dt>${v.label}</dt><dd class="${ab?'abn':''}">${d.measured[k]}${v.unit}</dd>`;}).join('')}</dl>` : '<p class="sub" style="margin:0">No measurements entered. None will be invented.</p>'}
      </div>

      ${flag.level==='review'
        ? `<div class="flag"><div class="flag-head"><span aria-hidden="true">⚠️</span> Potential urgent information</div>
             <p class="flag-sub">Your responses contain information that may require prompt clinical review. This is <strong>not a diagnosis</strong> and does <strong>not</strong> set your priority. Here's why it was flagged for staff:</p>
             <ul>${flag.reasons.map(r=>`<li>${esc(r)}</li>`).join('')}</ul></div>`
        : `<div class="flag flag-none"><div class="flag-head"><span aria-hidden="true">📋</span> No automated flags</div><p class="flag-sub">A nurse will still review everything you shared.</p></div>`}

      <button class="btn btn-primary" id="send">Send to clinical team</button>
      <div class="btn-row"><button class="btn btn-secondary" id="back">Back</button></div>
    </div>`);
    $('#back', wrap).onclick = () => go('measurements');
    $('#send', wrap).onclick = () => finalizeDraft(flag);
    return wrap;
  }

  function finalizeDraft(flag) {
    const d = state.draft;
    d.status = flag.level === 'review' ? 'review' : 'await';
    d.timeline = [
      { t: d.checkin, e: 'Patient checked in' },
      { t: nowTime(), e: 'Questionnaire completed' }
    ];
    if (Object.keys(d.measured).length) d.timeline.push({ t: nowTime(), e: 'Measurement entered — staff device' });
    state.patients.unshift(d);       // appears at top of nurse dashboard
    state.activePatientId = d.id;
    go('waiting');
    toast('Your information was sent to the clinical team.', 'ok');
  }

  /* ---- 8. Waiting status ---- */
  function scrWaiting() {
    const d = currentPatient();
    const changed = d.conditionChanges.length;
    const wrap = el(`<div>
      <h2 class="screen-title">Your ER visit</h2>
      <p class="lede">Thanks, ${esc(displayName(d))}. Here's where things stand.</p>
      <ol class="stepper">
        <li class="done"><span class="dot" aria-hidden="true">✓</span><div><div class="s-label">Check-in complete</div></div></li>
        <li class="done"><span class="dot" aria-hidden="true">✓</span><div><div class="s-label">Information sent to clinical staff</div></div></li>
        <li class="current"><span class="dot" aria-hidden="true">●</span><div><div class="s-label">Awaiting clinical assessment</div><div class="s-desc">A nurse is reviewing patients now.</div></div></li>
        <li class="todo"><span class="dot" aria-hidden="true">○</span><div><div class="s-label">Treatment</div></div></li>
      </ol>

      <div class="wait-est"><div class="num">45–75</div><div class="cap">Estimated minutes</div></div>
      <div class="note"><span class="ico" aria-hidden="true">ℹ️</span><div>Emergency departments prioritize patients according to medical need. Your wait may change if another patient requires more urgent care.</div></div>

      <div class="status-msg"><span class="ico" aria-hidden="true">📨</span><div>Your information has been received and is waiting for clinical review. You don't need to check in at the desk — we'll come to you.</div></div>
      ${changed ? `<div class="status-msg" style="background:var(--review-tint)"><span class="ico" aria-hidden="true">🔔</span><div>Your update (“${esc(d.conditionChanges[d.conditionChanges.length-1].label)}”) was sent to the clinical team.</div></div>` : ''}

      <div class="sticky-cta"><button class="btn btn-change" id="changed"><span aria-hidden="true">🔄</span> My condition has changed</button></div>
      <p style="text-align:center;margin-top:14px"><button class="btn btn-quiet" id="peek">See the nurse's view of this →</button></p>
    </div>`);
    $('#changed', wrap).onclick = () => openConditionChange();
    $('#peek', wrap).onclick = () => { state.activePatientId = d.id; setMode('clinician'); };
    return wrap;
  }

  /* ---- 9. Condition-change flow (modal → choose → send) ---- */
  function openConditionChange() {
    const opts = [
      { v: 'pain', label: 'My pain became much worse' },
      { v: 'breathing', label: "I'm having more difficulty breathing" },
      { v: 'faint', label: 'I feel faint or significantly different' },
      { v: 'newsym', label: 'I developed a new symptom' },
      { v: 'other', label: 'My symptoms changed in another way' }
    ];
    const m = el(`<div class="modal">
      <h2>What changed?</h2>
      <p class="lede">Tell us what's different. The clinical team will see this — it does not change your priority automatically.</p>
      <div class="choice-list" id="cc-list"></div>
      <div class="btn-row"><button class="btn btn-secondary" id="cc-cancel">Cancel</button></div>
    </div>`);
    const bd = openModal(m);
    const list = $('#cc-list', m);
    opts.forEach(o => {
      const b = el(`<button class="choice"><span>${esc(o.label)}</span></button>`);
      b.onclick = () => { bd.remove(); sendConditionChange(o.label); };
      list.appendChild(b);
    });
    $('#cc-cancel', m).onclick = () => bd.remove();
  }

  function sendConditionChange(label) {
    const d = currentPatient();
    const t = nowTime();
    d.conditionChanges.push({ time: t, label });
    d.timeline.push({ t, e: 'Condition-change notification: “' + label + '”' });
    if (d.status === 'await') d.status = 'review'; // surfaces for review; nurse still decides
    go('changed-confirm');
  }

  /* ---- 10. Updated-status confirmation ---- */
  function scrChangedConfirm() {
    const d = currentPatient();
    const last = d.conditionChanges[d.conditionChanges.length - 1];
    const wrap = el(`<div>
      <h2 class="screen-title">Thanks — we've told the team</h2>
      <div class="data-card card-reported">
        <h3><span aria-hidden="true">🔔</span> Update sent <span class="badge">You said</span></h3>
        <p class="sub">${esc(last.time)}</p>
        <p style="margin:0;font-weight:600">“${esc(last.label)}”</p>
      </div>
      <div class="note"><span class="ico" aria-hidden="true">ℹ️</span><div>A nurse will review your update. If you feel much worse or unsafe, please tell a staff member right away.</div></div>
      <button class="btn btn-primary" id="back">Back to my status</button>
      <p style="text-align:center;margin-top:12px"><button class="btn btn-quiet" id="peek">See how this appears to the nurse →</button></p>
    </div>`);
    $('#back', wrap).onclick = () => go('waiting');
    $('#peek', wrap).onclick = () => { state.activePatientId = d.id; setMode('clinician'); };
    return wrap;
  }

  function currentPatient() {
    return state.patients.find(p => p.id === state.activePatientId) || state.draft || state.patients[0];
  }
  function displayName(p){ return p.name && !/^Patient #/.test(p.name) ? p.name : (p.name || `Patient #${p.id}`); }

  /* ================================================================
     CLINICIAN MODE
     ================================================================ */
  function renderClinician() {
    if (state.route === 'detail' && state.activePatientId != null) return scrDetail();
    return scrDashboard();
  }

  const STATUS_META = {
    await:    { pill: 'await',    label: 'Awaiting clinical review', icon: '⏳' },
    review:   { pill: 'review',   label: 'Awaiting review · flag',   icon: '⚠️' },
    progress: { pill: 'progress', label: 'Clinical assessment started', icon: '▶' }
  };

  function scrDashboard() {
    const patients = state.patients;
    const flagged = patients.filter(p => ERFlags.evaluate(p).level === 'review');
    const changes = patients.flatMap(p => p.conditionChanges.map(c => ({ p, c })))
                            .sort((a,b) => 0); // keep insertion order

    const wrap = el(`<div class="clin">
      <div class="clin-head">
        <div>
          <h1>Clinical dashboard <span class="proto-tag">Prototype</span></h1>
          <p>Patients report. Technology organizes. <strong>You decide.</strong></p>
        </div>
        <div class="clin-metrics">
          <div class="metric"><div class="n">${patients.length}</div><div class="l">In department</div></div>
          <div class="metric"><div class="n">${patients.filter(p=>p.status!=='progress').length}</div><div class="l">Awaiting review</div></div>
          <div class="metric"><div class="n">${flagged.length}</div><div class="l">Review recommended</div></div>
        </div>
      </div>

      <div id="notif-area"></div>

      <div class="section-label"><h2>Clinical review</h2><span class="desc">Ordered by check-in time, not by any automated priority. You determine priority.</span><span class="rule"></span></div>
      <div class="queue" id="queue"></div>

      <div class="foot-disclaimer">Prototype only — not a validated medical device or clinical decision-support system. All patient data is fictional. Automated flags surface information for review and never assign a triage category or diagnosis.</div>
    </div>`);

    // Condition-change notifications
    const notif = $('#notif-area', wrap);
    const allChanges = [];
    patients.forEach(p => p.conditionChanges.forEach(c => allChanges.push({ p, c })));
    if (allChanges.length) {
      const stack = el(`<div><div class="section-label"><h2>New condition-change reports</h2><span class="desc">Patient-reported updates while waiting. Review and decide.</span><span class="rule"></span></div><div class="notif-stack"></div></div>`);
      const s = $('.notif-stack', stack);
      allChanges.slice(-4).reverse().forEach(({p,c}) => {
        const n = el(`<div class="notif"><span class="ico" aria-hidden="true">🔔</span>
          <div class="body"><b>${esc(p.name)}</b> reported: “${esc(c.label)}” <div class="time">${esc(c.time)} · ${esc(p.concernLabel)}</div></div>
          <button class="btn btn-secondary" style="width:auto">Open</button></div>`);
        n.querySelector('button').onclick = () => { state.activePatientId = p.id; go('detail'); };
        s.appendChild(n);
      });
      notif.appendChild(stack);
    }

    // Queue cards (sorted by check-in order = insertion; NOT by AI priority)
    const q = $('#queue', wrap);
    patients.forEach(p => q.appendChild(patientCard(p)));
    return wrap;
  }

  function patientCard(p) {
    const flag = ERFlags.evaluate(p);
    const sm = STATUS_META[p.status] || STATUS_META.await;
    const rep = reportedItems(p).slice(0, 4);
    const measured = Object.keys(p.measured);

    const card = el(`<article class="pcard ${flag.level==='review'?'flagged':''}">
      <div class="pcard-top">
        <div class="row1"><span class="pid">${esc(p.name)}</span><span class="checkin">Check-in ${esc(p.checkin)}</span></div>
        <div class="concern">${esc(p.concernLabel)}</div>
        <span class="status-pill ${sm.pill}"><span aria-hidden="true">${sm.icon}</span> ${esc(sm.label)}</span>
      </div>
      <div class="pcard-body">
        <div class="mini rep"><h4><span aria-hidden="true">🗣️</span> Patient reported</h4><div class="chips">${rep.map(x=>`<span class="chip">${esc(x)}</span>`).join('') || '<span class="chip">—</span>'}</div></div>
        <div class="mini mea"><h4><span aria-hidden="true">📟</span> Measured</h4><div class="chips">${measured.length ? measured.map(k=>{const v=ERData.VITALS[k];const ab=ERData.isAbnormal(k,p.measured[k]);return `<span class="chip ${ab?'abn':''}">${v.label} ${p.measured[k]}${v.unit}</span>`;}).join('') : '<span class="chip">None entered</span>'}</div></div>
        <div class="flag-line ${flag.level==='review'?'':'none'}"><span aria-hidden="true">${flag.level==='review'?'⚠️':'📋'}</span> ${flag.level==='review'?'Review recommended':'No automated flags'}</div>
      </div>
      <div class="pcard-foot"><button class="btn btn-primary" style="width:100%">Review patient</button></div>
    </article>`);
    card.querySelector('.pcard-foot button').onclick = () => { state.activePatientId = p.id; go('detail'); };
    return card;
  }

  /* ---- Patient detail (clinician) ---- */
  function scrDetail() {
    const p = state.patients.find(x => x.id === state.activePatientId);
    if (!p) { go('dashboard'); return el('<div></div>'); }
    const flag = ERFlags.evaluate(p);
    const measured = Object.keys(p.measured);
    const rep = reportedItems(p);

    const wrap = el(`<div class="clin">
      <p><button class="btn btn-quiet" id="back">← Back to dashboard</button></p>
      <div class="clin-head" style="margin-bottom:14px">
        <div><h1>${esc(p.name)} <span class="proto-tag">Prototype</span></h1>
        <p>Chief concern: <strong>${esc(p.concernLabel)}</strong> · Check-in ${esc(p.checkin)} · ${esc(p.language)}</p></div>
      </div>
      <div class="detail">
        <div>
          <div class="panel"><h2><span class="tag tag-rep">Reported</span> Patient reported</h2>
            <dl class="kv">
              ${detailReportedRows(p)}
            </dl>
            ${p.painNote ? `<p class="sub" style="color:var(--ink-3);margin:10px 0 0">Note: ${esc(p.painNote)}</p>`:''}
          </div>

          <div class="panel"><h2><span class="tag tag-mea">Measured</span> Measurements</h2>
            ${measured.length ? `<dl class="kv">${measured.map(k=>{const v=ERData.VITALS[k];const ab=ERData.isAbnormal(k,p.measured[k]);return `<dt>${v.label}${ab?` <span style="color:var(--ink-3);font-weight:500">(${v.note})</span>`:''}</dt><dd class="${ab?'abn':''}">${p.measured[k]}${v.unit}</dd>`;}).join('')}</dl>`
              : '<p class="sub" style="margin:0;color:var(--ink-3)">No measurements entered. The system does not invent readings.</p>'}
          </div>

          <div class="panel"><h2><span aria-hidden="true">🕒</span> Timeline</h2>
            <ul class="timeline">${p.timeline.map(t=>`<li><span class="t">${esc(t.t)}</span><span class="e">${esc(t.e)}</span></li>`).join('')}</ul>
          </div>
        </div>

        <div>
          <div class="panel">
            <h2><span aria-hidden="true">${flag.level==='review'?'⚠️':'📋'}</span> System-generated flags</h2>
            ${flag.level==='review'
              ? `<p style="margin:0 0 8px;color:var(--ink-2)">Potential urgent information detected. <strong>Not a diagnosis; not a priority.</strong> Reasons:</p>
                 <ul style="margin:0;padding-left:18px">${flag.reasons.map(r=>`<li style="margin:4px 0">${esc(r)}</li>`).join('')}</ul>`
              : `<p style="margin:0;color:var(--ink-2)">No automated flags. Clinical review still required.</p>`}
          </div>

          ${p.conditionChanges.length ? `<div class="panel"><h2><span aria-hidden="true">🔔</span> Condition-change reports</h2>
            <ul class="note-log">${p.conditionChanges.slice().reverse().map(c=>`<li><div class="meta">${esc(c.time)} · patient-reported</div>“${esc(c.label)}”</li>`).join('')}</ul></div>`:''}

          <div class="panel clin-decision">
            <div class="owner"><span aria-hidden="true">👩‍⚕️</span> Clinical decision — staff only</div>
            <h2 style="margin-top:2px">Set clinical priority</h2>
            <p class="sub" style="color:var(--ink-3);margin:0 0 4px">You assign priority based on your assessment. The system never does.</p>
            <div class="priority-set" id="prio"></div>
            <div class="decision-grid" style="margin-top:12px">
              <button class="btn btn-primary" id="assess">Assess patient</button>
              <button class="btn btn-secondary" id="note">Add note</button>
              <button class="btn btn-secondary" id="assist">Request assistance</button>
              <button class="btn btn-ghost btn-secondary" id="update">Update status</button>
            </div>
            <ul class="note-log" id="notelog">${(p.notes||[]).map(n=>`<li><div class="meta">${esc(n.meta)}</div>${esc(n.text)}</li>`).join('')}</ul>
          </div>
        </div>
      </div>
      <div class="foot-disclaimer">Prototype only — final medical decisions rest with qualified clinical staff.</div>
    </div>`);

    $('#back', wrap).onclick = () => go('dashboard');

    // priority chips (clinician-owned)
    const prio = $('#prio', wrap);
    [['immediate','#b02a37','Immediate'],['urgent','#b45309','Urgent'],['less-urgent','#1f6f8b','Less urgent'],['nonurgent','#2f7d4f','Non-urgent']]
      .forEach(([v,c,l]) => {
        const b = el(`<button class="prio" aria-pressed="${p.priority===v}"><span class="sw" style="background:${c}"></span>${l}</button>`);
        b.onclick = () => { p.priority = v; prio.querySelectorAll('.prio').forEach(x=>x.setAttribute('aria-pressed','false')); b.setAttribute('aria-pressed','true'); pushNote(p, 'Clinical priority set: ' + l); toast('Priority set by clinician: ' + l, 'ok'); refreshNoteLog(wrap, p); };
        prio.appendChild(b);
      });

    $('#assess', wrap).onclick = () => { p.status = 'progress'; p.timeline.push({ t: nowTime(), e: 'Clinical assessment started' }); pushNote(p,'Assessment started'); toast('Assessment started.', 'ok'); go('detail'); };
    $('#note', wrap).onclick = () => openNoteModal(p, wrap);
    $('#assist', wrap).onclick = () => { pushNote(p,'Immediate assistance requested'); toast('Assistance requested (prototype — no real alert sent).'); refreshNoteLog(wrap,p); };
    $('#update', wrap).onclick = () => { p.status = p.status==='await' ? 'review' : p.status; toast('Status refreshed.'); };
    return wrap;
  }

  function detailReportedRows(p) {
    const rows = [];
    const r = p.reported || {};
    if (r.onset) rows.push(['Started', ({minutes:'Within minutes',hours:'Within hours',today:'Earlier today',days:'Several days ago',longer:'Long ago'})[r.onset]]);
    if (r.sudden) rows.push(['Sudden onset', cap(r.sudden)]);
    if (r.worse) rows.push(['Worsening', cap(r.worse)]);
    if (p.concern==='breathing' && r.speak) rows.push(['Difficulty speaking', r.speak==='no'?'Yes':(r.speak==='yes'?'No':'Unsure')]);
    if (r.airway) rows.push(['Airway tightness', cap(r.airway)]);
    if (r.swelling) rows.push(['Swelling', cap(r.swelling)]);
    if (r.location) rows.push(['Location', cap(r.location)]);
    if (r.amount) rows.push(['Bleeding amount', cap(r.amount)]);
    if (Array.isArray(r.symptoms) && r.symptoms.filter(x=>x!=='none').length) rows.push(['Also reported', r.symptoms.filter(x=>x!=='none').map(x=>x.replace('_',' ')).join(', ')]);
    if (r.describe) rows.push(['In their words', '“'+r.describe+'”']);
    if (typeof p.painReported === 'number') rows.push(['Pain (self-report)', p.painReported+'/10']);
    return rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('') || '<dt>—</dt><dd>—</dd>';
  }
  const cap = (s) => s ? s.charAt(0).toUpperCase()+s.slice(1) : s;

  function pushNote(p, text) { (p.notes = p.notes||[]).push({ meta: 'Clinician · ' + nowTime(), text }); }
  function refreshNoteLog(wrap, p) { const log = $('#notelog', wrap); if (log) log.innerHTML = (p.notes||[]).map(n=>`<li><div class="meta">${esc(n.meta)}</div>${esc(n.text)}</li>`).join(''); }

  function openNoteModal(p, wrap) {
    const m = el(`<div class="modal"><h2>Add clinical note</h2>
      <div class="field"><label for="nt">Note</label><input id="nt" placeholder="e.g. Reassessed, breathing stable"></div>
      <div class="btn-row"><button class="btn btn-secondary" id="c">Cancel</button><button class="btn btn-primary" id="s">Save note</button></div></div>`);
    const bd = openModal(m);
    $('#c', m).onclick = () => bd.remove();
    $('#s', m).onclick = () => { const v = $('#nt', m).value.trim(); if (v){ pushNote(p, v); refreshNoteLog(wrap, p); toast('Note added.', 'ok'); } bd.remove(); };
  }

  /* ================================================================
     CASE STUDY
     ================================================================ */
  function renderCase() {
    const wrap = el(`<div class="case">
      <p class="eyebrow">UX / UI Case study</p>
      <h1>ER FastTrack</h1>
      <p class="tagline">Less repeating. Faster information. Better communication.</p>

      <section><h2>Problem</h2>
        <p>Emergency departments get crowded. Patients wait a long time and feel forgotten, while nurses repeatedly collect the same basic information, re-document symptoms, and watch for changes. Repetitive intake and poor communication add avoidable delay.</p>
      </section>

      <section><h2>Insight</h2>
        <p>The solution should <strong>not</strong> try to replace triage professionals. It should make the information they need faster and easier to access. Crucially, patients are poor judges of their own acuity — one emergency-department study found <strong>65% of patients overestimated</strong> their acuity and <strong>8% underestimated</strong> it. Asking patients to rank their own emergency would create a second problem for nurses.</p>
        <p class="cite">Grounding references: ESI v5 Handbook (Emergency Nurses Association, 2023) “high-risk vital signs” decision point; adult vital-sign thresholds (NCBI/NIH StatPearls); self-triage accuracy (PubMed 33884243). Prototype question sets are illustrative, not a validated protocol.</p>
      </section>

      <section><h2>Solution</h2>
        <p>A patient intake experience paired with a nurse-facing dashboard. The core pipeline keeps every actor in the right role:</p>
        <div class="pipeline">
          <span class="step">Patient reports</span><span class="arrow">→</span>
          <span class="step">System structures</span><span class="arrow">→</span>
          <span class="step">Nurse reviews</span><span class="arrow">→</span>
          <span class="step">Clinician decides</span>
        </div>
      </section>

      <section><h2>Key design decisions</h2>
        <div class="grid-2">
          <div class="callout"><h3>Don't ask patients to rank their emergency</h3><p>No green/yellow/red self-selection. Patients describe what's happening; the system structures it; clinical staff assign priority.</p></div>
          <div class="callout"><h3>Separate reported vs measured</h3><p>Self-reported details (indigo) are visually distinct from device measurements (teal). Self-report is never treated as objective fact, and measurements are never invented.</p></div>
          <div class="callout"><h3>Flags explain WHY — and never diagnose</h3><p>The system surfaces “review recommended” with a plain-language reason list. It never says a diagnosis, never says “you're safe,” and never assigns a triage category.</p></div>
          <div class="callout"><h3>Reduce alert fatigue</h3><p>Flags are rule-based and deduplicated so nurses get meaningful signals, not a flood of unreliable alerts.</p></div>
          <div class="callout"><h3>Condition-change without false priority</h3><p>A persistent “My condition has changed” button routes updates to the dashboard for review — the nurse still decides what to do.</p></div>
          <div class="callout"><h3>Explain non-FCFS waiting</h3><p>The waiting screen uses a time range and explains that care is by medical need, reducing “I arrived first” frustration.</p></div>
        </div>
      </section>

      <section><h2>Accessibility</h2>
        <ul>
          <li>Large touch targets (56px), high-contrast text, plain language, minimal typing</li>
          <li>One question per screen in the adaptive flow, with progress indication</li>
          <li>Keyboard navigable, visible focus, skip link, ARIA live regions, semantic headings for screen readers</li>
          <li>Language selection; color never used as the only signal (icons + text accompany every status)</li>
        </ul>
      </section>

      <section><h2>Outcome</h2>
        <p>The prototype shows how thoughtful UX can cut repetitive intake work, improve communication during the wait, and help clinical staff spot information worth reviewing — without pretending software can replace medical judgment. It does not promise to eliminate wait times; it targets avoidable delay.</p>
      </section>

      <section><h2>Safety principles honored</h2>
        <ul>
          <li>Never diagnoses; never guarantees safety; never tells a patient they can safely wait</li>
          <li>Patients cannot assign their own clinical priority; no AI assigns the final triage category</li>
          <li>No invented measurements; reported vs measured always distinguished; every flag shows its reason</li>
          <li>Condition changes are made visible to staff; final decisions stay with clinicians; all data is fictional</li>
        </ul>
      </section>

      <p><button class="btn btn-primary" style="width:auto" id="try">Try the patient flow →</button>
         <button class="btn btn-secondary" style="width:auto;margin-left:8px" id="try2">Open the nurse dashboard →</button></p>
    </div>`);
    $('#try', wrap).onclick = () => { setMode('patient'); go('welcome'); };
    $('#try2', wrap).onclick = () => setMode('clinician');
    return wrap;
  }

  /* ================================================================
     INIT
     ================================================================ */
  function init() {
    document.querySelectorAll('.mode-switch button').forEach(b => b.onclick = () => setMode(b.dataset.mode));
    render();
  }

  return { init, _state: state };
})();

document.addEventListener('DOMContentLoaded', App.init);
