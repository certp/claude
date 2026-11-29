# Architect Foundations domain, translation and source-answer audit

Reviewed against the [CCAR-F Exam Guide v1.1, November 2026](https://cc.sj-cdn.net/instructor/6nizmqk8tpzpfjvt6qmmav7rh/public/1794946250/Claude_Certified_Architect_-_Foundations_Exam_Guide.pdf), before the December 7 update. This is an editorial audit of the practice bank, not an official answer key from Anthropic.

## Scope and invariants

- Screened the primary competency and keyed choice of all 309 questions. The domain changes are editorial judgments, not an attempt to match the overall bank to exam percentages.
- 79 primary-domain corrections; 97 questions with localized text/explanation edits, including obvious OCR-like typos and targeted rewrites. This is not a full bilingual line-by-line certification of every distractor.
- English questions, choices, choice order, IDs and answer counts remain unchanged. The initial audit preserved source keys; the follow-up answer correction updates five grading keys as recorded below. Unresolved source defects retain warnings in Vietnamese explanations.
- No question removed or excluded. The existing weighted sampler is not modified.

| Domain | Before | After | Official exam weight |
| --- | ---: | ---: | ---: |
| D1 | 37 | 58 | 27% |
| D2 | 70 | 66 | 18% |
| D3 | 60 | 50 | 20% |
| D4 | 73 | 64 | 20% |
| D5 | 69 | 71 | 15% |

## Domain decisions

The closest primary objective takes precedence over scenario keywords. For example named resume/fork is 1.7 even when Claude Code appears, built-in tool choice is 2.5, review routing by calibrated confidence is 5.5, and source provenance is 5.6. The following table is an exhaustive list of changed IDs, grouped by destination.

| Destination | Changed IDs | Basis |
| --- | --- | --- |
| D1 | 150, 157, 194, 198, 207, 209, 246, 274, 278, 280, 281, 287, 290, 297, 1221, 1224, 292, 1240, 1386, 1231, 1400, 1417, 1430, 1447, 1474, 1478, 1479, 1480, 1482 | Agent loops and explicit tool result flow (1.1), coordinator delegation and refinement (1.2–1.3), deterministic gates and handoffs (1.4–1.5), decomposition and session management (1.6–1.7). |
| D2 | 210, 213, 235, 244, 250, 288, 307, 1390, 1485, 1488 | Tool interfaces, structured errors, MCP integration and built-in tool selection (2.1–2.5), including local tool retry. |
| D3 | 259, 260, 261, 1242, 1456 | Direct execution, targeted context and iterative improvement in Claude Code (3.4–3.5). |
| D4 | 189, 266, 270, 1392, 1227, 1452, 1454, 1457, 1481, 1496 | Extraction schema, evaluation/structured outputs, batch tradeoffs and review precision/multi-pass design (4.1–4.6). |
| D5 | 149, 185, 186, 203, 214, 215, 219, 236, 224, 245, 247, 1238, 1403, 1404, 1422, 1431, 1437, 1445, 1451, 1458, 1461, 1486, 1502, 1503, 1505 | Context limits and preservation, ambiguity/escalation, error propagation, calibrated human review and provenance (5.1–5.6). |

## Answer key findings and source defects

| ID | Source key | Recommendation | Reason |
| --- | --- | --- | --- |
| 159 | C | B | Guide objective 1.3 explicitly describes passing prior findings directly to a subagent in its prompt. Shared memory is an additional design, not the default. |
| 1407 | A | B | Generic failures hide the error type and recovery path; structured actionable errors are the purpose of 2.2. |
| 1408 | A | B | A send timeout leaves delivery status unknown; retrying without verification/idempotency can duplicate messages. |
| 1402 | B, C | C, D provisionally | B is a truncated fragment, A also cut; C and D match objective 1.4. Restore original choices before changing the key. |
| 239 | C | No uniquely supported key | End-of-day waiting can exceed six hours; six-hour batching reaches 30h with no margin, four-hour batching leaves two hours. Batch API has no guaranteed latency SLA; neither choice proves 99.9%. |
| 1406 | B, C | Rewrite | context: fork isolates context; allowed-tools grants permission without prompting, not a read-only restriction. |
| 1417 | C | Retain C as nearest, repair wording | Only PreToolUse can stop a call before execution; PostToolUse is too late to prevent the side effect. |
| 1239 | B | Rewrite | Explicit system caching uses a list of text blocks, not a dictionary; automatic top-level cache_control also exists. |
| 1448 | A, B | Clarify scope | Agent Skills packaging requires name and description; Claude Code can infer them. |
| 1432 | A, B | Retain, clarify | isError is an MCP field; errorCategory is application-defined metadata, not a mandatory MCP protocol field. |
| 196 | C | Ambiguous | Missing system prompt in subsequent stateless requests is another plausible cause. |
| 1232 | B | Unverifiable | All four choices are placeholders. |
| 1412 | A | Unverifiable | All four choices are placeholders. |
| 1428 | C | Unverifiable | All four choices are placeholders. |
| 1430 | A, B | Repair source | Choice B lacks tool_use_id. |
| 246 | B | Repair source | Scenario/session name truncated. Question 150 has fuller context. |
| 1236 | B | Repair source | Choice B is truncated. |
| 1401 | D | Repair source | Choice text contains broken code fragments. |
| 168 | B | Retain, clarify | Preview token must attest explicit user confirmation, not merely a preview call. |

Additional source corruption spotted during screening: 257 (malformed glob in a choice; 285 has the intact example), 273 (stray 97 at end of question). These are preserved under the English-content invariant. There are near-duplicate scenarios; no deduplication was requested.

## Follow-up answer-key correction (2026-11-27)

The app now grades against the following editorially reviewed keys. These are not an official answer key from Anthropic.

| ID | Previous | Graded key | Confidence / rationale |
| --- | --- | --- | --- |
| 159 | C | B | Confirmed against guide 1.3; explicit context passing. |
| 1407 | A | B | Confirmed against guide 2.2; actionable structured errors. |
| 1408 | A | B | Confirmed; ambiguous delivery outcome must not be blindly retried. |
| 239 | C | A | Best available cost-oriented option, 4h collection + 24h processing window; no guarantee of 99.9% SLA. Retain caution. |
| 1402 | B, C | C, D | Best available intact choices per guide 1.4; source is truncated, retain caution. |

All other keys remain unchanged in this targeted follow-up. Placeholder or ambiguous items are not treated as verified; original English text is preserved, and the app still grades them against the retained key. The verifier pins the corrected keys and the English-text fingerprint separately, and validates tip consistency.

## References

- [Claude Code skills: allowed-tools, disallowed-tools and frontmatter](https://code.claude.com/docs/en/skills)
- [Claude Code hooks](https://code.claude.com/docs/en/hooks)
- [Prompt caching](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- [Message Batches API](https://platform.claude.com/docs/en/build-with-claude/batch-processing)

## Validation

Compared all 309 source tuples against main; checked translation presence, choice count, domain IDs, malformed Vietnamese character tokens, and balanced paragraph/list tags. The repository verifier also pins the reviewed mappings and warning presence. Full browser/CI execution is separate from these data-level checks.

## OCR repair rebased onto deduplicated CCAF (2026-11-29)

The current main bank has 283 questions (26 duplicates removed). The previous OCR proposal was reapplied only to surviving IDs: 160, 273, 1232, 1234, 1236, 1237, 1239, 1240, 1385, 1401, 1402, 1406, 1410, 1420, 1430, 1460. Removed IDs 246 and 257 were not restored; newer Vietnamese translations were preserved except for targeted OCR changes and repaired explanations/choices. No IDs, domains, answer keys or question count changed. Historical audit findings above refer to the original 309-question bank.

- 1402: join detached B fragment to A as `process_refund.`; relabel former E as B, normalize choices to A–D, align Vietnamese and retain C/D. Reconstructed from surviving fragments, not independently verified against the original screenshot.
- 1430: restore `tool_use`, `tool_use_id` and `is_error: false`; retain A/B and update the explanation and tip.
- Other repairs: stray quote (160), trailing page number (273), slash commands, filenames and paths, and the recoverable code fragments in 1401. 1236 B, 1239 C, 1401 A/C, and placeholder choices in 1232, 1412, 1428 remain flagged rather than invented.
- Recompute fingerprints for the 283-question bank, keep the deduplication assertion, add quote-balance checks with the existing 1236 B exception and targeted OCR/choice-count regressions.

## Question quality tags (approved 2026-11-29)

Explicit `qualityFlags` metadata for the reviewed CCAF bank: `content` (6 IDs: 1232, 1236, 1239, 1401, 1412, 1428), `answer` (15 IDs: 164, 168, 196, 239, 1232, 1236, 1239, 1397, 1401, 1406, 1412, 1417, 1428, 1432, 1448). A question can have both. The answer flag includes incomplete or unverified choices and conceptual ambiguities recorded in existing cautions; it does not assert that the key is definitively wrong. Resolved OCR questions 1402 and 1430 remain untagged. No answer keys, question text, domains, counts, sampling or scoring are changed by this feature.

The header shows “Nội dung có thể bị lỗi” (amber) and “Đáp án có thể sai” (red) in learning and submitted exam review only, before the question body. Active exams and the question map omit warnings. Existing banks without this metadata remain compatible. Tests pin the reviewed flag assignments and check header placement, independent and combined tags, untagged questions and active-exam hiding.

## Stem readability pass (2026-11-29)

Reviewed all 283 CCAF stems in English and Vietnamese. Inserted presentation-only paragraph boundaries and line breaks in 234 questions (229 English stems, 221 Vietnamese stems; 13 questions with explicit list/step lines). Long scenario text is split at sentence boundaries outside quoted examples or parenthetical content where possible; existing lists, numbered markers and request labels are retained. Existing paragraph markup is preserved. No wording, punctuation, whitespace, choices, answer keys, explanations, tips, domains, flags, order or count changed. Removing only the two inserted markup tokens reconstructs the entire original bank exactly. The English source fingerprints remain unchanged; a separate Vietnamese text fingerprint and rendering checks guard the same invariants. Other banks are untouched.

## Visual hierarchy follow-up (2026-11-29)

The previous paragraph-only layout left scenarios and marked list items at the same visual weight. Question 297 is the reported example. The shared question renderer now displays existing marked lines as separately spaced, neutral bordered rows, makes Request A/B (Yêu cầu A/B) labels visually distinct, and separates a standalone final question from the scenario. Body prose uses normal weight and a readable line length; colors adapt to the existing theme and the layout wraps on narrow screens. Existing numbered paragraph lists are also grouped. No JSON bank is changed. Rendering regression checks compare the original and rendered text for all 283 CCAF questions in both languages and exercise learning, bilingual view, active exam and exam review. No answer hints, wording, punctuation, scoring or sampling changes.
