# ER FastTrack

**A patient intake & triage-support prototype for emergency departments.**

> Less repeating. Faster information. Better communication.

ER FastTrack collects structured patient information **before** clinical assessment, reduces repetitive information gathering, and surfaces information that may deserve prompt clinical review — while keeping every final medical decision with qualified clinical staff.

**Core principle:** Patients report → Technology organizes → Clinical staff decide.

This is a **UX/UI product prototype**, not a medical device or a validated clinical decision-support system. All patient data is fictional.

---

## How to run (no dependencies, fully local)

The prototype is plain HTML/CSS/JavaScript. There is **no build step, no install, and no internet connection required.**

**Option A — just open the file**

Double-click `index.html`, or open it in your browser:

```
open index.html          # macOS
```

**Option B — serve it locally** (recommended; avoids any browser file:// quirks)

```
cd EmergncyRoom
python3 -m http.server 8000
# then visit http://localhost:8000
```

That's it. Nothing is sent anywhere; all state lives in memory in the page.

---

## What to click (guided demo)

Use the **Patient / Clinician / Case study** switch in the top-right to move between views.

### 1. Patient flow
`Patient` → **Start check-in** → basics → *What brought you to the ER today?* → adaptive questions (one per screen) → **review** → **measurements** → **confirmation** → **waiting status**.

- Pick **Trouble breathing** and answer *sudden = yes*, *worsening = yes*, *can speak = no*. On the confirmation screen you'll see a **"Potential urgent information"** panel that lists **why** it was flagged — with no diagnosis and no priority assigned.
- On the waiting screen, tap **My condition has changed** to send an update.

### 2. Condition-change → dashboard
From the waiting screen, either send a change or tap **"See the nurse's view of this →"**. The update appears on the nurse dashboard under **New condition-change reports**.

### 3. Nurse flow
`Clinician` → the **Clinical dashboard** shows the patient queue (ordered by check-in time, **not** by any automated priority). Open **Patient #247** → **Review patient** to see:
- **Patient reported** (indigo) vs **Measured** (teal) shown as visually distinct sections
- **System-generated flags** with a plain-language reason list
- **Timeline** of events
- A **Clinical decision** zone (staff-owned): set priority, assess, add note, request assistance

### 4. Case study
`Case study` presents the portfolio write-up: problem, insight, solution, key design decisions, accessibility, outcome, and safety principles.

---

## Preloaded demo patient (#247)

| | |
|---|---|
| Chief concern | Difficulty breathing |
| Reported | Sudden onset · worsening · difficulty speaking · pain 8/10 · started ~30 min ago |
| Measured | SpO₂ 91% · Heart rate 112 bpm · Temp 98.9°F |
| System | **Review recommended** — with reasons, **no diagnosis, no triage category** |

The nurse dashboard also includes three other fictional patients (#241 injury, #238 fever, #233 abdominal pain) to make the queue realistic.

---

## Key design decisions (and the evidence behind them)

- **Patients do not rank their own emergency.** No green/yellow/red self-selection. An emergency-department study found patients are unreliable self-triagers — **~65% overestimated** and **~8% underestimated** their acuity ([PubMed 33884243](https://pubmed.ncbi.nlm.nih.gov/33884243/)). Letting patients self-rank would create a second problem for nurses.
- **Reported vs measured are visually separated.** Self-report (indigo) is never treated as objective fact; device measurements (teal) are shown separately and are **never invented**.
- **Flags are non-diagnostic and always explain why.** The engine (`js/flags.js`) produces `review recommended` with a reason list. It never states a diagnosis, never says "you're safe," never says "you can wait," and never assigns a triage category. Measurement reasons use adult danger thresholds from public clinical references (NCBI/NIH StatPearls; e.g. SpO₂ < 92%, HR > 100 bpm, Temp > 100.4°F), echoing the ESI v5 "high-risk vital signs" idea of routing information for review.
- **Alert fatigue is minimized.** Flag reasons are rule-based and de-duplicated so staff get meaningful signals, not noise.
- **Waiting is explained, not gamified.** The waiting screen shows a **time range** (not an exact promise, not a queue position) and explains care is by medical need.

> Prototype question sets are illustrative examples, **not** a validated clinical triage protocol.

---

## Accessibility

- Large touch targets (56px), high contrast, plain language, minimal typing
- One question per screen in the adaptive flow, with progress indication
- Keyboard navigable, visible focus rings, skip link, ARIA live regions, semantic headings for screen readers, respects `prefers-reduced-motion`
- Language selection; **color is never the only signal** — every status also uses an icon and text

---

## Project structure

```
EmergncyRoom/
├── index.html        # App shell + Patient/Clinician/Case-study switch
├── css/
│   └── styles.css    # Design system (calm healthcare palette, layouts, a11y)
└── js/
    ├── data.js       # Fictional patients, adaptive question graph, vital-sign thresholds
    ├── flags.js      # Non-diagnostic flagging engine (returns level + reasons)
    └── app.js        # SPA router, all screens, state, interactivity
```

---

## Safety principles honored

Never diagnoses · never guarantees safety · never tells a patient they can safely wait · patients cannot assign their own clinical priority · no model assigns the final triage category · no invented measurements · reported vs measured always distinguished · every flag shows its reason · condition changes are made visible to staff · final decisions stay with clinicians · all data is fictional.

---

*Prototype by Tanisi Mehta.*
