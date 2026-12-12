/* ============================================================
   ER FastTrack — Data layer (synthetic, fictional only)
   - Chief-concern options
   - Adaptive symptom question graph (prototype examples, NOT a
     validated clinical triage protocol)
   - Vital-sign reference thresholds (adult) from public sources
   - Seed patients incl. the required demo Patient #247
   ============================================================ */

const ERData = (() => {

  /* ---- Chief concerns (patient describes, never self-ranks) ---- */
  const CONCERNS = [
    { id: 'breathing',   label: 'Trouble breathing',      icon: '🫁' },
    { id: 'chest',       label: 'Chest discomfort',       icon: '❤️' },
    { id: 'pain',        label: 'Severe pain',            icon: '🩹' },
    { id: 'injury',      label: 'Injury',                 icon: '🩼' },
    { id: 'fever',       label: 'Fever or illness',       icon: '🌡️' },
    { id: 'bleeding',    label: 'Bleeding',               icon: '🩸' },
    { id: 'allergic',    label: 'Allergic reaction',      icon: '🐝' },
    { id: 'neuro',       label: 'Neurological symptoms',  icon: '🧠' },
    { id: 'other',       label: 'Something else',         icon: '➕' }
  ];

  /* Shared question fragments reused across flows */
  const Q_ONSET = {
    id: 'onset', text: 'When did this begin?', type: 'single',
    options: [
      { v: 'minutes', label: 'Within the last few minutes' },
      { v: 'hours',   label: 'Within the last few hours' },
      { v: 'today',   label: 'Earlier today' },
      { v: 'days',    label: 'Several days ago' },
      { v: 'longer',  label: 'Longer than that' }
    ]
  };
  const Q_SUDDEN = {
    id: 'sudden', text: 'Did it begin suddenly?', type: 'single',
    options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, { v: 'unsure', label: "I'm not sure" } ]
  };
  const Q_WORSE = {
    id: 'worse', text: 'Has it been getting worse?', type: 'single',
    options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, { v: 'unsure', label: "I'm not sure" } ]
  };
  const Q_PAIN = {
    id: 'pain_level', text: 'How would you rate the discomfort right now?', type: 'scale',
    hint: '0 means none, 10 means the worst you can imagine.'
  };

  /* ---- Adaptive question graph per concern ----
     Each concern maps to an ordered list of questions. Only the
     questions for the selected concern are shown. */
  const FLOWS = {
    breathing: [
      { id: 'active', text: 'Are you having difficulty breathing right now?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' } ] },
      Q_ONSET, Q_SUDDEN, Q_WORSE,
      { id: 'speak', text: 'Can you speak in full sentences right now?', type: 'single',
        options: [ { v: 'yes', label: 'Yes, normally' }, { v: 'no', label: 'No, only a few words' }, { v: 'unsure', label: "I'm not sure" } ] }
    ],
    chest: [
      { id: 'active', text: 'Are you feeling chest discomfort right now?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' } ] },
      Q_ONSET, Q_SUDDEN,
      { id: 'spread', text: 'Does the discomfort spread anywhere (arm, jaw, back)?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, { v: 'unsure', label: "I'm not sure" } ] },
      { id: 'breath_too', text: 'Are you also short of breath or sweating?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' } ] },
      Q_PAIN
    ],
    pain: [
      { id: 'location', text: 'Where is the pain mainly located?', type: 'single',
        options: [
          { v: 'head', label: 'Head' }, { v: 'chest', label: 'Chest' }, { v: 'abdomen', label: 'Abdomen / stomach' },
          { v: 'back', label: 'Back' }, { v: 'limb', label: 'Arm or leg' }, { v: 'other', label: 'Somewhere else' } ] },
      Q_ONSET, Q_SUDDEN, Q_WORSE, Q_PAIN
    ],
    injury: [
      { id: 'how', text: 'What caused the injury?', type: 'single',
        options: [ { v: 'fall', label: 'A fall' }, { v: 'impact', label: 'Hit or impact' }, { v: 'cut', label: 'Cut' }, { v: 'burn', label: 'Burn' }, { v: 'other', label: 'Something else' } ] },
      Q_ONSET,
      { id: 'weightbear', text: 'Can you move or use the injured area?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'limited', label: 'Only a little' }, { v: 'no', label: 'No' } ] },
      { id: 'bleeding_now', text: 'Is it bleeding right now?', type: 'single',
        options: [ { v: 'no', label: 'No' }, { v: 'controlled', label: 'Yes, but slowing' }, { v: 'heavy', label: 'Yes, heavily' } ] },
      Q_PAIN
    ],
    fever: [
      { id: 'temp_known', text: 'Have you measured your temperature?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' } ] },
      Q_ONSET,
      { id: 'symptoms', text: 'Which of these are you also experiencing?', type: 'multi',
        options: [
          { v: 'cough', label: 'Cough' }, { v: 'vomiting', label: 'Vomiting' }, { v: 'rash', label: 'Rash' },
          { v: 'stiff_neck', label: 'Stiff neck' }, { v: 'confusion', label: 'Confusion' }, { v: 'none', label: 'None of these' } ] },
      Q_WORSE
    ],
    bleeding: [
      { id: 'where', text: 'Where is the bleeding?', type: 'single',
        options: [ { v: 'wound', label: 'A wound / cut' }, { v: 'nose', label: 'Nose' }, { v: 'mouth', label: 'Mouth or coughing blood' }, { v: 'other', label: 'Somewhere else' } ] },
      { id: 'amount', text: 'How much bleeding is there?', type: 'single',
        options: [ { v: 'minor', label: 'A small amount' }, { v: 'moderate', label: 'A moderate amount' }, { v: 'heavy', label: 'A lot / it will not stop' } ] },
      Q_ONSET,
      { id: 'controlled', text: 'Have you been able to slow it with pressure?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, { v: 'unsure', label: "I'm not sure" } ] }
    ],
    allergic: [
      { id: 'trigger', text: 'Do you know what may have triggered it?', type: 'single',
        options: [ { v: 'food', label: 'Food' }, { v: 'sting', label: 'Insect sting' }, { v: 'medication', label: 'Medication' }, { v: 'unknown', label: "I don't know" } ] },
      Q_ONSET,
      { id: 'airway', text: 'Any tightness in the throat or trouble breathing?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' }, { v: 'unsure', label: "I'm not sure" } ] },
      { id: 'swelling', text: 'Any swelling of the lips, tongue, or face?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No' } ] }
    ],
    neuro: [
      { id: 'symptoms', text: 'Which are you experiencing? Select all that apply.', type: 'multi',
        options: [
          { v: 'weakness', label: 'Weakness on one side' }, { v: 'speech', label: 'Slurred speech' },
          { v: 'face', label: 'Face drooping' }, { v: 'vision', label: 'Vision changes' },
          { v: 'confusion', label: 'Confusion' }, { v: 'seizure', label: 'A seizure' }, { v: 'none', label: 'None of these' } ] },
      Q_ONSET, Q_SUDDEN,
      { id: 'active', text: 'Are the symptoms still present now?', type: 'single',
        options: [ { v: 'yes', label: 'Yes' }, { v: 'no', label: 'No, they passed' }, { v: 'unsure', label: "I'm not sure" } ] }
    ],
    other: [
      { id: 'describe', text: 'Briefly, what are you experiencing?', type: 'text',
        hint: 'A few words is enough. A staff member will review it.' },
      Q_ONSET, Q_WORSE, Q_PAIN
    ]
  };

  /* Human-readable labels for reported answers (nurse-facing) */
  const LABELS = {
    onset:   { minutes: 'Started within minutes', hours: 'Started within hours', today: 'Started earlier today', days: 'Started several days ago', longer: 'Started long ago' },
    sudden:  { yes: 'Sudden onset', no: 'Gradual onset', unsure: 'Onset unclear' },
    worse:   { yes: 'Worsening', no: 'Not worsening', unsure: 'Change unclear' },
    speak:   { yes: 'Speaks normally', no: 'Difficulty speaking', unsure: 'Speech unclear' },
    active:  { yes: 'Symptom active now', no: 'Not active now', unsure: 'Unclear' },
    airway:  { yes: 'Reports throat tightness', no: 'No airway symptoms', unsure: 'Unclear' },
    swelling:{ yes: 'Reports facial/lip swelling', no: 'No swelling' },
    amount:  { minor: 'Minor bleeding', moderate: 'Moderate bleeding', heavy: 'Heavy bleeding' },
    controlled: { yes: 'Bleeding slowed w/ pressure', no: 'Not controlled', unsure: 'Unclear' }
  };

  /* ---- Vital-sign reference thresholds (adult) ----
     Sourced from public clinical references (NCBI/NIH StatPearls,
     nursing fundamentals). Used ONLY to mark a measurement as
     outside the typical adult range and to explain a flag reason.
     These are prototype thresholds, not a clinical protocol. */
  const VITALS = {
    spo2:  { label: 'SpO₂', unit: '%',   low: 92,  critLow: 88, note: 'Below ~92% may indicate low oxygen' },
    hr:    { label: 'Heart rate', unit: 'bpm', high: 100, low: 50, note: 'Above 100 bpm is elevated for adults' },
    rr:    { label: 'Respiratory rate', unit: '/min', high: 20, low: 8, note: 'Above 20/min can indicate distress' },
    temp:  { label: 'Temperature', unit: '°F', high: 100.4, low: 95.0, note: 'Above 100.4°F is a fever' },
    sbp:   { label: 'Systolic BP', unit: 'mmHg', high: 180, low: 90, note: 'Below 90 mmHg is low' }
  };

  function isAbnormal(key, value) {
    const v = VITALS[key]; if (!v || value == null || value === '') return false;
    const n = Number(value); if (Number.isNaN(n)) return false;
    if (v.low != null && n < v.low) return true;
    if (v.high != null && n > v.high) return true;
    return false;
  }

  /* ---- Seed patients for the nurse dashboard ----
     All fictional. Patient #247 is the required demo case. */
  const seedPatients = () => ([
    {
      id: 247, name: 'Patient #247', dob: '1968-04-22', language: 'English',
      concern: 'breathing', concernLabel: 'Trouble breathing',
      checkin: '4:12 PM', status: 'review',
      reported: { active: 'yes', onset: 'minutes', sudden: 'yes', worse: 'yes', speak: 'no' },
      painReported: 8, painNote: 'Started approximately 30 minutes ago',
      measured: { spo2: 91, hr: 112, temp: 98.9 },
      timeline: [
        { t: '4:12 PM', e: 'Patient checked in' },
        { t: '4:14 PM', e: 'Questionnaire completed' },
        { t: '4:16 PM', e: 'Measurement entered (SpO₂, heart rate) — staff device' },
        { t: '4:17 PM', e: 'Condition-change notification: "More difficulty breathing"' }
      ],
      notes: [], priority: null, conditionChanges: [
        { time: '4:17 PM', label: "I'm having more difficulty breathing" }
      ]
    },
    {
      id: 241, name: 'Patient #241', dob: '1991-11-03', language: 'Spanish',
      concern: 'injury', concernLabel: 'Injury',
      checkin: '3:58 PM', status: 'await',
      reported: { how: 'fall', onset: 'hours', weightbear: 'limited', bleeding_now: 'no' },
      painReported: 6, painNote: 'Ankle from a fall on stairs',
      measured: {},
      timeline: [
        { t: '3:58 PM', e: 'Patient checked in' },
        { t: '4:01 PM', e: 'Questionnaire completed' }
      ],
      notes: [], priority: null, conditionChanges: []
    },
    {
      id: 238, name: 'Patient #238', dob: '1955-07-14', language: 'English',
      concern: 'fever', concernLabel: 'Fever or illness',
      checkin: '3:41 PM', status: 'await',
      reported: { temp_known: 'yes', onset: 'days', symptoms: ['cough'], worse: 'no' },
      painReported: 2, painNote: 'Feeling generally unwell',
      measured: { temp: 100.6, hr: 96 },
      timeline: [
        { t: '3:41 PM', e: 'Patient checked in' },
        { t: '3:45 PM', e: 'Questionnaire completed' },
        { t: '3:48 PM', e: 'Measurement entered (temperature) — staff device' }
      ],
      notes: [], priority: null, conditionChanges: []
    },
    {
      id: 233, name: 'Patient #233', dob: '2001-02-19', language: 'English',
      concern: 'pain', concernLabel: 'Severe pain',
      checkin: '3:20 PM', status: 'progress',
      reported: { location: 'abdomen', onset: 'today', sudden: 'no', worse: 'yes' },
      painReported: 7, painNote: 'Lower right abdomen',
      measured: { hr: 88, temp: 99.4 },
      timeline: [
        { t: '3:20 PM', e: 'Patient checked in' },
        { t: '3:23 PM', e: 'Questionnaire completed' },
        { t: '3:31 PM', e: 'Clinical assessment started' }
      ],
      notes: [{ meta: 'Triage RN · 3:31 PM', text: 'Assessment in progress. Labs requested.' }],
      priority: 'urgent', conditionChanges: []
    }
  ]);

  return { CONCERNS, FLOWS, LABELS, VITALS, isAbnormal, seedPatients,
           painLabel: (n) => (n == null ? '—' : `${n}/10`) };
})();
