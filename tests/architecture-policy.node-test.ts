import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, posix, relative, sep } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import ts from '@typescript/typescript6';

const root = fileURLToPath(new URL('../', import.meta.url));
const packageImports: Record<string, string> = JSON.parse(
  readFileSync(join(root, 'package.json'), 'utf8'),
).imports;
const featureDependencies: Record<string, string[]> = {
  backup: ['memory'],
  exam: ['memory', 'practice'],
  home: ['backup', 'memory', 'practice'],
  learn: ['memory', 'practice'],
  memory: [],
  practice: ['memory'],
};
const composition = new Set([
  'src/features/practice/PracticePage.tsx',
  'src/features/practice/practice-session.ts',
]);
const generated = 'src/catalog/private/codec.ts';
const assets = new Set([
  'styles/app.css',
  'tools/ci/target/wasm32-unknown-unknown/release/surface_parser.wasm?url&no-inline',
]);

type Sources = Map<string, string>;
type Edge = { from: string; to: string; typeOnly: boolean; special: boolean };

function owner(path: string) {
  const [, group, domain] = path.split('/');

  return group === 'features' || group === 'shared' ? group + '/' + domain : group;
}

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);

    return entry.isDirectory() ? walk(path) : [path];
  });
}

function inspect(sources: Sources) {
  const errors: string[] = [];
  const edges: Edge[] = [];

  function add(from: string, specifier: string, typeOnly: boolean, special = false) {
    let target: string;
    if (specifier.startsWith('#')) {
      const pattern = Object.keys(packageImports).find(
        (key) => key.endsWith('*') && specifier.startsWith(key.slice(0, -1)),
      );
      if (!pattern || !/\.(?:tsx?|json)$/.test(specifier)) {
        errors.push('native import: ' + from + ' -> ' + specifier);
        return;
      }
      target = posix.normalize(
        packageImports[pattern].replace('*', specifier.slice(pattern.length - 1)),
      );
    } else if (specifier.startsWith('.')) {
      target = posix.join(posix.dirname(from), specifier);
    } else {
      if (specifier.startsWith('@/') || specifier.startsWith('/')) {
        errors.push('native import: ' + from + ' -> ' + specifier);
      }
      return;
    }

    if (assets.has(target)) return;
    const candidates = [
      target,
      target + '.ts',
      target + '.tsx',
      target + '.d.ts',
      target + '/index.ts',
      target + '/index.tsx',
    ];
    const to = candidates.find((path) => sources.has(path) || path === generated);
    if (!to) {
      errors.push('unresolved: ' + from + ' -> ' + specifier);
      return;
    }
    const label = from + ' -> ' + to;
    const a = owner(from);
    const b = owner(to);
    if (a !== b && !specifier.startsWith('#/')) errors.push('native import: ' + label);
    if (a !== 'app' && b === 'app') errors.push('application boundary: ' + label);
    if (a.startsWith('shared/') && b.startsWith('features/')) {
      errors.push('shared boundary: ' + label);
    }
    if (a === 'shared/core' && b === 'shared/ui') errors.push('core boundary: ' + label);
    if (a === 'catalog' && b.startsWith('features/')) {
      if (!(typeOnly && from === 'src/catalog/types.ts' && to === 'src/features/memory/types.ts')) {
        errors.push('catalog boundary: ' + label);
      }
    }
    if (a === 'catalog' && b === 'shared/ui') errors.push('catalog boundary: ' + label);
    if (from.startsWith('src/shared/ui/components/')) {
      if (b !== 'shared/ui' && to !== 'src/shared/core/i18n.ts') {
        errors.push('design system boundary: ' + label);
      }
    }
    if (a.startsWith('features/') && b.startsWith('features/') && a !== b) {
      const allowed = featureDependencies[a.slice(9)]?.includes(b.slice(9));
      const composes = composition.has(from) && ['features/exam', 'features/learn'].includes(b);
      if (!allowed && !composes) errors.push('feature boundary: ' + label);
    }
    if (composition.has(to) && a !== 'app' && !composition.has(from)) {
      errors.push('composition boundary: ' + label);
    }
    if (to === generated && from !== 'src/catalog/protected-question-bank.ts') {
      errors.push('private engine boundary: ' + label);
    }
    edges.push({ from, to, typeOnly, special });
  }

  for (const [from, source] of sources) {
    if (!/\.tsx?$/.test(from)) continue;
    const ast = ts.createSourceFile(from, source, ts.ScriptTarget.Latest, true);

    function visit(node: ts.Node) {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        const clause = node.importClause;
        const named = clause?.namedBindings;
        const onlyTypes =
          !!clause?.isTypeOnly ||
          (!!clause &&
            !clause.name &&
            !!named &&
            ts.isNamedImports(named) &&
            named.elements.length > 0 &&
            named.elements.every((element) => element.isTypeOnly));
        add(from, node.moduleSpecifier.text, onlyTypes);
      } else if (
        ts.isExportDeclaration(node) &&
        node.moduleSpecifier &&
        ts.isStringLiteral(node.moduleSpecifier)
      ) {
        const named = node.exportClause;
        const onlyTypes =
          node.isTypeOnly ||
          (!!named &&
            ts.isNamedExports(named) &&
            named.elements.length > 0 &&
            named.elements.every((element) => element.isTypeOnly));
        add(from, node.moduleSpecifier.text, onlyTypes);
      } else if (
        ts.isImportTypeNode(node) &&
        ts.isLiteralTypeNode(node.argument) &&
        ts.isStringLiteral(node.argument.literal)
      ) {
        add(from, node.argument.literal.text, true);
      } else if (
        ts.isCallExpression(node) &&
        node.expression.kind === ts.SyntaxKind.ImportKeyword
      ) {
        const specifier = node.arguments[0];
        if (specifier && ts.isStringLiteralLike(specifier)) {
          add(from, specifier.text, false, true);
        }
      } else if (
        ts.isNewExpression(node) &&
        ts.isIdentifier(node.expression) &&
        node.expression.text === 'URL' &&
        node.arguments?.length === 2
      ) {
        const [specifier, base] = node.arguments;
        if (
          ts.isStringLiteralLike(specifier) &&
          /\.tsx?$/.test(specifier.text) &&
          base.getText(ast) === 'import.meta.url'
        ) {
          add(from, specifier.text, false, true);
        }
      }
      ts.forEachChild(node, visit);
    }

    visit(ast);
  }

  const graph = new Map<string, string[]>();
  for (const { from, to, typeOnly } of edges) {
    if (!typeOnly && !from.endsWith('.d.ts')) {
      const targets = graph.get(from) ?? [];
      targets.push(to);
      graph.set(from, targets);
    }
  }
  // Oxlint owns ordinary import cycles. Its upstream tests still have gaps
  // for dynamic cycles; worker URL edges are not ordinary imports.
  for (const edge of edges) {
    if (!edge.special || edge.typeOnly) continue;
    const visited = new Set<string>();

    function findReturn(path: string, chain: string[]): string[] | undefined {
      if (path === edge.from) return chain;
      if (visited.has(path)) return;
      visited.add(path);
      for (const target of graph.get(path) ?? []) {
        const cycle = findReturn(target, [...chain, target]);
        if (cycle) return cycle;
      }
    }

    const cycle = findReturn(edge.to, [edge.from, edge.to]);
    if (cycle) errors.push('runtime cycle: ' + cycle.join(' -> '));
  }

  for (const start of sources.keys()) {
    if (owner(start) !== 'catalog') continue;
    const reached = new Set<string>([start]);

    function checkCatalog(path: string, chain: string[]) {
      for (const target of graph.get(path) ?? []) {
        if (reached.has(target)) continue;
        reached.add(target);
        const next = [...chain, target];
        if (['app', 'shared/ui'].includes(owner(target)) || owner(target).startsWith('features/')) {
          errors.push('transitive catalog boundary: ' + next.join(' -> '));
        }
        checkCatalog(target, next);
      }
    }

    checkCatalog(start, [start]);
  }

  return errors;
}

