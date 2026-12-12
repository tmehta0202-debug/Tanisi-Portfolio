/* ============================================================
   ER FastTrack — Flagging engine
   ------------------------------------------------------------
   PRINCIPLE: The system NEVER diagnoses and NEVER assigns a final
   triage category. It only surfaces information that MAY deserve
   prompt clinical review, and it ALWAYS states WHY.

   Grounding (public clinical references):
   - ESI v5 (ENA, 2023) uses a "high-risk vital signs" danger zone
     that prompts nurses to consider up-triage. We mirror the idea
     of "a measurement fell outside typical adult range" as a reason
     to route information for review — not as a score or diagnosis.
   - Adult danger thresholds (NCBI/NIH StatPearls): SpO₂ <92%,
     HR >100 bpm, RR >20/min, Temp >100.4°F.
   - Self-reported acuity is unreliable (ED study: 65% overestimate,
     8% underestimate), so reported answers contribute REASONS for
     review, never a computed priority the patient can see.

   Output = { level: 'review' | 'none', reasons: [ ...strings ] }
   ============================================================ */

const ERFlags = (() => {

  function evaluate(patient) {
    const reasons = [];
    const r = patient.reported || {};
    const m = patient.measured || {};
    const concern = patient.concern;

    /* ---- Reason set A: reported patterns (never diagnostic) ---- */
    if (r.sudden === 'yes') reasons.push('Patient reported a sudden onset');
    if (r.worse === 'yes')  reasons.push('Patient reported symptoms are worsening');

    if (concern === 'breathing' || concern === 'chest' || concern === 'allergic') {
      if (r.speak === 'no')  reasons.push('Patient reported difficulty speaking in full sentences');
      if (r.airway === 'yes') reasons.push('Patient reported throat tightness / airway concern');
    }
    if (concern === 'breathing' && r.active === 'yes')
      reasons.push('Patient reported active difficulty breathing');

    if (concern === 'chest' && r.breath_too === 'yes')
      reasons.push('Patient reported chest discomfort with shortness of breath / sweating');
    if (concern === 'chest' && r.spread === 'yes')
      reasons.push('Patient reported discomfort spreading to arm/jaw/back');

    if (concern === 'neuro') {
      const s = r.symptoms || [];
      const notable = ['weakness','speech','face','vision','seizure'].filter(x => s.includes(x));
      if (notable.length) reasons.push('Patient reported neurological symptom(s): ' + notable.join(', '));
    }
    if (concern === 'allergic' && r.swelling === 'yes')
      reasons.push('Patient reported facial / lip / tongue swelling');

    if (concern === 'bleeding' && r.amount === 'heavy')
      reasons.push('Patient reported heavy bleeding');
    if (concern === 'bleeding' && r.controlled === 'no')
      reasons.push('Patient reported bleeding not controlled with pressure');

    if (concern === 'fever') {
      const s = r.symptoms || [];
      const notable = ['stiff_neck','confusion'].filter(x => s.includes(x));
      if (notable.length) reasons.push('Patient reported illness with ' + notable.map(x => x.replace('_',' ')).join(', '));
    }

    if (typeof patient.painReported === 'number' && patient.painReported >= 8)
      reasons.push('Patient reported high discomfort (' + patient.painReported + '/10)');

    /* ---- Reason set B: measurements outside typical adult range ----
       Only counts if a measurement was actually entered. */
    Object.keys(ERData.VITALS).forEach(k => {
      if (m[k] != null && m[k] !== '' && ERData.isAbnormal(k, m[k])) {
        const v = ERData.VITALS[k];
        reasons.push(`Measurement outside typical range — ${v.label}: ${m[k]}${v.unit}`);
      }
    });

    /* De-duplicate while preserving order */
    const seen = new Set();
    const unique = reasons.filter(x => (seen.has(x) ? false : (seen.add(x), true)));

    return { level: unique.length ? 'review' : 'none', reasons: unique };
  }

  return { evaluate };
})();
