/* ============================================================
   ER FastTrack — v2 Application engine
   Simpler navigation + triage-band flows (color + emoji).

   TRIAGE BANDS are nurse-assigned. The system NEVER assigns a band.
   Until a nurse sets one, a patient sits in "⚪ Awaiting review".
   The automated flag only adds "⚠️ Review recommended" context —
   it is not a band and not a diagnosis.
   ============================================================ */

const AppV2 = (() => {
  'use strict';

  /* ---- Triage band definitions (the shared visual language) ---- */
  const BANDS = {
    crit:   { key:'crit',   emoji:'🔴', label:'Critical',      lane:'lane-crit',   tag:'bt-crit',   b:'b-crit',   prio:'p-crit',   hint:'Life-threatening — see immediately' },
    urgent: { key:'urgent', emoji:'🟠', label:'Urgent',        lane:'lane-urgent', tag:'bt-urgent', b:'b-urgent', prio:'p-urgent', hint:'Should be seen soon' },
    less:   { key:'less',   emoji:'🟡', label:'Less urgent',   lane:'lane-less',   tag:'bt-less',   b:'b-less',   prio:'p-less',   hint:'Stable, can wait a while' },
    non:    { key:'non',    emoji:'🟢', label:'Non-urgent',    lane:'lane-non',    tag:'bt-non',    b:'b-non',    prio:'p-non',    hint:'Routine care' },
    await:  { key:'await',  emoji:'⚪', label:'Awaiting review', lane:'lane-await', tag:'bt-await',  b:'b-await',  prio:'',         hint:'Not yet assessed by a nurse' }
  };
  const LANE_ORDER = ['crit','urgent','less','non','await'];
  // Map a stored clinician priority to a band key
  function bandOf(p) {
    if (p.priority === 'immediate') return 'crit';
    if (p.priority === 'urgent') return 'urgent';
    if (p.priority === 'less-urgent') return 'less';
    if (p.priority === 'nonurgent') return 'non';
    return 'await';
  }

  /* ---------------- State ---------------- */
  const state = {
    mode: 'patient', route: 'welcome',
    patients: ERData.seedPatients(),
    draft: null, flow: [], qIndex: 0,
    activePatientId: null, nextId: 248
  };
  // Give the demo seed patients sensible nurse-assigned bands so the
  // lanes are populated on first load (still "nurse-assigned", not AI).
  (function seedBands(){
    const set = (id,pri)=>{ const p=state.patients.find(x=>x.id===id); if(p) p.priority=pri; };
    set(233,'urgent');   // abdominal pain, assessment started
    // #247, #241, #238 stay "Awaiting review" so the nurse triages them live
  })();

  const $ = (s,r=document)=>r.querySelector(s);
  const el = (h)=>{ const t=document.createElement('template'); t.innerHTML=h.trim(); return t.content.firstChild; };
  const esc = (s)=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const nowTime = ()=> new Date().toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'});

  function toast(msg,kind=''){ let w=$('.toast-wrap'); if(!w){w=el('<div class="toast-wrap" aria-live="polite"></div>');document.body.appendChild(w);} const t=el(`<div class="toast ${kind}"><span class="ico" aria-hidden="true">${kind==='ok'?'✅':'ℹ️'}</span><span>${esc(msg)}</span></div>`); w.appendChild(t); setTimeout(()=>t.remove(),3200); }
  function openModal(node){ const bd=el('<div class="modal-backdrop" role="dialog" aria-modal="true"></div>'); bd.appendChild(node); bd.addEventListener('click',e=>{if(e.target===bd)bd.remove();}); document.addEventListener('keydown',function k(e){if(e.key==='Escape'){bd.remove();document.removeEventListener('keydown',k);}}); document.body.appendChild(bd); const f=bd.querySelector('button,input,select,[tabindex]'); if(f)f.focus(); return bd; }

  /* ---------------- Root ---------------- */
  function render(){
    const root=$('#view'); root.innerHTML='';
    document.querySelectorAll('.mode-switch button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===state.mode)));
    if(state.mode==='patient') root.appendChild(renderPatient());
    else if(state.mode==='clinician') root.appendChild(renderClinician());
    else root.appendChild(renderCase());
    const h=root.querySelector('h1,h2'); if(h){h.setAttribute('tabindex','-1');h.focus({preventScroll:true});}
    window.scrollTo({top:0});
  }
  function go(r){ state.route=r; render(); }
  function setMode(m){ state.mode=m; if(m==='clinician') state.route=state.activePatientId?'detail':'dashboard'; if(m==='case') state.route='case'; render(); }

  /* ================================================================
     PATIENT MODE  (kept simple; one clear action per screen)
     ================================================================ */
  function deviceWrap(inner,progress){
    const prog=progress?`<div class="progress"><span class="count">Step ${progress.i}/${progress.n}</span><div class="bar"><i style="width:${Math.round(progress.i/progress.n*100)}%"></i></div></div>`:'';
    const d=el(`<div class="device"><div class="device-top">${prog}</div><div class="screen"></div></div>`);
    d.querySelector('.screen').appendChild(inner); return d;
  }
  function renderPatient(){
    switch(state.route){
      case 'welcome': return scrWelcome();
      case 'basics': return deviceWrap(scrBasics(),{i:1,n:6});
      case 'reason': return deviceWrap(scrReason(),{i:2,n:6});
      case 'symptoms': return deviceWrap(scrSymptom(),{i:3,n:6});
      case 'review': return deviceWrap(scrReview(),{i:4,n:6});
      case 'measurements': return deviceWrap(scrMeasurements(),{i:5,n:6});
      case 'confirm': return deviceWrap(scrConfirm(),{i:6,n:6});
      case 'waiting': return deviceWrap(scrWaiting());
      case 'changed-confirm': return deviceWrap(scrChangedConfirm());
      default: return scrWelcome();
    }
  }

  function scrWelcome(){
    const w=el(`<div class="device"><div class="screen">
      <p class="eyebrow">🏥 ER FastTrack</p>
      <h1 class="screen-title">Get checked in faster.</h1>
      <p class="lede">Answer a few quick questions about what you're experiencing. Your answers go to our clinical team for review.</p>
      <div class="choice-list">
        <button class="btn btn-primary" id="start">▶️ Start check-in</button>
        <button class="btn btn-emergency" id="help">🆘 I need immediate help</button>
      </div>
      <div class="note note-brand" style="margin-top:14px"><span class="ico" aria-hidden="true">ℹ️</span><div><strong>This tool does not replace emergency care.</strong> If you feel you are in danger, tell a staff member now.</div></div>
      <p style="text-align:center;margin-top:16px"><button class="btn btn-quiet" id="case">📄 View the design case study →</button></p>
    </div></div>`);
    $('#start',w).onclick=()=>{startDraft();go('basics');};
    $('#help',w).onclick=()=>{const m=el(`<div class="modal"><h2>🆘 Getting you help</h2><div class="note note-urgent" style="margin:10px 0"><span class="ico" aria-hidden="true">🚨</span><div>If this is life-threatening, tell a staff member at the front desk now, or call your local emergency number. Do not wait to finish check-in.</div></div><p style="color:var(--ink-2);font-size:var(--fs-sm)">A team member has been notified that someone requested help at the kiosk. (Prototype — no real alert is sent.)</p><button class="btn btn-secondary" id="c">Back</button></div>`);const bd=openModal(m);$('#c',m).onclick=()=>bd.remove();};
    $('#case',w).onclick=()=>setMode('case');
    return w;
  }
  function startDraft(){ state.draft={ id:state.nextId, name:'', dob:'', language:'English', concern:null, concernLabel:'', reason:'', reported:{}, painReported:null, painNote:'', measured:{}, status:'await', checkin:nowTime(), timeline:[], notes:[], priority:null, conditionChanges:[] }; }

  function scrBasics(){
    const d=state.draft;
    const w=el(`<div>
      <h1 class="screen-title">👤 A few basics</h1>
      <p class="lede">We only ask what we need.</p>
      <div class="field"><label for="f-name">Name or patient ID</label><input id="f-name" value="${esc(d.name)}" placeholder="e.g. J. Rivera or wristband #"></div>
      <div class="field"><label for="f-dob">Date of birth <span class="hint">(helps find your records)</span></label><input id="f-dob" type="date" value="${esc(d.dob)}"></div>
      <div class="field"><label for="f-lang">Preferred language</label><select id="f-lang">${['English','Spanish','Mandarin','Vietnamese','Arabic','Tagalog','French','Other'].map(l=>`<option ${l===d.language?'selected':''}>${l}</option>`).join('')}</select></div>
      <div class="field"><label for="f-reason">In a few words, why are you here?</label><input id="f-reason" value="${esc(d.reason)}" placeholder="e.g. trouble breathing"></div>
      <div class="btn-row"><button class="btn btn-secondary" id="back">← Back</button><button class="btn btn-primary" id="next">Continue →</button></div>
    </div>`);
    $('#back',w).onclick=()=>go('welcome');
    $('#next',w).onclick=()=>{ d.name=$('#f-name',w).value.trim()||`Patient #${d.id}`; d.dob=$('#f-dob',w).value; d.language=$('#f-lang',w).value; d.reason=$('#f-reason',w).value.trim(); go('reason'); };
    return w;
  }

  function scrReason(){
    const d=state.draft;
    const w=el(`<div><h1 class="screen-title">What brought you in today?</h1><p class="lede">Pick the closest match. We'll only ask about what you choose.</p><div class="choice-list" role="group" aria-label="Main reason"></div><div class="btn-row"><button class="btn btn-secondary" id="back">← Back</button></div></div>`);
    const list=$('.choice-list',w);
    ERData.CONCERNS.forEach(c=>{ const b=el(`<button class="choice ${d.concern===c.id?'selected':''}" aria-pressed="${d.concern===c.id}"><span class="ico" aria-hidden="true">${c.icon}</span><span>${esc(c.label)}</span><span class="tick" aria-hidden="true">✓</span></button>`); b.onclick=()=>{ d.concern=c.id; d.concernLabel=c.label; d.reported={}; d.painReported=null; state.flow=ERData.FLOWS[c.id]||[]; state.qIndex=0; go('symptoms'); }; list.appendChild(b); });
    $('#back',w).onclick=()=>go('basics');
    return w;
  }

  function scrSymptom(){
    const d=state.draft, flow=state.flow, q=flow[state.qIndex];
    if(!q){go('review');return el('<div></div>');}
    const w=el(`<div><p class="eyebrow">${esc(d.concernLabel)}</p><h2 class="screen-title">${esc(q.text)}</h2>${q.hint?`<p class="lede">${esc(q.hint)}</p>`:''}<div id="qbody"></div><div class="btn-row"><button class="btn btn-secondary" id="back">← Back</button><button class="btn btn-primary" id="next" ${q.type==='single'?'style="display:none"':''}>Continue →</button></div><p style="text-align:center;color:var(--ink-3);font-size:var(--fs-xs);margin-top:10px">Question ${state.qIndex+1} of ${flow.length}</p></div>`);
    const body=$('#qbody',w);
    const advance=()=>{ if(state.qIndex<flow.length-1){state.qIndex++;go('symptoms');} else go('review'); };
    if(q.type==='single'){ const g=el('<div class="choice-list" role="group"></div>'); q.options.forEach(o=>{ const sel=d.reported[q.id]===o.v; const b=el(`<button class="choice ${sel?'selected':''}" aria-pressed="${sel}"><span>${esc(o.label)}</span><span class="tick" aria-hidden="true">✓</span></button>`); b.onclick=()=>{d.reported[q.id]=o.v;advance();}; g.appendChild(b); }); body.appendChild(g); }
    else if(q.type==='multi'){ const cur=new Set(d.reported[q.id]||[]); const g=el('<div class="choice-list" role="group"></div>'); q.options.forEach(o=>{ const b=el(`<button class="choice ${cur.has(o.v)?'selected':''}" aria-pressed="${cur.has(o.v)}"><span>${esc(o.label)}</span><span class="tick" aria-hidden="true">✓</span></button>`); b.onclick=()=>{ if(o.v==='none'){cur.clear();cur.add('none');} else {cur.delete('none');cur.has(o.v)?cur.delete(o.v):cur.add(o.v);} d.reported[q.id]=[...cur]; g.querySelectorAll('.choice').forEach((btn,i)=>{const on=cur.has(q.options[i].v);btn.classList.toggle('selected',on);btn.setAttribute('aria-pressed',String(on));}); }; g.appendChild(b); }); body.appendChild(g); $('#next',w).onclick=advance; }
    else if(q.type==='scale'){ const val=(d.painReported==null?0:d.painReported); const s=el(`<div><div style="display:flex;justify-content:space-between;font-size:var(--fs-2xl);font-weight:900;color:var(--brand-ink)"><span id="pv">${val}</span><span style="color:var(--ink-3);font-size:var(--fs-md);align-self:flex-end">/ 10</span></div><input id="pr" type="range" min="0" max="10" step="1" value="${val}" style="width:100%;height:44px" aria-label="Discomfort 0 to 10"><div style="display:flex;justify-content:space-between;color:var(--ink-3);font-size:var(--fs-xs)"><span>😌 None</span><span>😖 Worst</span></div></div>`); body.appendChild(s); const r=$('#pr',s),pv=$('#pv',s); r.oninput=()=>{pv.textContent=r.value;d.painReported=Number(r.value);}; d.painReported=d.painReported==null?0:d.painReported; $('#next',w).onclick=advance; }
    else if(q.type==='text'){ const ta=el(`<div class="field"><input id="qt" value="${esc(d.reported[q.id]||'')}" placeholder="Type a few words"></div>`); body.appendChild(ta); $('#next',w).onclick=()=>{d.reported[q.id]=$('#qt',ta).value.trim(); if(d.reason==='')d.reason=d.reported[q.id]; advance();}; }
    $('#back',w).onclick=()=>{ if(state.qIndex>0){state.qIndex--;go('symptoms');} else go('reason'); };
    return w;
  }

  function reportedItems(p){
    const items=[],r=p.reported||{},push=t=>t&&items.push(t);
    if(r.onset)push(ERData.LABELS.onset[r.onset]); if(r.sudden)push(ERData.LABELS.sudden[r.sudden]); if(r.worse)push(ERData.LABELS.worse[r.worse]);
    if(r.speak)push(ERData.LABELS.speak[r.speak]); if(r.active&&p.concern==='breathing')push(ERData.LABELS.active[r.active]);
    if(r.airway)push(ERData.LABELS.airway[r.airway]); if(r.swelling)push(ERData.LABELS.swelling[r.swelling]);
    if(r.amount)push(ERData.LABELS.amount[r.amount]); if(r.controlled)push(ERData.LABELS.controlled[r.controlled]);
    if(r.spread==='yes')push('Discomfort radiates'); if(r.breath_too==='yes')push('With shortness of breath/sweating');
    if(Array.isArray(r.symptoms)&&r.symptoms.length&&!(r.symptoms.length===1&&r.symptoms[0]==='none'))push('Also: '+r.symptoms.filter(x=>x!=='none').map(x=>x.replace('_',' ')).join(', '));
    if(r.describe)push('“'+r.describe+'”');
    if(typeof p.painReported==='number')push('Pain reported: '+p.painReported+'/10');
    if(p.painNote)push(p.painNote);
    return items;
  }

  function scrReview(){
    const d=state.draft, items=reportedItems(d);
    const w=el(`<div><h2 class="screen-title">✅ Please review what you told us</h2><p class="lede">Make sure this looks right. You can go back and change anything.</p>
      <div class="data-card card-reported"><h3><span aria-hidden="true">🗣️</span> Reported by you <span class="badge">You said</span></h3><ul style="margin:0;padding-left:18px"><li>Reason: <strong>${esc(d.concernLabel||d.reason||'—')}</strong></li>${items.map(i=>`<li>${esc(i)}</li>`).join('')||'<li>No extra details</li>'}</ul></div>
      <div class="note"><span class="ico" aria-hidden="true">🔒</span><div>Your self-report helps staff prepare. It's never treated as a measurement or a final decision.</div></div>
      <div class="btn-row"><button class="btn btn-secondary" id="back">← Go back</button><button class="btn btn-primary" id="next">Looks right →</button></div></div>`);
    $('#back',w).onclick=()=>{state.flow=ERData.FLOWS[d.concern]||[];state.qIndex=Math.max(0,state.flow.length-1);go('symptoms');};
    $('#next',w).onclick=()=>go('measurements');
    return w;
  }

  function scrMeasurements(){
    const d=state.draft;
    const w=el(`<div><h2 class="screen-title">📟 Measurements</h2><p class="lede">If a staff member or device has taken readings, enter them. Otherwise skip — nothing is invented.</p>
      <div class="data-card card-measured"><h3><span aria-hidden="true">📟</span> Measured <span class="badge">Measured</span></h3>
        <div class="field"><label for="m-spo2">SpO₂ (%)</label><input id="m-spo2" inputmode="numeric" placeholder="e.g. 97" value="${d.measured.spo2??''}"></div>
        <div class="field"><label for="m-hr">Heart rate (bpm)</label><input id="m-hr" inputmode="numeric" placeholder="e.g. 78" value="${d.measured.hr??''}"></div>
        <div class="field"><label for="m-temp">Temperature (°F)</label><input id="m-temp" inputmode="decimal" placeholder="e.g. 98.6" value="${d.measured.temp??''}"></div></div>
      <div class="btn-row"><button class="btn btn-secondary" id="skip">Skip — none taken</button><button class="btn btn-primary" id="next">Continue →</button></div></div>`);
    const collect=()=>{ const v=id=>{const x=$(id,w).value.trim();return x===''?undefined:Number(x);}; d.measured={}; const s=v('#m-spo2'),h=v('#m-hr'),t=v('#m-temp'); if(s!==undefined&&!Number.isNaN(s))d.measured.spo2=s; if(h!==undefined&&!Number.isNaN(h))d.measured.hr=h; if(t!==undefined&&!Number.isNaN(t))d.measured.temp=t; };
    $('#skip',w).onclick=()=>{d.measured={};go('confirm');};
    $('#next',w).onclick=()=>{collect();go('confirm');};
    return w;
  }

  function scrConfirm(){
    const d=state.draft, flag=ERFlags.evaluate(d), measured=Object.keys(d.measured);
    const w=el(`<div><h2 class="screen-title">📤 Ready to send to the clinical team</h2><p class="lede">Here's your summary. Nothing here sets your priority — a nurse reviews everything.</p>
      <div class="data-card card-reported"><h3><span aria-hidden="true">🗣️</span> Patient reported <span class="badge">You said</span></h3><ul style="margin:0;padding-left:18px">${reportedItems(d).map(i=>`<li>${esc(i)}</li>`).join('')||'<li>—</li>'}</ul></div>
      <div class="data-card card-measured"><h3><span aria-hidden="true">📟</span> Measured <span class="badge">Measured</span></h3>${measured.length?`<dl class="kv">${measured.map(k=>{const v=ERData.VITALS[k];const ab=ERData.isAbnormal(k,d.measured[k]);return `<dt>${v.label}</dt><dd class="${ab?'abn':''}">${d.measured[k]}${v.unit}</dd>`;}).join('')}</dl>`:'<p class="sub" style="margin:0">No measurements entered. None will be invented.</p>'}</div>
      ${flag.level==='review'?`<div class="flag"><div class="flag-head"><span aria-hidden="true">⚠️</span> Potential urgent information</div><p class="flag-sub">Some of your answers may need prompt clinical review. This is <strong>not a diagnosis</strong> and does <strong>not</strong> set your priority. Why it was flagged for staff:</p><ul>${flag.reasons.map(r=>`<li>${esc(r)}</li>`).join('')}</ul></div>`:`<div class="flag flag-none"><div class="flag-head"><span aria-hidden="true">✅</span> No automated flags</div><p class="flag-sub">A nurse will still review everything you shared.</p></div>`}
      <button class="btn btn-primary" id="send">📤 Send to clinical team</button><div class="btn-row"><button class="btn btn-secondary" id="back">← Back</button></div></div>`);
    $('#back',w).onclick=()=>go('measurements');
    $('#send',w).onclick=()=>finalizeDraft();
    return w;
  }
  function finalizeDraft(){
    const d=state.draft;
    d.status='await';
    d.timeline=[{t:d.checkin,e:'Patient checked in'},{t:nowTime(),e:'Questionnaire completed'}];
    if(Object.keys(d.measured).length)d.timeline.push({t:nowTime(),e:'Measurement entered — staff device'});
    state.patients.unshift(d); state.activePatientId=d.id; go('waiting');
    toast('Your information was sent to the clinical team.','ok');
  }

  function currentPatient(){ return state.patients.find(p=>p.id===state.activePatientId)||state.draft||state.patients[0]; }
  function displayName(p){ return p.name&&!/^Patient #/.test(p.name)?p.name:(p.name||`Patient #${p.id}`); }

  function scrWaiting(){
    const d=currentPatient(), changed=d.conditionChanges.length;
    const w=el(`<div><h2 class="screen-title">🕒 Your ER visit</h2><p class="lede">Thanks, ${esc(displayName(d))}. Here's where things stand.</p>
      <ol class="stepper">
        <li class="done"><span class="dot" aria-hidden="true">✓</span><div><div class="s-label">Check-in complete</div></div></li>
        <li class="done"><span class="dot" aria-hidden="true">✓</span><div><div class="s-label">Information sent to clinical staff</div></div></li>
        <li class="current"><span class="dot" aria-hidden="true">●</span><div><div class="s-label">Awaiting clinical assessment</div><div class="s-desc">A nurse is reviewing patients now.</div></div></li>
        <li class="todo"><span class="dot" aria-hidden="true">○</span><div><div class="s-label">Treatment</div></div></li>
      </ol>
      <div class="wait-est"><div class="num">45–75</div><div class="cap">Estimated minutes</div></div>
      <div class="note"><span class="ico" aria-hidden="true">ℹ️</span><div>Emergency departments prioritize by medical need. Your wait may change if another patient needs more urgent care.</div></div>
      <div class="status-msg"><span class="ico" aria-hidden="true">📨</span><div>Your information was received. No need to check in at the desk — we'll come to you.</div></div>
      ${changed?`<div class="status-msg" style="background:var(--urgent-tint)"><span class="ico" aria-hidden="true">🔔</span><div>Your update (“${esc(d.conditionChanges[d.conditionChanges.length-1].label)}”) was sent to the team.</div></div>`:''}
      <div class="sticky-cta"><button class="btn btn-change" id="changed">🔄 My condition has changed</button></div>
      <p style="text-align:center;margin-top:14px"><button class="btn btn-quiet" id="peek">👩‍⚕️ See the nurse's view →</button></p></div>`);
    $('#changed',w).onclick=()=>openConditionChange();
    $('#peek',w).onclick=()=>{state.activePatientId=d.id;setMode('clinician');};
    return w;
  }
  function openConditionChange(){
    const opts=[['pain','😖 My pain became much worse'],['breathing','😮‍💨 I\'m having more difficulty breathing'],['faint','😵 I feel faint or very different'],['newsym','🆕 I developed a new symptom'],['other','💬 My symptoms changed another way']];
    const m=el(`<div class="modal"><h2>🔄 What changed?</h2><p class="lede">Tell us what's different. The team will see this — it does not change your priority automatically.</p><div class="choice-list" id="cc"></div><div class="btn-row"><button class="btn btn-secondary" id="x">Cancel</button></div></div>`);
    const bd=openModal(m); const list=$('#cc',m);
    opts.forEach(([v,label])=>{ const b=el(`<button class="choice"><span>${esc(label)}</span></button>`); b.onclick=()=>{bd.remove();sendConditionChange(label);}; list.appendChild(b); });
    $('#x',m).onclick=()=>bd.remove();
    return bd;
  }
  function sendConditionChange(label){ const d=currentPatient(),t=nowTime(); d.conditionChanges.push({time:t,label}); d.timeline.push({t,e:'Condition-change: “'+label+'”'}); go('changed-confirm'); }
  function scrChangedConfirm(){
    const d=currentPatient(), last=d.conditionChanges[d.conditionChanges.length-1];
    const w=el(`<div><h2 class="screen-title">✅ Thanks — we've told the team</h2>
      <div class="data-card card-reported"><h3><span aria-hidden="true">🔔</span> Update sent <span class="badge">You said</span></h3><p class="sub">${esc(last.time)}</p><p style="margin:0;font-weight:700">“${esc(last.label)}”</p></div>
      <div class="note"><span class="ico" aria-hidden="true">ℹ️</span><div>A nurse will review your update. If you feel much worse or unsafe, tell a staff member right away.</div></div>
      <button class="btn btn-primary" id="back">← Back to my status</button>
      <p style="text-align:center;margin-top:12px"><button class="btn btn-quiet" id="peek">👩‍⚕️ See the nurse's view →</button></p></div>`);
    $('#back',w).onclick=()=>go('waiting');
    $('#peek',w).onclick=()=>{state.activePatientId=d.id;setMode('clinician');};
    return w;
  }

  /* ================================================================
     CLINICIAN MODE — band-driven lanes
     ================================================================ */
  function renderClinician(){ return (state.route==='detail'&&state.activePatientId!=null)?scrDetail():scrDashboard(); }

  function scrDashboard(){
    const patients=state.patients;
    const counts={crit:0,urgent:0,less:0,non:0,await:0};
    patients.forEach(p=>counts[bandOf(p)]++);
    const flaggedAwaiting=patients.filter(p=>bandOf(p)==='await'&&ERFlags.evaluate(p).level==='review').length;

    const w=el(`<div class="clin">
      <div class="clin-head"><div><h1>👩‍⚕️ Clinical dashboard <span class="proto-tag">Prototype</span></h1><p>Patients report · Technology organizes · <strong>You decide the priority</strong></p></div></div>
      <div class="legend" aria-label="Triage band key">
        <span class="chip lg-crit">🔴 Critical <span class="n">${counts.crit}</span></span>
        <span class="chip lg-urgent">🟠 Urgent <span class="n">${counts.urgent}</span></span>
        <span class="chip lg-less">🟡 Less urgent <span class="n">${counts.less}</span></span>
        <span class="chip lg-non">🟢 Non-urgent <span class="n">${counts.non}</span></span>
        <span class="chip lg-await">⚪ Awaiting review <span class="n">${counts.await}</span></span>
      </div>
      <div class="alerts" id="alerts"></div>
      <div id="lanes"></div>
      <div class="foot-disclaimer">Prototype only — not a validated medical device. All patient data is fictional. Triage bands are assigned by clinical staff; the system never assigns a band or a diagnosis. Automated flags only surface information for review.</div>
    </div>`);

    // Alerts (condition changes)
    const alerts=$('#alerts',w); const changes=[];
    patients.forEach(p=>p.conditionChanges.forEach(c=>changes.push({p,c})));
    if(changes.length){
      alerts.appendChild(el(`<div class="section-lite" style="font-weight:900;color:var(--ink-2);display:flex;align-items:center;gap:8px">🔔 New condition-change reports (${changes.length})</div>`));
      changes.slice(-4).reverse().forEach(({p,c})=>{ const n=el(`<div class="alert-banner"><span class="ico" aria-hidden="true">🔔</span><div class="body"><b>${esc(p.name)}</b> reported: “${esc(c.label)}”<div class="time">${esc(c.time)} · ${esc(p.concernLabel)} · ${BANDS[bandOf(p)].emoji} ${BANDS[bandOf(p)].label}</div></div><button class="btn btn-secondary" style="width:auto">Open →</button></div>`); n.querySelector('button').onclick=()=>{state.activePatientId=p.id;go('detail');}; alerts.appendChild(n); });
    }

    // Lanes by band
    const lanes=$('#lanes',w);
    LANE_ORDER.forEach(key=>{
      const band=BANDS[key];
      const group=patients.filter(p=>bandOf(p)===key);
      if(key!=='await'&&group.length===0) return; // hide empty acuity lanes; always show Awaiting
      const lane=el(`<section class="lane ${band.lane}"><div class="lane-head"><span aria-hidden="true">${band.emoji}</span> ${band.label} <span class="hint">· ${band.hint}</span><span class="count-badge">${group.length}</span></div><div class="lane-body"></div></section>`);
      const body=lane.querySelector('.lane-body');
      if(group.length===0){ body.replaceWith(el('<div class="lane-empty">No patients awaiting review right now.</div>')); }
      else group.forEach(p=>body.appendChild(patientCard(p,key)));
      lanes.appendChild(lane);
    });
    return w;
  }

  function patientCard(p,bandKey){
    const band=BANDS[bandKey]; const flag=ERFlags.evaluate(p);
    const measured=Object.keys(p.measured);
    const quick=[];
    reportedItems(p).slice(0,2).forEach(x=>quick.push(`<span class="chip-sm rep">🗣️ ${esc(x)}</span>`));
    measured.slice(0,3).forEach(k=>{const v=ERData.VITALS[k];const ab=ERData.isAbnormal(k,p.measured[k]);quick.push(`<span class="chip-sm mea ${ab?'abn':''}">📟 ${v.label} ${p.measured[k]}${v.unit}</span>`);});
    const card=el(`<article class="pcard ${band.b}">
      <div class="pcard-top"><div class="row1"><span class="pid">${esc(p.name)}</span><span class="band-tag ${band.tag}">${band.emoji} ${band.label}</span></div>
        <div class="concern">${esc(p.concernLabel)}</div>
        <div class="meta-line">Checked in ${esc(p.checkin)} · ${esc(p.language)}</div></div>
      <div class="pcard-body">
        <div class="quick">${quick.join('')||'<span class="chip-sm">No details yet</span>'}</div>
        <div class="flag-line ${flag.level==='review'?'rev':'none'}"><span aria-hidden="true">${flag.level==='review'?'⚠️':'✅'}</span> ${flag.level==='review'?'Review recommended':'No automated flags'}${p.conditionChanges.length?' · 🔔 update':''}</div>
      </div>
      <div class="pcard-foot"><button class="btn btn-primary" style="width:100%">Open patient →</button></div></article>`);
    card.querySelector('button').onclick=()=>{state.activePatientId=p.id;go('detail');};
    return card;
  }

  function scrDetail(){
    const p=state.patients.find(x=>x.id===state.activePatientId);
    if(!p){go('dashboard');return el('<div></div>');}
    const bandKey=bandOf(p), band=BANDS[bandKey], flag=ERFlags.evaluate(p), measured=Object.keys(p.measured);
    const bandStyle={crit:'color:var(--crit);border-color:var(--crit-line);background:var(--crit-tint)',urgent:'color:#b45c07;border-color:var(--urgent-line);background:var(--urgent-tint)',less:'color:#8a6a0f;border-color:var(--less-line);background:var(--less-tint)',non:'color:#1f7a49;border-color:var(--non-line);background:var(--non-tint)',await:'color:#475569;border-color:var(--await-line);background:var(--await-tint)'}[bandKey];

    const w=el(`<div class="clin">
      <p><button class="btn btn-quiet" id="back">← Back to dashboard</button></p>
      <div class="clin-head" style="margin-bottom:10px"><div><h1>${esc(p.name)} <span class="proto-tag">Prototype</span></h1><p>${esc(p.concernLabel)} · Checked in ${esc(p.checkin)} · ${esc(p.language)}</p></div></div>
      <div class="detail-band" style="${bandStyle}"><span aria-hidden="true" style="font-size:20px">${band.emoji}</span> Current triage band: ${band.label} <span style="font-weight:600;opacity:.8">· ${band.hint}</span></div>
      <div class="detail">
        <div>
          <div class="panel"><h2><span class="tag tag-rep">Reported</span> 🗣️ Patient reported</h2><dl class="kv">${detailReportedRows(p)}</dl>${p.painNote?`<p style="color:var(--ink-3);margin:10px 0 0;font-size:var(--fs-sm)">Note: ${esc(p.painNote)}</p>`:''}</div>
          <div class="panel"><h2><span class="tag tag-mea">Measured</span> 📟 Measurements</h2>${measured.length?`<dl class="kv">${measured.map(k=>{const v=ERData.VITALS[k];const ab=ERData.isAbnormal(k,p.measured[k]);return `<dt>${v.label}${ab?` <span style="color:var(--ink-3);font-weight:500">(${v.note})</span>`:''}</dt><dd class="${ab?'abn':''}">${p.measured[k]}${v.unit}</dd>`;}).join('')}</dl>`:'<p style="margin:0;color:var(--ink-3)">No measurements entered. The system does not invent readings.</p>'}</div>
          <div class="panel"><h2>🕒 Timeline</h2><ul class="timeline">${p.timeline.map(t=>`<li><span class="t">${esc(t.t)}</span><span class="e">${esc(t.e)}</span></li>`).join('')}</ul></div>
        </div>
        <div>
          <div class="panel" style="${flag.level==='review'?'border-color:var(--urgent-line)':''}"><h2>${flag.level==='review'?'⚠️':'✅'} System flags</h2>${flag.level==='review'?`<p style="margin:0 0 8px;color:var(--ink-2)">Potential urgent information. <strong>Not a diagnosis; not a priority.</strong> Reasons:</p><ul style="margin:0;padding-left:18px">${flag.reasons.map(r=>`<li style="margin:4px 0">${esc(r)}</li>`).join('')}</ul>`:'<p style="margin:0;color:var(--ink-2)">No automated flags. Clinical review still required.</p>'}</div>
          ${p.conditionChanges.length?`<div class="panel" style="border-color:var(--urgent-line)"><h2>🔔 Condition-change reports</h2><ul class="note-log">${p.conditionChanges.slice().reverse().map(c=>`<li><div class="meta">${esc(c.time)} · patient-reported</div>“${esc(c.label)}”</li>`).join('')}</ul></div>`:''}
          <div class="panel clin-decision">
            <div class="owner">👩‍⚕️ Clinical decision — staff only</div>
            <h2 style="margin-top:2px">Set triage band</h2>
            <p style="color:var(--ink-3);margin:0 0 8px;font-size:var(--fs-sm)">You assign the band from your assessment. The system never does.</p>
            <div class="priority-set" id="prio"></div>
            <div class="action-grid">
              <button class="btn btn-primary" id="assess">▶️ Start assessment</button>
              <button class="btn btn-secondary" id="note">📝 Add note</button>
              <button class="btn btn-secondary" id="assist">🆘 Request assistance</button>
              <button class="btn btn-secondary" id="done">✅ Mark seen</button>
            </div>
            <ul class="note-log" id="notelog">${(p.notes||[]).map(n=>`<li><div class="meta">${esc(n.meta)}</div>${esc(n.text)}</li>`).join('')}</ul>
          </div>
        </div>
      </div>
      <div class="foot-disclaimer">Prototype only — final medical decisions rest with qualified clinical staff.</div></div>`);

    $('#back',w).onclick=()=>go('dashboard');
    const prio=$('#prio',w);
    [['immediate','crit','🔴','Critical'],['urgent','urgent','🟠','Urgent'],['less-urgent','less','🟡','Less urgent'],['nonurgent','non','🟢','Non-urgent']].forEach(([val,bk,em,l])=>{
      const b=el(`<button class="prio p-${bk}" aria-pressed="${p.priority===val}"><span class="em" aria-hidden="true">${em}</span> ${l}</button>`);
      b.onclick=()=>{ p.priority=val; pushNote(p,'Triage band set: '+l); toast(em+' Band set by clinician: '+l,'ok'); go('detail'); };
      prio.appendChild(b);
    });
    $('#assess',w).onclick=()=>{ p.timeline.push({t:nowTime(),e:'Clinical assessment started'}); pushNote(p,'Assessment started'); toast('Assessment started.','ok'); go('detail'); };
    $('#note',w).onclick=()=>openNoteModal(p,w);
    $('#assist',w).onclick=()=>{ pushNote(p,'Immediate assistance requested'); toast('🆘 Assistance requested (prototype — no real alert sent).'); refreshLog(w,p); };
    $('#done',w).onclick=()=>{ pushNote(p,'Marked as seen'); toast('Marked as seen.','ok'); };
    return w;
  }

  function detailReportedRows(p){
    const rows=[],r=p.reported||{},cap=s=>s?s.charAt(0).toUpperCase()+s.slice(1):s;
    if(r.onset)rows.push(['Started',{minutes:'Within minutes',hours:'Within hours',today:'Earlier today',days:'Several days ago',longer:'Long ago'}[r.onset]]);
    if(r.sudden)rows.push(['Sudden onset',cap(r.sudden)]); if(r.worse)rows.push(['Worsening',cap(r.worse)]);
    if(p.concern==='breathing'&&r.speak)rows.push(['Difficulty speaking',r.speak==='no'?'Yes':(r.speak==='yes'?'No':'Unsure')]);
    if(r.airway)rows.push(['Airway tightness',cap(r.airway)]); if(r.swelling)rows.push(['Swelling',cap(r.swelling)]);
    if(r.location)rows.push(['Location',cap(r.location)]); if(r.amount)rows.push(['Bleeding amount',cap(r.amount)]);
    if(Array.isArray(r.symptoms)&&r.symptoms.filter(x=>x!=='none').length)rows.push(['Also reported',r.symptoms.filter(x=>x!=='none').map(x=>x.replace('_',' ')).join(', ')]);
    if(r.describe)rows.push(['In their words','“'+r.describe+'”']);
    if(typeof p.painReported==='number')rows.push(['Pain (self-report)',p.painReported+'/10']);
    return rows.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')||'<dt>—</dt><dd>—</dd>';
  }
  function pushNote(p,text){ (p.notes=p.notes||[]).push({meta:'Clinician · '+nowTime(),text}); }
  function refreshLog(w,p){ const l=$('#notelog',w); if(l)l.innerHTML=(p.notes||[]).map(n=>`<li><div class="meta">${esc(n.meta)}</div>${esc(n.text)}</li>`).join(''); }
  function openNoteModal(p,w){ const m=el(`<div class="modal"><h2>📝 Add clinical note</h2><div class="field"><label for="nt">Note</label><input id="nt" placeholder="e.g. Reassessed, breathing stable"></div><div class="btn-row"><button class="btn btn-secondary" id="c">Cancel</button><button class="btn btn-primary" id="s">Save</button></div></div>`); const bd=openModal(m); $('#c',m).onclick=()=>bd.remove(); $('#s',m).onclick=()=>{const v=$('#nt',m).value.trim();if(v){pushNote(p,v);refreshLog(w,p);toast('Note added.','ok');}bd.remove();}; }

  /* ================================================================
     CASE STUDY
     ================================================================ */
  function renderCase(){
    const w=el(`<div class="case">
      <p class="eyebrow">📄 UX / UI Case study</p><h1>ER FastTrack</h1><p class="tagline">Less repeating. Faster information. Better communication.</p>
      <section><h2>🎯 Problem</h2><p>Emergency departments get crowded. Patients wait and feel forgotten, while nurses repeatedly collect the same information and watch for changes. Repetitive intake and poor communication add avoidable delay.</p></section>
      <section><h2>💡 Insight</h2><p>The solution should <strong>not</strong> replace triage professionals — it should make the information they need faster to access. Patients are unreliable at judging their own acuity: one ED study found <strong>~65% overestimated</strong> and <strong>~8% underestimated</strong>. Letting patients self-rank would create a second problem for nurses.</p><p class="cite">Grounding: ESI v5 Handbook (ENA, 2023) "high-risk vital signs"; adult vital-sign thresholds (NCBI/NIH StatPearls); self-triage accuracy (<a href="https://pubmed.ncbi.nlm.nih.gov/33884243/">PubMed 33884243</a>). Prototype question sets are illustrative, not a validated protocol.</p></section>
      <section><h2>🛠️ Solution</h2><p>A simple patient intake experience paired with a band-driven nurse dashboard. The pipeline keeps everyone in the right role:</p>
        <div class="pipeline"><span class="step">🗣️ Patient reports</span><span class="arrow">→</span><span class="step">⚙️ System organizes</span><span class="arrow">→</span><span class="step">👩‍⚕️ Nurse reviews</span><span class="arrow">→</span><span class="step">🩺 Clinician decides</span></div></section>
      <section><h2>🎨 What changed in v2 (simpler UI)</h2><div class="grid-2">
        <div class="callout"><h3>🚦 One clear triage language</h3><p>Every patient shows a color + emoji band: 🔴 Critical, 🟠 Urgent, 🟡 Less urgent, 🟢 Non-urgent, ⚪ Awaiting review. A legend at the top teaches the code at a glance.</p></div>
        <div class="callout"><h3>🛤️ Read-by-flow lanes</h3><p>The dashboard groups patients into colored lanes by band, top (most acute) to bottom, so it reads in seconds. Empty acuity lanes hide themselves to reduce clutter.</p></div>
        <div class="callout"><h3>🔔 Clearer alerts</h3><p>Condition-change reports appear as bold color-coded banners with emoji, separated from the queue.</p></div>
        <div class="callout"><h3>👆 One action per card</h3><p>Each card shows just band, concern, a couple of key facts, the flag, and a single "Open patient" button.</p></div>
      </div></section>
      <section><h2>🔒 Safety principles honored</h2><ul>
        <li>Never diagnoses; never guarantees safety; never tells a patient they can safely wait</li>
        <li>Patients cannot self-rank; the system never assigns a band — only nurses do</li>
        <li>No invented measurements; reported (🗣️) vs measured (📟) always separated; every flag shows its reason</li>
        <li>Condition changes are visible to staff; final decisions stay with clinicians; all data is fictional</li>
      </ul></section>
      <p><button class="btn btn-primary" style="width:auto" id="try">▶️ Try the patient flow →</button> <button class="btn btn-secondary" style="width:auto;margin-left:8px" id="try2">👩‍⚕️ Open the nurse dashboard →</button></p>
    </div>`);
    $('#try',w).onclick=()=>{setMode('patient');go('welcome');};
    $('#try2',w).onclick=()=>setMode('clinician');
    return w;
  }

  function init(){ document.querySelectorAll('.mode-switch button').forEach(b=>b.onclick=()=>setMode(b.dataset.mode)); render(); }
  return { init, _state: state };
})();

document.addEventListener('DOMContentLoaded', AppV2.init);