test('source ownership and native package mappings are registered explicitly', () => {
  const dirs = (path: string) => readdirSync(join(root, path)).sort();

  assert.deepEqual(dirs('src'), ['app', 'catalog', 'features', 'shared']);
  assert.deepEqual(dirs('src/shared'), ['core', 'ui']);
  assert.deepEqual(dirs('src/features'), Object.keys(featureDependencies).sort());
  const expected: Record<string, string> = {
    '#/catalog/*': './src/catalog/*',
    '#/core/*': './src/shared/core/*',
    '#/routes/*': './src/app/routes/*',
    '#/ui/*': './src/shared/ui/*',
  };
  for (const [feature, dependencies] of Object.entries(featureDependencies)) {
    assert.match(feature, /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/);
    expected['#/' + feature + '/*'] = './src/features/' + feature + '/*';
    for (const dependency of dependencies) {
      assert.ok(Object.hasOwn(featureDependencies, dependency));
    }
  }
  assert.deepEqual(packageImports, expected);
  const config = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'));
  assert.equal(config.compilerOptions.paths, undefined);
  const vite = readFileSync(join(root, 'vite.config.ts'), 'utf8');
  assert.doesNotMatch(vite, /\balias\s*:/);
});

test('all public source modules obey dependency policy', () => {
  const sources: Sources = new Map();
  for (const path of walk(join(root, 'src'))) {
    const name = relative(root, path).split(sep).join('/');
    if (name.startsWith('src/catalog/private/')) continue;
    if (/\.(?:tsx?|json)$/.test(name)) sources.set(name, readFileSync(path, 'utf8'));
  }
  assert.deepEqual(inspect(sources), []);
});

