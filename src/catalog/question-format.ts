import { L } from '#/core/utils.ts';

import type { QuestionMetadata, QuestionText } from './types';

export function legacyHtml(content: QuestionText): string {
  if (typeof content !== 'string')
    throw new Error('Compiled Markdown requires protected rendering');

  return content;
}

// Present only existing stem layout markers; the question bank remains unchanged.
function formatQuestionStem(stem: string) {
  const blocks = [...stem.matchAll(/<p(?: class="stem-paragraph")?>[\s\S]*?<\/p>/g)];
  const last = blocks[blocks.length - 1];
  if (
    blocks.length > 1 &&
    last &&
    !last[0].includes('stem-line') &&
    /\?(?:\s*(?:\(?Choose|Select|Pick|Chọn)[^<]*)?\s*<\/p>$/iu.test(last[0])
  ) {
    stem =
      stem.slice(0, last.index) +
      last[0].replace(/^<p(?: class="stem-paragraph")?>/, '<p class="stem-ask">') +
      stem.slice(last.index + last[0].length);
  }

  const item = (value: string) => {
    const labeled = value.replace(
      /^(\s*)((?:(?:Request|Yêu cầu|Step)\s+[A-Z0-9]+:)|(?:\(\d+\)|\d+[.)]|[A-Z][.)]))(?=\s)/u,
      (_, space, label) =>
        space +
        '<strong class="stem-item-label' +
        (/^(?:Request|Yêu cầu)\b/u.test(label) ? ' stem-request-label' : '') +
        '">' +
        label +
        '</strong>',
    );

    return '<div class="stem-item">' + labeled + '</div>';
  };

  // Group explicitly marked lines into distinct rows, without inserting any visible wording.
  stem = stem.replace(
    /<p(?: class="stem-paragraph")?>([\s\S]*?)<\/p>/g,
    (original, content: string) => {
      if (!content.includes('<br class="stem-line">')) return original;
      const lines = content.split('<br class="stem-line">');
      // A standalone A–D list has no introductory sentence. Keep its first option in the same group.
      if (lines.every((line) => /^\s*[A-Z][.)]\s/u.test(line))) {
        return (
          '<div class="stem-group"><div class="stem-items">' +
          lines.map(item).join('') +
          '</div></div>'
        );
      }
      let [intro, ...items] = lines;
      let lead = '';
      // The visual block already delimits a quoted multi-line example.
      // Remove only its matched outer quotes; leave inline quotes and item quotes intact.
      const opening = intro.match(/(:\s*)(["“])([^"“”]*)$/u);
      const closing = items[items.length - 1].match(/(["”])(\s*)$/u);
      if (opening && closing && (opening[2] === '"' ? closing[1] === '"' : closing[1] === '”')) {
        // Do not mistake a quote belonging to an individual item for a block delimiter.
        const inner =
          opening[3] +
          items.slice(0, -1).join('') +
          items[items.length - 1].slice(0, closing.index);
        if (!/["“”]/u.test(inner)) {
          intro = intro.slice(0, opening.index) + opening[1];
          if (opening[3]) lead = item(opening[3]);
          items[items.length - 1] = items[items.length - 1].slice(0, closing.index) + closing[2];
        }
      }
      return (
        '<div class="stem-group"><p>' +
        intro +
        '</p><div class="stem-items">' +
        lead +
        items.map(item).join('') +
        '</div></div>'
      );
    },
  );
  // Some source translations already have separate numbered paragraphs.
  return stem.replace(
    /(?:<p>[1-9]\. [^<]*<\/p>\s*){2,}/g,
    (run) =>
      '<div class="stem-group"><div class="stem-items">' +
      run.replace(/<p>([1-9]\. [^<]*)<\/p>/g, (_, content) => item(content)) +
      '</div></div>',
  );
}

function toggleSel(q: Pick<QuestionMetadata, 'm'>, sel: string[], k: string) {
  if (q.m === 1) return [k];
  if (sel.includes(k)) return sel.filter((x) => x !== k);
  if (sel.length >= q.m) return sel;
  return sel.concat(k);
}

// Only authored markers are substituted. Literal technical labels and code
// examples remain unchanged, regardless of the displayed option order.
function resolveChoiceReferences(value: string, options: QuestionMetadata['o']): string | null {
  const labels = new Map(options.map(({ k }, i) => [k, L(i)]));
  let valid = true;
  const resolved = value.replace(
    /\[\[(choice|choices):([A-Za-z0-9_-]+(?:,[A-Za-z0-9_-]+)*)\]\]/g,
    (_, kind: string, list: string) => {
      const keys = list.split(',');
      if (
        (kind === 'choice' ? keys.length !== 1 : keys.length < 2) ||
        new Set(keys).size !== keys.length ||
        keys.some((key) => !labels.has(key))
      ) {
        valid = false;
        return '';
      }

      return keys
        .map((key) => labels.get(key)!)
        .sort()
        .join(', ');
    },
  );

  return valid && !/\[\[choices?:/.test(resolved) ? resolved : null;
}

export { formatQuestionStem, resolveChoiceReferences, toggleSel };
