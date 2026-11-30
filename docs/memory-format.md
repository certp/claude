# Memory tracking wire format V3

The localStorage key remains `ccprac.memory.v1` (key name is not the wire version). JSON export is minified. V1 and V2 are legacy wire formats; all new writes use V3.

```json
{"schema":"claude-cert-practice-memory","version":3,"questions":[[0,"1232"]],"streams":[[null,1700000000000,"AUEBAA=="]]}
```

The example is a legacy event with ID A, CCAF:1232, correct learning result, at the base timestamp.

## Dictionary and streams

- `questions`: pairs [certificate index, stable question ID string]; 0=ccaf, 1=ccao, 2=ccdf, 3=ccap (appended; existing indices unchanged). Removed question IDs are retained.
- `streams`: triples [writer ID encoded as standard padded Base64 (16 bytes), or null for legacy IDs; base epoch milliseconds; packed Base64 bytes]. Each stream is nonempty; an empty ledger has empty arrays.
- New IDs are `w<32 lowercase hex digits>_<10 lowercase base36 digits>`. A fresh random 128-bit writer is created lazily per page runtime; sequence starts at 1 and rotates writer before overflow. Old IDs that match this format retain exact identity.
- Each row begins with a positive sequence delta (initial sequence 0), or a legacy ID for a null writer. Legacy ID is a varint length (0 means 16 raw bytes representing lowercase hex; otherwise 1–128 ASCII bytes).
- Next is an unsigned varint header: question dictionary index × 8 + bit 2 (negative time delta) + bit 1 (exam) + bit 0 (correct).
- Final field is absolute timestamp delta as unsigned varint, relative to preceding row timestamp (initially stream base). Exact milliseconds and clock rollback are preserved.
- Unsigned base-128 varints use little-endian 7-bit groups, continuation bit 7. Values must be safe JS integers; overlong and truncated encodings are rejected.

## Migration and invariants

Decode and validate V1, V2, or V3 into the same logical immutable events before merging. Deduplicate by exact event ID; conflicting payloads reject the import. Statistics continue to use timestamp then ID, independent of stream order. Pending session journals retain IDs and recover without double counting. Migration atomically replaces localStorage only after successful validation; failures leave old data readable. Older app versions cannot read V3; no downgrade writer is provided.

No runtime libraries, native modules, compression streams, BigInt or recent typed-array Base64 methods. CI exercises modern Chromium, Firefox and WebKit, not historical Safari builds. Cross-device merge is lossless for supplied import files; simultaneous independent tabs modifying a single localStorage key are not serialized (existing limitation). History remains O(attempts).

## Exam-readiness review (8–72 hour preparation)

The goal is short-term exam performance, not long-term retention. Scheduling is derived
from the existing event ledger; no wire format or backup changes. Incorrect answers schedule
a review in 5 minutes. First correct answers schedule a review in 10 minutes; spaced correct
answers advance through 10, 30, 90, 180 and 360 minutes (6-hour cap). Correct answers before
a deadline count in historical totals but do not advance the schedule or clear a weak item.
Every mistake resets the schedule to 5 minutes. Three spaced correct answers reach the
90-minute interval; this is an operational readiness signal, not a measured exam pass probability.
A previously mastered item stays forgotten after a mistake until spaced mastery is regained.
A missed review becomes due, never automatically incorrect.

The focus (Ôn cấp tốc) filter selects eligible questions in the current domain in this order:
1. Due weak or forgotten questions.
2. Unseen questions, to maximize coverage before repeating correct questions.
3. Due learning questions.
4. Due previously mastered questions.

Within a priority group, the oldest deadline comes first; unseen items retain bank order.
Recently answered items are excluded until due. The separate due filter retains chronological
ordering. Both filters preserve question priority even when answer options are shuffled.
Saved rounds remain snapshots; start a new round to recalculate. Near the exam, use the
existing all-question filter or mock exam for a final review without waiting for due times.
All intervals are elapsed milliseconds, not calendar days. These are pragmatic defaults for
cramming, not a scientifically calibrated measure of retention or a guarantee of exam readiness.

### Exam deadline

An optional per-certificate exam deadline is persisted as an absolute Unix millisecond timestamp
in the learning session and included in full backups. Expired deadlines disable projections
without erasing history. Current memory status remains independent of the deadline.
Projected readiness requires spaced mastery and a retention estimate of at least 0.8 at the exam instant, independent of the review deadline.
Otherwise a previously answered question needs another review before the exam; unseen questions
remain separate. The exam-risk filter lists those questions, regardless of current due status.
The focus queue normally respects spaced intervals; in the last hour it also admits at-risk
questions at least five minutes after their last attempt. This does not artificially advance
mastery. The deadline never changes historical events or the evidence required for mastery.
The projection is a heuristic, not a measured probability of recall.

The deadline editor uses one native datetime-local input in the device's local timezone.
The IANA timezone and UTC offset are shown for the selected date, including daylight-saving changes.
Past or invalid local date/time combinations are rejected; the persisted timestamp is timezone-independent.
Changing device timezone changes the local representation, not the exam instant.

Without an active deadline, exam projections and the exam-risk filter are unavailable.
Clearing or reaching the deadline switches an exam-risk round to focus without changing its
saved questions, answers, or position. The next round uses the current focus queue. Other
filters remain unchanged. An expired deadline may be edited or removed; no deadline is assumed.

Domain and memory selections support unions within each group and intersection across groups.
Missing or expired deadlines replace only the exam-risk selection with focus, deduplicating
other selected filters. Priority filters preserve their ordering even in randomized mode.
New rounds include the full matching pool; legacy size-limited snapshots still resume unchanged.

The certificate analytics dialog aggregates the full current bank, independently of learning
filters. Its five display levels combine wrong and forgotten into weak. Existing filter IDs remain valid;
legacy specific wrong/forgotten selections remain removable in the dialog. Exam readiness
is a separate partition (unseen, needs review, ready), shown only with an active deadline.

### Retention model

Qualifying spaced correct retrievals initialize a 45-minute half-life and multiply it by 3
on subsequent qualifying successes (capped at 30 days). An incorrect retrieval resets stability;
early correct repeats do not increase stability or refresh its anchor. Retention is the heuristic
score 2^(-elapsed / half-life), not a calibrated probability. Mastered items stay good while the
score is at least 0.8, regardless of whether their next review is due. Review intervals remain
capped at 6 hours, but the retention half-life does not. The forecast averages scores over the
full question bank, assigning zero to unseen and currently failed items, assuming no future
practice. It is a conservative index, not expected exam marks. Workload bins count each scheduled
question once; unseen items are separate. Domain readiness uses the same threshold as question
readiness and is sorted by ascending ready fraction (not official exam weight).

The analytics UI uses shadcn/ui Chart with Recharts 3.11.0 (react-is matches React 19.2.0).
The dialog shell is eager; its chart content is loaded on first open via React.lazy. Forecast,
domain readiness, workload and memory distribution use a shared chart configuration. Chart
tooltips show actual question counts for normalized stacked bars; textual summaries provide
the same values without requiring pointer interaction. The forecasting and review calculations
remain independent of the visualization library.