test('architecture policy rejects violations and allows type-only cycles', () => {
  const exam = 'src/features/exam/a.ts';
  const learn = 'src/features/learn/a.ts';
  const memory = 'src/features/memory/a.ts';
  const core = 'src/shared/core/a.ts';
  const ui = 'src/shared/ui/a.ts';
  const catalog = 'src/catalog/a.ts';
  const practice = 'src/features/practice/question/a.ts';
  const shell = 'src/features/practice/PracticePage.tsx';
  const cases: { files: [string, string][]; error: string }[] = [
    {
      files: [
        [exam, "import('./b');"],
        ['src/features/exam/b.ts', "import './a';"],
      ],
      error: 'runtime cycle:',
    },
    {
      files: [
        [catalog, "import '#/core/a.ts';"],
        [core, "export * from '#/ui/a.ts';"],
        [ui, ''],
      ],
      error: 'transitive catalog boundary:',
    },
    {
      files: [
        [exam, "import '../memory/a';"],
        [memory, ''],
      ],
      error: 'native import:',
    },
    {
      files: [
        [exam, "export * from '#/learn/a.ts';"],
        [learn, ''],
      ],
      error: 'feature boundary:',
    },
    {
      files: [
        [practice, "import '../PracticePage';"],
        [shell, ''],
      ],
      error: 'composition boundary:',
    },
    {
      files: [
        [core, "import '#/ui/a.ts';"],
        [ui, ''],
      ],
      error: 'core boundary:',
    },
    {
      files: [[exam, "import '#/memory/missing.ts';"]],
      error: 'unresolved:',
    },
    {
      files: [
        [catalog, "import type { X } from '#/memory/a.ts';"],
        [memory, ''],
      ],
      error: 'catalog boundary:',
    },
  ];
  for (const { files, error } of cases) {
    const errors = inspect(new Map(files));
    assert.ok(
      errors.some((message) => message.startsWith(error)),
      errors.join('\n') || error,
    );
  }
  assert.deepEqual(
    inspect(
      new Map([
        [exam, "import { type B } from './b';"],
        ['src/features/exam/b.ts', "export type { A } from './a';"],
        [memory, ''],
      ]),
    ),
    [],
  );
});

test('Oxlint enforces source restrictions and permits type-only cycles', () => {
  const dir = mkdtempSync(join(tmpdir(), 'architecture-lint-'));
  const binary = join(root, 'node_modules/oxlint/bin/oxlint');
  const config = join(root, 'architecture.oxlintrc.json');

  function lint(a: string, b: string) {
    writeFileSync(join(dir, 'a.ts'), a);
    writeFileSync(join(dir, 'b.ts'), b);
    const result = spawnSync(process.execPath, [binary, '-c', config, 'a.ts', 'b.ts'], {
      cwd: dir,
      encoding: 'utf8',
    });
    assert.ifError(result.error);

    return { status: result.status, output: result.stdout + result.stderr };
  }

  try {
    const cycle = lint("export { value } from './b';", "import './a'; export const value = 1;");
    assert.equal(cycle.status, 1, cycle.output);
    assert.match(cycle.output, /no-cycle/);
    const computed = lint('export const load = (name: string) => import(name);', 'export {};');
    assert.equal(computed.status, 1, computed.output);
    assert.match(computed.output, /no-dynamic-require/);
    for (const source of [
      'const obj = { key: 1 }; delete obj.key;',
      "const obj = { key: 1 }; const key = 'key'; delete obj[key];",
      'const obj = { key: 1 }; delete obj?.key;',
      "const obj = { key: 1 }; Reflect.deleteProperty(obj, 'key');",
      "const obj = { key: 1 }; Reflect['deleteProperty'](obj, 'key');",
    ]) {
      const forbidden = lint(source, 'export {};');
      assert.equal(forbidden.status, 1, forbidden.output);
      assert.match(forbidden.output, /no-delete-operator/);
    }
    const permitted = lint(
      'const { key: _key, ...rest } = { key: 1, other: 2 }; new Set([1]).delete(1); new Map([[1, 2]]).delete(1); export { rest };',
      'export {};',
    );
    assert.equal(permitted.status, 0, permitted.output);
    const types = lint(
      "import type { B } from './b'; export type A = { b: B };",
      "import type { A } from './a'; export type B = { a: A };",
    );
    assert.equal(types.status, 0, types.output);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
