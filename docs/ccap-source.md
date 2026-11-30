# CCAR-P practice source

Source: user-supplied `CCAR-P_trainer.html`, embedded DATA object, 116 multiple-choice records in six sets. The file is not an independently verified official exam guide.

- Retained 113 unique questions (68 single-answer, 45 multiple-answer). Stable source IDs are preserved.
- Removed q105 (duplicate q098), q108 (duplicate q092), q109 (duplicate q058). Correct option text matches after accounting for option reorder.
- One retained stem also occurs in the Associate bank (q092); keep it in this separate certificate without altering either bank.
- English and Vietnamese stems and choices are imported in source order; Japanese is not currently supported by the app. Explanations are English, with 112 truncated source explanations explicitly labelled. No missing explanation text or answer verification is invented.
- Original set counts: 20, 20, 20, 20, 20, 13. Reclassified all 113 by primary tested competency, using the [November 2026 exam guide](https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946331/Claude_Certified_Architect_-_Professional_Exam_Guide.pdf), sections 5–6, valid through December 6. No December 7 weights. The source's 70% value is not an official score; the app retains its 80% practice target.
- Nine source stems omit the referenced list of claims, scenarios, tools, components or tactics: q017, q020, q022, q023, q032, q036, q037, q049, q112. Marked with the existing content warning, retained for practice pending source repair; no missing text invented.

## Domain audit

| Domain | Official weight | Bank count | 63-item ideal quota | Actual quota |
| --- | ---: | ---: | ---: | ---: |
| D1 Solution Design & Architecture | 17% | 9 | 11 | 9 |
| D2 Claude Models, Prompting & Context Engineering | 13% | 9 | 8 | 9 |
| D3 Integration | 19% | 15 | 12 | 12 |
| D4 Evaluation, Testing & Optimization | 16% | 16 | 10 | 10 |
| D5 Governance, Safety & Risk Management | 14% | 25 | 9 | 9 |
| D6 Stakeholder Communication & Lifecycle Management | 14% | 21 | 9 | 9 |
| D7 Developer Productivity & Operational Enablement | 7% | 18 | 4 | 5 |

D1 is under capacity by two items; the existing sampler caps D1 and redistributes to D2 and D7. This is not an exact mock distribution. Primary-domain mapping (source question numbers):

- D1: 015, 019, 020, 032, 049, 051, 066, 090, 107
- D2: 023, 035, 037, 039, 045, 053, 065, 112, 115
- D3: 001, 005, 006, 011, 017, 022, 029, 036, 052, 067, 070, 071, 084, 092, 095
- D4: 002, 018, 026, 033, 034, 040, 041, 043, 062, 072, 074, 075, 077, 087, 099, 104
- D5: 008, 009, 010, 024, 025, 030, 042, 044, 054, 056, 057, 058, 059, 061, 073, 078, 079, 081, 082, 086, 093, 094, 101, 103, 113
- D6: 004, 016, 021, 028, 031, 046, 047, 050, 055, 060, 063, 064, 076, 080, 085, 088, 096, 098, 102, 111, 116
- D7: 003, 007, 012, 013, 014, 027, 038, 048, 068, 069, 083, 089, 091, 097, 100, 106, 110, 114

Boundary decisions: tool allowlists and integration authorization map to D3 (as in official sample 1); prompt caching as a prompt technique maps to D2, system cost/latency optimization to D4; safety risk, HITL and compliance map to D5; discovery, communication and handoff to D6; team Claude Code configuration and workflow/debugging to D7. These are editorial assignments, not official item labels.
- Existing Foundations bank data and memory certificate indices remain unchanged.
