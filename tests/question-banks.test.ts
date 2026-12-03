import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { test } from 'vite-plus/test';

import { loadSourceQuestionBank } from '../src/catalog/question-bank.ts';
import { formatQuestionStem } from '../src/ui/question-card.ts';
import { readAuditQuestions, readRecords } from './source-bank.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// Pin original English question/choice text separately from the curated answer keys.
// Answer keys are also fingerprinted, but their baseline may be updated after a reviewed fix.
// Domain metadata is intentionally excluded so relabeling never changes these hashes.
const banks = {
  ccaf: { count: 283, english: 'a78eb9e1', englishText: 'b293cf4f', domains: 5 },
  ccao: { count: 193, english: '86bde794', englishText: '0207dba6', domains: 7 },
  ccdf: { count: 155, english: '629ed52c', englishText: 'a889909d', domains: 8 },
};

function fnv1a(source) {
  let hash = 2166136261;
  for (let i = 0; i < source.length; i++) {
    hash ^= source.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

// Strip only the two approved, inserted presentation markers. All original
// whitespace, characters, HTML, choices and answer keys remain fingerprinted.
const originalStem = (s) =>
  s.replaceAll('</p><p class="stem-paragraph">', '').replaceAll('<br class="stem-line">', '');

// Reverse only the approved v5 stable-choice markup before checking the v4 fingerprint.
const originalExplanation = (s) =>
  s
    .replace(/\[\[choice:([A-F])\]\]/g, '$1')
    .replace(/\[\[choices:([A-F](?:,[A-F])+)\]\]/g, (_, list) => list[0] + '–' + list.at(-1));

const englishFingerprint = (qs) =>
  fnv1a(JSON.stringify(qs.map((q) => [q.id, originalStem(q.q), q.o, q.a, q.m])));

const englishTextFingerprint = (qs) =>
  fnv1a(JSON.stringify(qs.map((q) => [q.id, originalStem(q.q), q.o])));

const architectTopics = {
  149: 'd5',
  150: 'd1',
  157: 'd1',
  185: 'd5',
  186: 'd5',
  189: 'd4',
  194: 'd1',
  203: 'd5',
  209: 'd1',
  210: 'd2',
  213: 'd2',
  214: 'd5',
  215: 'd5',
  219: 'd5',
  224: 'd5',
  235: 'd2',
  236: 'd5',
  244: 'd2',
  245: 'd5',
  250: 'd2',
  259: 'd3',
  260: 'd3',
  261: 'd3',
  266: 'd4',
  270: 'd4',
  274: 'd1',
  278: 'd1',
  281: 'd1',
  287: 'd1',
  288: 'd2',
  290: 'd1',
  292: 'd1',
  297: 'd1',
  307: 'd2',
  1221: 'd1',
  1224: 'd1',
  1231: 'd1',
  1238: 'd5',
  1240: 'd1',
  1242: 'd3',
  1390: 'd2',
  1392: 'd4',
  1400: 'd1',
  1403: 'd5',
  1404: 'd5',
  1417: 'd1',
  1422: 'd5',
  1430: 'd1',
  1431: 'd5',
  1437: 'd5',
  1445: 'd5',
  1447: 'd1',
  1451: 'd5',
  1452: 'd4',
  1454: 'd4',
  1456: 'd3',
  1457: 'd4',
  1458: 'd5',
  1461: 'd5',
  1474: 'd1',
  1478: 'd1',
  1479: 'd1',
  1480: 'd1',
  1481: 'd4',
  1482: 'd1',
  1485: 'd2',
  1486: 'd5',
  1488: 'd2',
  1496: 'd4',
  1502: 'd5',
  1503: 'd5',
  1505: 'd5',
};
const architectSourceWarnings = [
  '196',
  '239',
  '1232',
  '1236',
  '1239',
  '1401',
  '1406',
  '1412',
  '1417',
  '1428',
  '1432',
  '1448',
  '165',
  '271',
  '186',
  '204',
  '1405',
  '1443',
  '164',
];

const architectTipCautions = [
  '164',
  '168',
  '186',
  '196',
  '204',
  '239',
  '1232',
  '1236',
  '1239',
  '1397',
  '1401',
  '1405',
  '1406',
  '1412',
  '1417',
  '1428',
  '1432',
  '1443',
  '1448',
];

const normalizedOption = (s) =>
  s
    .replace(/<[^>]*>/g, ' ')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

// A source phrase is not a universal shortcut: the same words can appear in a
// distractor elsewhere. Require an explicit contextual distinction in such cases.
function tipCollisions(q, cue, questions) {
  const phrase = normalizedOption(cue.phrase);

  return questions
    .filter(
      (other) =>
        other.id !== q.id &&
        other.o.some((o) => !other.a.includes(o.k) && normalizedOption(o.h).includes(phrase)),
    )
    .map((other) => other.id);
}

// Track the one known truncated option until the original source can be recovered.
// Do not silently accept newly introduced unbalanced quotation marks.
function verifyArchitectQuotes(q) {
  const fields = [
    ['q', q.q],
    ['v.q', q.v.q],
    ['e', q.e],
    ['tip', q.tip.text],
  ];
  q.o.forEach((o, i) => fields.push(['o.' + o.k, o.h], ['v.o.' + o.k, q.v.o[i]]));
  for (const [field, value] of fields) {
    const plain = value
      .replace(/<[^>]*>/g, '')
      .replace(/&quot;|&#34;|&#x22;/gi, '"')
      .replace(/&ldquo;/g, '“')
      .replace(/&rdquo;/g, '”');
    if (q.id === '1236' && ['o.B', 'v.o.B'].includes(field)) {
      assert.match(
        plain,
        /config\.json"\)/u,
        'Known truncated source fragment changed; review exception',
      );
      continue;
    }
    assert.equal(
      (plain.match(/"/g) ?? []).length % 2,
      0,
      `ccaf:${q.id} ${field}: unbalanced double quote`,
    );
    assert.equal(
      (plain.match(/“/g) ?? []).length,
      (plain.match(/”/g) ?? []).length,
      `ccaf:${q.id} ${field}: unbalanced curly quotes`,
    );
  }
}

function verifyArchitectTip(q, questions) {
  const label = `ccaf:${q.id} tip`;
  assert.ok(q.tip && ['cue', 'caution'].includes(q.tip.kind), `${label}: missing/invalid kind`);
  assert.equal(typeof q.tip.text, 'string', `${label}: missing text`);
  assert.ok(
    q.tip.text.trim().length >= 25 && !/tác nhân|�/iu.test(q.tip.text),
    `${label}: invalid text`,
  );
  assert.ok(
    q.tip.text.length <= 120 && !/[\r\n]/u.test(q.tip.text),
    `${label}: keep the tip to one short line (max 120 characters)`,
  );
  assert.ok(Array.isArray(q.tip.cues), `${label}: missing cues`);
  if (q.tip.kind === 'caution') {
    assert.equal(q.tip.cues.length, 0, `${label}: uncertain source cannot recommend a keyword`);
    assert.equal(
      q.tip.contrast,
      undefined,
      `${label}: caution must not contain a selection contrast`,
    );
    return;
  }
  assert.equal(q.tip.cues.length, q.a.length, `${label}: must cover every correct choice`);
  assert.deepEqual(
    q.tip.cues.map((c) => c.key).sort(),
    [...q.a].sort(),
    `${label}: incorrect or duplicate choice key`,
  );
  for (const cue of q.tip.cues) {
    assert.equal(typeof cue.phrase, 'string', `${label}: invalid phrase`);
    assert.equal(cue.phrase, cue.phrase.trim(), `${label}: phrase has stray whitespace`);
    assert.equal(cue.label, undefined, `${label}: use the corrected source phrase directly`);
    const phrase = normalizedOption(cue.phrase);
    assert.ok(phrase.length >= 3, `${label}: empty/too-short phrase`);
    assert.ok(
      normalizedOption(q.o.find((o) => o.k === cue.key).h).includes(phrase),
      `${label}: phrase absent from keyed option`,
    );
    assert.ok(
      !q.o.some((o) => !q.a.includes(o.k) && normalizedOption(o.h).includes(phrase)),
      `${label}: keyword also appears in a distractor`,
    );
    const collisions = tipCollisions(q, cue, questions);
    if (collisions.length) {
      assert.ok(
        typeof q.tip.contrast === 'string' && q.tip.contrast.trim().length >= 25,
        `${label}: keyword also occurs in distractors of ${collisions.join(', ')}; explain the distinction`,
      );
    }
  }
}

const associateTopics = {
  972: 'd6',
  975: 'd3',
  976: 'd1',
  977: 'd1',
  1002: 'd7',
  1046: 'd7',
  1047: 'd5',
  1050: 'd4',
  1051: 'd6',
  1052: 'd4',
  1055: 'd2',
  1058: 'd7',
  1059: 'd6',
  1061: 'd7',
  1065: 'd7',
  1068: 'd3',
  1076: 'd4',
  1094: 'd4',
  1096: 'd4',
  1099: 'd3',
  1104: 'd7',
  1105: 'd3',
  1117: 'd3',
  1258: 'd1',
  1259: 'd2',
  1264: 'd7',
  1270: 'd3',
  1271: 'd4',
  1274: 'd4',
  1289: 'd7',
};

test('bundled question banks preserve the full source inventory', async () => {
  for (const cert of Object.keys(banks)) {
    const bank = await loadSourceQuestionBank(cert);
    const source = JSON.parse(readFileSync(join(root, 'data', cert + '.json'), 'utf8'));
    assert.equal(bank.cert, cert);
    assert.deepEqual(bank.qs, source.qs);
    assert.equal(Object.keys(bank.byId).length, banks[cert].count);
  }
  assert.equal(
    Object.values(banks).reduce((total, bank) => total + bank.count, 0),
    631,
  );
});

for (const [cert, expected] of Object.entries(banks)) {
  test(`${cert}: preserves reviewed bank, answer keys, domain assignments and English fingerprints`, () => {
    const bank = { qs: readAuditQuestions(cert) };
    assert.ok(Array.isArray(bank.qs), `${cert}: missing qs array`);
    assert.equal(bank.qs.length, expected.count, `${cert}: unexpected question count`);
    const ids = new Set();
    for (const q of bank.qs) {
      assert.equal(typeof q.id, 'string', `${cert}: invalid question ID`);
      assert.ok(!ids.has(q.id), `${cert}: duplicated ID ${q.id}`);
      ids.add(q.id);
      assert.ok(
        new RegExp('^d[1-' + expected.domains + ']' + String.fromCharCode(36)).test(q.topic),
        `${cert}:${q.id} invalid official exam domain ${q.topic}`,
      );
      assert.equal(typeof q.q, 'string', `${cert}:${q.id} missing English question`);
      assert.ok(Array.isArray(q.o) && q.o.length > 0, `${cert}:${q.id} missing choices`);
      assert.ok(
        q.o.every((o) => typeof o.k === 'string' && typeof o.h === 'string'),
        `${cert}:${q.id} malformed choices`,
      );
      assert.ok(Array.isArray(q.a) && q.a.length === q.m, `${cert}:${q.id} answer count mismatch`);
      assert.ok(
        q.a.every((k) => q.o.some((o) => o.k === k)),
        `${cert}:${q.id} answer key missing from choices`,
      );
      assert.ok(
        q.v && typeof q.v.q === 'string' && Array.isArray(q.v.o) && q.v.o.length === q.o.length,
        `${cert}:${q.id} translated choices mismatch`,
      );
      if (cert === 'ccaf' || cert === 'ccdf' || cert === 'ccao') {
        // Question translations are required; explanations may be intentionally absent.
        const vietnamese = [q.v.q, ...q.v.o, ...(q.e === undefined ? [] : [q.e])];
        for (const translation of vietnamese) {
          assert.ok(
            typeof translation === 'string' && translation.trim().length > 0,
            `${cert}:${q.id} missing Vietnamese text`,
          );
          assert.ok(
            !/(?:^|\s)(?:s\?|b\?|d\?|m\?|r\?|v\?)(?=\s|$)/u.test(translation),
            `${cert}:${q.id} contains corrupted Vietnamese characters`,
          );
          for (const tag of ['p', 'ul', 'ol', 'li']) {
            const openings = (translation.match(new RegExp(`<${tag}(?:\\s[^>]*)?>`, 'g')) || [])
              .length;
            const closings = (translation.match(new RegExp(`</${tag}>`, 'g')) || []).length;
            assert.equal(openings, closings, `${cert}:${q.id} unbalanced <${tag}> tags`);
          }
        }
      }
    }
    const flagged = bank.qs
      .filter((q) => q.topic === 'review')
      .map((q) => q.id)
      .sort();
    assert.deepEqual(
      flagged,
      [],
      `${cert}: each question must belong to a primary official domain`,
    );
    for (let domain = 1; domain <= expected.domains; domain++) {
      assert.ok(
        bank.qs.some((q) => q.topic === `d${domain}`),
        `${cert}: no questions available in domain ${domain}`,
      );
    }
    if (cert === 'ccaf') {
      const byId = new Map(bank.qs.map((q) => [q.id, q]));
      // Explicit reviewed quality flags; never infer UI warnings from translated explanations.
      const expectedContentFlags = ['165', '271', '1236', '1239', '1401'];
      const expectedAnswerFlags = [
        '164',
        '168',
        '186',
        '196',
        '204',
        '239',
        '1232',
        '1236',
        '1239',
        '1397',
        '1401',
        '1405',
        '1406',
        '1412',
        '1417',
        '1428',
        '1432',
        '1443',
        '1448',
      ];
      for (const q of bank.qs) {
        const expectedFlags = [
          ...(expectedContentFlags.includes(q.id) ? ['content'] : []),
          ...(expectedAnswerFlags.includes(q.id) ? ['answer'] : []),
        ];
        if (expectedFlags.length)
          assert.deepEqual(
            q.qualityFlags,
            expectedFlags,
            `ccaf:${q.id} missing or incorrect quality flags`,
          );
        else assert.equal(q.qualityFlags, undefined, `ccaf:${q.id} unexpected quality flags`);
        if (q.tip.kind === 'caution')
          assert.ok(
            expectedFlags.includes('answer'),
            `ccaf:${q.id} uncertain answer must be tagged`,
          );
      }
      assert.deepEqual(
        bank.qs
          .filter((q) => q.qualityFlags?.includes('content'))
          .map((q) => q.id)
          .sort(),
        [...expectedContentFlags].sort(),
      );
      assert.deepEqual(
        bank.qs
          .filter((q) => q.qualityFlags?.includes('answer'))
          .map((q) => q.id)
          .sort(),
        [...expectedAnswerFlags].sort(),
      );
      // Pin the reviewed Vietnamese question, choices and explanations independently.
      const vietnameseFingerprint = fnv1a(
        JSON.stringify(
          bank.qs.map((q) => [q.id, originalStem(q.v.q), q.v.o, originalExplanation(q.e)]),
        ),
      );
      if (vietnameseFingerprint !== '74080020')
        console.log('BANK_FINGERPRINT ccaf vi ' + vietnameseFingerprint);
      assert.equal(vietnameseFingerprint, '74080020', 'ccaf: Vietnamese wording changed');
      for (const q of bank.qs) {
        for (const stem of [q.q, q.v.q]) {
          assert.equal(
            (stem.match(/<p(?: class="stem-paragraph")?>/g) || []).length,
            (stem.match(/<\/p>/g) || []).length,
            `ccaf:${q.id}: unbalanced stem paragraphs`,
          );
        }
      }
      const numbered = byId.get('164');
      for (const stem of [numbered.q, numbered.v.q]) {
        assert.equal(
          (stem.match(/<br class="stem-line">/g) || []).length,
          3,
          'ccaf: numbered conditions must remain separate',
        );
        assert.match(stem, /<p class="stem-paragraph">/);
      }
      const normalizedQuestions = bank.qs.map((q) =>
        q.q
          .replace(/<[^>]*>/g, ' ')
          .toLowerCase()
          .replace(/[^\p{L}\p{N}]+/gu, ' ')
          .trim(),
      );
      assert.equal(
        new Set(normalizedQuestions).size,
        bank.qs.length,
        'ccaf: duplicate normalized question text',
      );
      for (const [id, topic] of Object.entries(architectTopics)) {
        assert.equal(byId.get(id)?.topic, topic, `ccaf:${id} reviewed domain drifted`);
      }
      for (const q of bank.qs) {
        verifyArchitectTip(q, bank.qs);
        verifyArchitectQuotes(q);
        if (q.tip.contrast !== undefined) {
          assert.equal(typeof q.tip.contrast, 'string', `ccaf:${q.id}: invalid contrast`);
          assert.ok(
            q.tip.contrast.length <= 120 && !/[\r\n]/u.test(q.tip.contrast),
            `ccaf:${q.id}: keep the contrast to one short line`,
          );
          const refs = [...q.tip.contrast.matchAll(/#(\d+)/g)].map((m) => m[1]);
          assert.ok(
            refs.length > 0 && refs.every((id) => id !== q.id && byId.has(id)),
            `ccaf:${q.id}: contrast must reference existing other question IDs`,
          );
        }
      }
      // Regression: a phrase can be locally unique but unsafe as a bank-wide shortcut.
      const sample = {
        id: 'sample',
        a: ['A'],
        o: [
          { k: 'A', h: 'system prompt' },
          { k: 'B', h: 'other' },
        ],
        tip: {
          kind: 'cue',
          text: 'Contextual example for a regression test.',
          cues: [{ key: 'A', phrase: 'system prompt' }],
        },
      };
      const distractor = {
        id: 'other',
        a: ['A'],
        o: [
          { k: 'A', h: 'backend enforcement' },
          { k: 'B', h: 'system prompt' },
        ],
      };
      assert.throws(
        () => verifyArchitectTip(sample, [sample, distractor]),
        /explain the distinction/,
      );
      sample.tip.contrast = 'Use system prompt for persona, not backend enforcement.';
      assert.doesNotThrow(() => verifyArchitectTip(sample, [sample, distractor]));
      const verboseSample = { ...sample, tip: { ...sample.tip, text: 'Long tip. '.repeat(20) } };
      assert.throws(
        () => verifyArchitectTip(verboseSample, [verboseSample, distractor]),
        /one short line/,
      );
      for (const id of architectTipCautions) {
        assert.equal(
          byId.get(id)?.tip?.kind,
          'caution',
          `ccaf:${id}: uncertain source must not teach an answer shortcut`,
        );
      }
      console.log('PASS ccaf: tip coverage, local uniqueness and cross-question distinctions');
      // Reviewed answer-key corrections: keep the original English text pinned independently.
      for (const [id, correct] of Object.entries({
        159: ['B'],
        239: ['A'],
        1402: ['C', 'D'],
        1407: ['B'],
        1408: ['B'],
      })) {
        assert.deepEqual(byId.get(id)?.a, correct, `ccaf:${id} corrected answer key drifted`);
      }
      // Current CCAF bank uses four choices, including multi-select questions.
      for (const q of bank.qs) {
        assert.deepEqual(
          q.o.map((o) => o.k).sort(),
          ['A', 'B', 'C', 'D'],
          `ccaf:${q.id}: expected four unique choices`,
        );
        for (const value of [q.q, ...q.o.map((o) => o.h), q.v.q, ...q.v.o]) {
          assert.doesNotMatch(
            value,
            /ToollJse|discretio\s+Despite|\(3% failure rate\)\s+How|ant Irant|\bfleids\b|process _ refund|\/ (?:compact|clear|init)\b|\. claude\/|CLAUDE\s+\.md|CLAUDE\.\s+md/u,
            `ccaf:${q.id}: known OCR artifact`,
          );
        }
      }
      // Regression: preserve literal MCP command separators and avoid stray resume list markup.
      const mcpPrompt = byId.get('307');
      const mcpChoice = mcpPrompt.o.findIndex((o) => o.k === 'D');
      for (const option of [mcpPrompt.o[mcpChoice].h, mcpPrompt.v.o[mcpChoice]]) {
        assert.ok(
          option.includes('<code>/mcp__servername__deploy_checklist</code>'),
          'ccaf: MCP prompt command formatting',
        );
      }
      const sessionFork = byId.get('1240');
      const resumeChoice = sessionFork.o.findIndex((o) => o.k === 'A');
      assert.equal(sessionFork.o[resumeChoice].h, '<p>resume</p>');
      assert.equal(sessionFork.v.o[resumeChoice], '<p>Resume</p>');
      assert.match(sessionFork.e, /fork session/);
      // Guard technical literals and source completeness independently of fingerprints.
      for (const q of bank.qs) {
        for (const value of [q.q, q.v.q, ...q.o.map((o) => o.h), ...q.v.o]) {
          assert.equal(
            value.split(String.fromCharCode(96)).length % 2,
            1,
            'ccaf:' + q.id + ': unmatched backtick',
          );
          assert.doesNotMatch(
            value,
            /PreTool1Jse|Post ToolUse|---resume|- -output-format|\/migrate- component|validation fall(?:ures|is)|shared-standards\.nd|"ty pe"|@ -mentionable|empty array C\]/u,
            'ccaf:' + q.id + ': technical OCR artifact',
          );
          assert.doesNotMatch(
            value,
            /(?:\*<em>\/<\/em>|\/<strong>[^<]*<\/strong>\/)/u,
            'ccaf:' + q.id + ': glob damaged by markdown',
          );
          const stack = [];
          for (const tag of value.matchAll(/<(\/?)(p|ul|ol|li|strong|em|code)(?:\s[^>]*)?>/g)) {
            if (tag[1]) assert.equal(stack.pop(), tag[2], 'ccaf:' + q.id + ': mismatched HTML tag');
            else stack.push(tag[2]);
          }
          assert.equal(stack.length, 0, 'ccaf:' + q.id + ': unclosed HTML tag');
        }
        const placeholders = q.o.filter((o) => /^<p>Option [A-D]<\/p>$/.test(o.h));
        // Question 1412 intentionally uses Option A–D labels to select URI choices shown in the stem.
        // Its complete bilingual URI list is checked explicitly in the regression below.
        if (placeholders.length && !['1412', '1232', '1428'].includes(q.id))
          assert.ok(
            q.qualityFlags?.includes('content') && q.qualityFlags?.includes('answer'),
            'ccaf:' + q.id + ': unflagged placeholder',
          );
        if (
          q.o.some((o) => o.h.includes('[source truncated]')) ||
          q.v.o.some((o) => o.includes('(nguồn bị cắt)'))
        ) {
          assert.ok(
            q.qualityFlags?.includes('content'),
            'ccaf:' + q.id + ': unflagged truncated option',
          );
        }
      }
      // Regression: recover the CLI options from the supplied source screenshot without changing the answer mapping.
      const ciQuestion = byId.get('1232');
      const ciCommands = [
        'claude --batch "Analyze this PR"',
        'claude -p "Analyze this PR" --output-format json --json-schema',
        'CLAUDE_HEADLESS=true claude "Analyze this PR"',
        'claude --ci-mode "Analyze this PR" --format structured',
      ];
      const ciOptionBlock =
        '<p class="stem-paragraph">' +
        ciCommands
          .map((command, i) => 'ABCD'[i] + '. <code>' + command + '</code>')
          .join('<br class="stem-line">') +
        '</p>';
      for (const question of [ciQuestion.q, ciQuestion.v.q]) {
        assert.ok(question.endsWith(ciOptionBlock), 'ccaf:1232 missing or reordered CLI choices');
        assert.ok(!question.includes('<img'), 'ccaf:1232 use selectable text, not an image');
      }
      assert.deepEqual(
        ciQuestion.o,
        [...'ABCD'].map((k) => ({ k, h: '<p>Option ' + k + '</p>' })),
      );
      assert.deepEqual(
        ciQuestion.v.o,
        [...'ABCD'].map((k) => '<p>Tùy chọn ' + k + '</p>'),
      );
      assert.deepEqual(ciQuestion.a, ['B']);
      assert.equal(ciQuestion.m, 1);
      assert.deepEqual(ciQuestion.qualityFlags, ['answer']);
      assert.match(ciQuestion.e, /--json-schema.*cần một giá trị/);
      // Regression: keep the URI choices visible in the bilingual stem, independent of shuffled answer labels.
      const resourceTemplate = bank.qs.find((q) => q.id === '1412');
      assert.deepEqual(resourceTemplate.a, ['A']);
      assert.equal(resourceTemplate.m, 1);
      assert.deepEqual(resourceTemplate.qualityFlags, ['answer']);
      assert.equal(resourceTemplate.tip.kind, 'caution');
      const templateOptions = [
        'docs://documents/{doc_id}',
        'template://documents?id={doc_id}',
        'https://documents/{doc_id}',
        'mcp://resources/documents:doc_id',
      ];
      const resourceOptionBlock =
        '<p class="stem-paragraph">' +
        templateOptions
          .map((uri, i) => 'ABCD'[i] + '. <code>' + uri + '</code>')
          .join('<br class="stem-line">') +
        '</p>';
      for (const question of [resourceTemplate.q, resourceTemplate.v.q]) {
        assert.ok(
          question.endsWith(resourceOptionBlock),
          'ccaf:1412 missing or reordered URI options in stem',
        );
      }
      assert.deepEqual(
        resourceTemplate.o,
        [...'ABCD'].map((k) => ({ k, h: '<p>Option ' + k + '</p>' })),
      );
      assert.deepEqual(
        resourceTemplate.v.o,
        [...'ABCD'].map((k) => '<p>Tùy chọn ' + k + '</p>'),
      );
      // Exercise the actual browser renderer, not just the stored stem markup.
      const renderStem = formatQuestionStem;
      const expectedResourceRows = templateOptions
        .map(
          (uri, i) =>
            '<div class="stem-item"><strong class="stem-item-label">' +
            'ABCD'[i] +
            '.</strong> <code>' +
            uri +
            '</code></div>',
        )
        .join('');
      for (const question of [resourceTemplate.q, resourceTemplate.v.q]) {
        const rendered = renderStem(question);
        assert.ok(
          rendered.endsWith(
            '<div class="stem-group"><div class="stem-items">' +
              expectedResourceRows +
              '</div></div>',
          ),
          'ccaf:1412 all four URI options must share one visual group',
        );
      }
      const ciRows = ciCommands
        .map(
          (command, i) =>
            '<div class="stem-item"><strong class="stem-item-label">' +
            'ABCD'[i] +
            '.</strong> <code>' +
            command +
            '</code></div>',
        )
        .join('');
      for (const question of [ciQuestion.q, ciQuestion.v.q]) {
        assert.ok(
          renderStem(question).endsWith(
            '<div class="stem-group"><div class="stem-items">' + ciRows + '</div></div>',
          ),
          'ccaf:1232 all four CLI choices must render in one visual group',
        );
      }
      // Regression: restore the Vim configuration choices from the screenshot, retaining the source key.
      const vimQuestion = byId.get('1428');
      const vimEnglish = [
        'In <code>.claude/CLAUDE.md</code> at the project root.',
        'In a <code>.mcp.json</code> configuration file within the workspace.',
        "In <code>~/.claude/CLAUDE.md</code> in the user's home directory.",
        'In <code>src/CLAUDE.md</code> within the relevant module directory.',
      ];
      const vimVietnamese = [
        'Trong <code>.claude/CLAUDE.md</code> tại thư mục gốc của project.',
        'Trong file cấu hình <code>.mcp.json</code> thuộc workspace.',
        'Trong <code>~/.claude/CLAUDE.md</code> tại thư mục home của người dùng.',
        'Trong <code>src/CLAUDE.md</code> thuộc thư mục module liên quan.',
      ];
      for (const [question, options] of [
        [vimQuestion.q, vimEnglish],
        [vimQuestion.v.q, vimVietnamese],
      ]) {
        const block =
          '<p class="stem-paragraph">' +
          options.map((option, i) => 'ABCD'[i] + '. ' + option).join('<br class="stem-line">') +
          '</p>';
        assert.ok(question.endsWith(block), 'ccaf:1428 missing or reordered Vim choices');
        assert.ok(!question.includes('<img'), 'ccaf:1428 must use text, not an image');
        const rows = options
          .map(
            (option, i) =>
              '<div class="stem-item"><strong class="stem-item-label">' +
              'ABCD'[i] +
              '.</strong> ' +
              option +
              '</div>',
          )
          .join('');
        assert.ok(
          renderStem(question).endsWith(
            '<div class="stem-group"><div class="stem-items">' + rows + '</div></div>',
          ),
          'ccaf:1428 all choices must share one visual group',
        );
      }
      assert.deepEqual(
        vimQuestion.o,
        [...'ABCD'].map((k) => ({ k, h: '<p>Option ' + k + '</p>' })),
      );
      assert.deepEqual(
        vimQuestion.v.o,
        [...'ABCD'].map((k) => '<p>Tùy chọn ' + k + '</p>'),
      );
      assert.deepEqual(vimQuestion.a, ['C']);
      assert.equal(vimQuestion.m, 1);
      assert.deepEqual(vimQuestion.qualityFlags, ['answer']);
      assert.equal(vimQuestion.tip.kind, 'caution');
      assert.ok(vimQuestion.e.includes('~/.claude/settings.json'));
      // Preserve introductory text for existing multi-line examples.
      const introSample =
        '<p>Conditions:<br class="stem-line">(1) First<br class="stem-line">(2) Second</p>';
      assert.equal(
        renderStem(introSample),
        '<div class="stem-group"><p>Conditions:</p><div class="stem-items"><div class="stem-item"><strong class="stem-item-label">(1)</strong> First</div><div class="stem-item"><strong class="stem-item-label">(2)</strong> Second</div></div></div>',
      );
      // Regression: preserve the restored helper-insertion scenario and answer mapping.
      const helperInsertion = bank.qs.find((q) => q.id === '250');
      assert.deepEqual(helperInsertion.a, ['D']);
      assert.equal(helperInsertion.m, 1);
      assert.equal(helperInsertion.qualityFlags, undefined);
      assert.match(helperInsertion.q, /150-line utility module, between two existing functions/);
      for (const question of [helperInsertion.q, helperInsertion.v.q]) {
        assert.ok(question.includes('<code>old_string</code>'));
      }
      const insertionChoice = helperInsertion.o.findIndex((o) => o.k === 'D');
      assert.match(helperInsertion.o[insertionChoice].h, /Use Read.*then Write/);
      assert.match(helperInsertion.v.o[insertionChoice], /Read.*Write/);
      assert.match(helperInsertion.o.find((o) => o.k === 'B').h, /<code>replace_all<\/code>/);
      // Regression: keep the restored order-operation scenario and answer mapping intact.
      const orderTools = byId.get('170');
      assert.deepEqual(orderTools.a, ['C']);
      assert.equal(orderTools.m, 1);
      assert.equal(orderTools.qualityFlags, undefined);
      assert.match(orderTools.q, /requesting reshipments/);
      assert.match(orderTools.q, /current unified tool design, the agent/);
      for (const question of [orderTools.q, orderTools.v.q]) {
        assert.ok(question.includes('<code>order_id</code>'));
      }
      const separateToolsIndex = orderTools.o.findIndex((o) => o.k === 'C');
      for (const option of [
        orderTools.o[separateToolsIndex].h,
        orderTools.v.o[separateToolsIndex],
      ]) {
        for (const name of ['issue_refund', 'cancel_order', 'request_reshipment']) {
          assert.ok(option.includes('<code>' + name + '</code>'));
        }
      }
      // Regression: the user-supplied complete MCP configuration question must stay intact.
      const githubMcp = byId.get('1484');
      assert.deepEqual(githubMcp.a, ['A']);
      assert.equal(githubMcp.m, 1);
      assert.equal(githubMcp.qualityFlags, undefined);
      assert.equal(githubMcp.tip.kind, 'cue');
      for (const [key, literal] of [
        ['A', 'Authorization: Bearer ${GITHUB_TOKEN}'],
        ['B', 'Authorization: Bearer &lt;token&gt;'],
        ['C', 'Authorization: Bearer &lt;token&gt;'],
      ]) {
        const index = githubMcp.o.findIndex((o) => o.k === key);
        for (const option of [githubMcp.o[index].h, githubMcp.v.o[index]]) {
          assert.ok(
            option.includes('<code>' + literal + '</code>'),
            'ccaf:1484 MCP header must render literally',
          );
          assert.doesNotMatch(option, /source truncated|nguồn bị cắt/u);
        }
      }
      const globQuestion = byId.get('1485');
      const globChoice = globQuestion.o.findIndex((o) => o.k === 'C');
      for (const option of [globQuestion.o[globChoice].h, globQuestion.v.o[globChoice]]) {
        for (const pattern of ['**/*.test.tsx', '**/*.spec.tsx', '**/*Test.tsx']) {
          assert.ok(
            option.includes('<code>' + pattern + '</code>'),
            'ccaf: recursive glob must remain literal',
          );
        }
      }
      const schemaQuestion = byId.get('1490');
      const schemaChoice = schemaQuestion.o.findIndex((o) => o.k === 'A');
      for (const option of [schemaQuestion.o[schemaChoice].h, schemaQuestion.v.o[schemaChoice]]) {
        const schema = JSON.parse(option.match(/--json-schema '([^']+)'/)[1]);
        assert.deepEqual(schema, {
          type: 'object',
          properties: {
            passed: { type: 'boolean' },
            issues: { type: 'array', items: { type: 'string' } },
          },
          required: ['passed', 'issues'],
        });
      }
      const handoff = byId.get('1402');
      assert.match(
        handoff.o.find((o) => o.k === 'A').h,
        /lookup_order tool is always called before process_refund\./u,
      );
      assert.match(
        handoff.v.o[handoff.o.findIndex((o) => o.k === 'A')],
        /lookup_order.*process_refund/u,
      );
      assert.equal(handoff.m, 2);
      assert.equal(handoff.tip.kind, 'cue');
      const toolLoop = byId.get('1430');
      assert.match(toolLoop.o.find((o) => o.k === 'B').h, /tool_use_id that matches/u);
      assert.equal(toolLoop.tip.kind, 'cue');
      for (const id of architectSourceWarnings) {
        assert.match(
          byId.get(id)?.e ?? '',
          /^\[(Cảnh báo|Không thể xác minh)/u,
          `ccaf:${id} source warning missing`,
        );
      }
    }
    if (cert === 'ccao') {
      const records = readRecords(cert);
      // The reviewed omission must remain absent, not an empty shell or unverified tip.
      assert.deepEqual(records.find((record) => record.id === '1002')?.explanations, {});
      for (const record of records) {
        for (const explanation of Object.values(record.explanations)) {
          if (explanation.html !== undefined) assert.ok(explanation.html.trim());
        }
      }
      const byId = new Map(bank.qs.map((q) => [q.id, q]));
      for (const [id, topic] of Object.entries(associateTopics)) {
        assert.equal(byId.get(id)?.topic, topic, `ccao:${id} reviewed domain drifted`);
      }
      for (const [id, correct] of [
        ['1055', 'D'],
        ['1246', 'A'],
      ]) {
        const q = byId.get(id);
        assert.deepEqual(q.a, [correct], `ccao:${id} incorrect answer key`);
        assert.equal(q.m, 1, `ccao:${id} is a single-answer question`);
      }
    }
    assert.equal(
      englishTextFingerprint(bank.qs),
      expected.englishText,
      `${cert}: original English question/choice text changed`,
    );
    assert.equal(
      englishFingerprint(bank.qs),
      expected.english,
      `${cert}: reviewed English/answer baseline changed`,
    );
  });
}
