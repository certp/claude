import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';

import { compileMarkdownFragment } from './markdown-runs.ts';
import { migrateHtml, migrationFeatures, unsupportedFeatures } from './migrate-html.ts';

test('structured Markdown compiles nested lists, headings, tables and fenced code', () => {
  const runs = compileMarkdownFragment(
    [
      '### Example',
      '',
      '3. First **important** step',
      '   - Nested *note*',
      '4. Next',
      '',
      '| Input | Output |',
      '| --- | --- |',
      '| Việt | 日本語 |',
      '',
      '```json',
      '  {"x": 1}',
      '```',
    ].join('\n'),
  );
  assert.ok(runs.some(({ text, bold }) => text === 'Example' && bold));
  assert.ok(runs.some(({ text, bold }) => text === 'important' && bold));
  assert.ok(runs.some(({ text, italic }) => text === 'note' && italic));
  assert.ok(runs.some(({ text, decoration }) => text === '3. ' && decoration));
  assert.ok(runs.some(({ text, decoration }) => text === '  • ' && decoration));
  assert.ok(runs.some(({ text, bold }) => text === 'Input' && bold));
  assert.ok(runs.some(({ text, pre, code }) => text === '  {"x": 1}' && pre && code));
});

test('unsupported Markdown fails closed instead of silently dropping content', () => {
  for (const source of [
    '<script>alert(1)</script>',
    '![diagram](https://example.invalid/image.png)',
    '[label](https://example.invalid/)',
    '~~changed~~',
    '- [x] task',
    '| A | B |\n| :--- | ---: |\n| x | y |',
  ])
    assert.throws(() => compileMarkdownFragment(source));
});

for (const [name, html] of [
  ['plain', 'Plain text'],
  ['inline space', '<strong>First</strong> <em>second</em>'],
  ['emphasis', '<p>Use <strong>bold</strong> and <em>italic</em>.</p>'],
  ['locale/reference', '<p>Read Việt &amp; 日本語.</p><p>Choose [[choice:B]].</p>'],
  ['ordered list start', '<ol start="3"><li>First</li><li>Second</li></ol>'],
  ['hard break', '<p>Line one<br>Line two</p>'],
]) {
  test('HTML migration preserves ' + name, () => {
    const result = migrateHtml(html, ['A', 'B']);
    if (!result.accepted) assert.fail('Synthetic fixture blocked: ' + result.reason);
    assert.equal(result.sourceSha256, createHash('sha256').update(html).digest('hex'));
    assert.deepEqual(result.runs, compileMarkdownFragment(result.markdown));
  });
}

test('migration rejects unknown markup, attributes, references and semantic loss', () => {
  for (const html of [
    '<p class="stem-paragraph">Styled</p>',
    '<p>Content<img src="example.png" alt="diagram"></p>',
    '<p><a href="https://example.invalid">Link</a></p>',
    '<p><u>Underlined</u></p>',
    '<p>Choose [[choice:Z]].</p>',
  ])
    assert.equal(migrateHtml(html, ['A', 'B']).accepted, false);
});

test('blocked markup categories expose no private values', () => {
  assert.deepEqual(
    [...migrationFeatures('<div class="private-value"><a href="/private">text</a></div>')].sort(),
    ['attributes', 'layout', 'link'],
  );
});

test('known stem layout markers preserve paragraphs and hard breaks only in stems', () => {
  const html = '<p class="stem-paragraph">Intro<br class="stem-line">Step A</p>';
  const result = migrateHtml(html, undefined, true);
  if (!result.accepted) assert.fail('Synthetic stem blocked: ' + result.reason);
  assert.equal(result.runs.map(({ text }) => text).join(''), 'Intro\nStep A');
  assert.equal(result.sourceSha256, createHash('sha256').update(html).digest('hex'));
  assert.equal(migrateHtml(html).accepted, false);
  for (const invalid of [
    '<p class="stem-paragraph custom">Text</p>',
    '<p class="stem-paragraph" style="display:none">Text</p>',
    '<p class="stem-line">Text</p>',
    '<br class="other">',
  ])
    assert.equal(migrateHtml(invalid, undefined, true).accepted, false);
});

test('ordinary block-edge whitespace does not change word boundaries', () => {
  const html = '<p class="stem-paragraph">  First sentence. </p>\n<p>Second sentence. </p>';
  const result = migrateHtml(html, undefined, true);
  if (!result.accepted) assert.fail('Synthetic block edge blocked: ' + result.reason);
  assert.equal(result.runs.map(({ text }) => text).join(''), 'First sentence.\n\nSecond sentence.');
  const joined = migrateHtml('<p>not <strong>allowed</strong></p>');
  const distinct = migrateHtml('<p>not<strong>allowed</strong></p>');
  if (!joined.accepted || !distinct.accepted) assert.fail('Synthetic word boundary blocked');
  assert.equal(joined.runs.map(({ text }) => text).join(''), 'not allowed');
  assert.notEqual(joined.semanticSha256, distinct.semanticSha256);
});

test('migration preserves non-breaking spaces and avoids marker collisions', () => {
  for (const text of [
    'Before&nbsp;after',
    'Text&nbsp;',
    '&#160;Text',
    '\ue000 before&nbsp;after',
  ]) {
    const result = migrateHtml('<p>' + text + '</p>');
    if (!result.accepted) assert.fail('Synthetic non-breaking space blocked: ' + result.reason);
    assert.ok(result.runs.some(({ text }) => text.includes('\u00a0')));
    assert.equal(
      result.runs
        .map(({ text }) => text)
        .join('')
        .includes('\ue000'),
      text.includes('\ue000'),
    );
  }
});

test('unsupported markup diagnostics use fixed categories', () => {
  const html = '<p class="unknown" style="color:red">A&nbsp;B</p><!-- marker --><hr>';
  assert.deepEqual([...unsupportedFeatures(html)].sort(), [
    'className',
    'comment',
    'nbsp',
    'otherAttribute',
    'rule',
  ]);
});

test('a space before an authored hard break does not change the rendered text', () => {
  const html = '<p class="stem-paragraph">First line <br class="stem-line">Next line</p>';
  const result = migrateHtml(html, undefined, true);
  if (!result.accepted) assert.fail('Synthetic hard break blocked: ' + result.reason);
  assert.equal(result.runs.map(({ text }) => text).join(''), 'First line\nNext line');
});
