import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import ts from '@typescript/typescript6';
import { test } from 'vite-plus/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

const walk = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);

    return entry.isDirectory() ? walk(path) : [path];
  });

const modules = walk(join(root, 'src')).filter((path) =>
  /(?:catalog\/(?:certificates|selectors|question-reader|protected-question-bank|question-format)|core\/(?:language|question-session|router|session-store|session-operation|storage|utils)|exam\/(?:exam-actions|exam-session|review|sampling|scoring)|learn\/(?:learn-actions|learn-session)|memory\/(?:history|ledger|memory-view|session-journal|statistics)|backup\/backup-service)\.ts$/.test(
    path,
  ),
);

test('domain modules parse, import and form an acyclic dependency graph', async () => {
  const graph = new Map<string, string[]>();
  for (const path of modules) {
    const source = readFileSync(path, 'utf8');
    const parsed = ts.transpileModule(source, {
      fileName: path,
      reportDiagnostics: true,
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
    });
    const diagnostics = parsed.diagnostics ?? [];
    const errors = diagnostics.filter((d) => d.category === ts.DiagnosticCategory.Error);
    assert.deepEqual(
      errors.map((d) => ts.flattenDiagnosticMessageText(d.messageText, '\n')),
      [],
    );
    const ast = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
    const deps = ast.statements.flatMap((statement) => {
      if (
        !ts.isImportDeclaration(statement) ||
        statement.importClause?.isTypeOnly ||
        !ts.isStringLiteral(statement.moduleSpecifier)
      )
        return [];
      const name = statement.moduleSpecifier.text;
      if (name.startsWith('#/')) return [resolve(root, 'src', name.slice(2))];
      if (!name.startsWith('.')) return [];
      return [resolve(dirname(path), name.endsWith('.ts') ? name : name + '.ts')];
    });
    for (const dep of deps) assert.ok(modules.includes(dep), 'Missing module ' + dep);
    graph.set(path, deps);
  }
  const visited = new Set<string>();

  function visit(path: string, ancestors: string[] = []) {
    assert.ok(
      !ancestors.includes(path),
      'Circular dependency: ' + [...ancestors, path].map((p) => relative(root, p)).join(' -> '),
    );
    if (visited.has(path)) return;
    for (const dep of graph.get(path) || []) visit(dep, [...ancestors, path]);
    visited.add(path);
  }

  for (const path of modules) visit(path);
  for (const path of modules) await import(/* @vite-ignore */ pathToFileURL(path).href);
});

test('React UI does not use legacy DOM controllers', () => {
  for (const path of walk(join(root, 'src')).filter((path) => /\.tsx?$/.test(path))) {
    const source = readFileSync(path, 'utf8');
    assert.doesNotMatch(
      source,
      /\.innerHTML\s*=|\.onclick\s*=|\.onchange\s*=|document\.querySelector(?:All)?\(/,
      'Imperative application UI: ' + relative(root, path),
    );
  }
  for (const path of ['src/app.js', 'src/learn/learn-controller.js', 'src/exam/exam-controller.js'])
    assert.ok(
      !walk(join(root, 'src')).includes(join(root, path)),
      'Legacy DOM adapter must be removed: ' + path,
    );
});

test('TanStack, Tailwind and Vite+ architecture contracts', () => {
  const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
  const rootRoute = readFileSync(join(root, 'src/routes/__root.tsx'), 'utf8');
  const styles = readFileSync(join(root, 'styles/app.css'), 'utf8');
  const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  assert.ok(packageJson.dependencies['@tanstack/react-router']);
  assert.equal(packageJson.dependencies['@tanstack/react-start'], undefined);
  assert.equal(packageJson.dependencies['@tanstack/react-query'], undefined);
  assert.ok(packageJson.dependencies['@base-ui/react']);
  assert.ok(Object.keys(packageJson.dependencies).every((name) => !name.startsWith('@radix-ui/')));
  for (const dir of ['src', 'tests', 'scripts'])
    assert.ok(
      walk(join(root, dir)).every((path) => !/\.(?:[cm]?js|jsx)$/.test(path)),
      'No JavaScript source files in ' + dir,
    );
  const tsconfig = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'));
  assert.equal(tsconfig.compilerOptions.allowJs, false);
  assert.equal(tsconfig.compilerOptions.strict, true);
  const bankSource = readFileSync(join(root, 'src/catalog/question-bank.ts'), 'utf8');
  assert.doesNotMatch(bankSource, /\b(?:BANK_LOADING|BY_ID|DATA)\b/, 'No global bank registry');
  assert.doesNotMatch(rootRoute, /QueryClientProvider/);
  assert.doesNotMatch(bankSource, /\bfetch\(/);
  const practiceRoute = readFileSync(join(root, 'src/routes/$cert.$mode.tsx'), 'utf8');
  assert.doesNotMatch(practiceRoute, /ssr:/);
  assert.match(practiceRoute, /createRoute\(/);
  assert.match(practiceRoute, /loadQuestionBank\(cert\)/);
  assert.match(packageJson.devDependencies.tailwindcss, /^4\./);
  assert.doesNotMatch(config, /tanstackStart/);
  assert.match(config, /tailwindcss\(\)/);
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const entry = readFileSync(join(root, 'src/main.tsx'), 'utf8');
  assert.match(html, /<meta[^>]+name="robots"[^>]+content="noindex"/i);
  assert.match(entry, /RouterProvider/);
  assert.match(entry, /createRoot/);
  assert.doesNotMatch(rootRoute, /<html|<body|<Scripts/);
  assert.match(styles, /@import ['"]tailwindcss['"];/);
  assert.match(styles, /@theme inline/);
  assert.match(styles, /@custom-variant compact/);
  assert.deepEqual(
    readdirSync(join(root, 'styles')).filter((name) => name.endsWith('.css')),
    ['app.css'],
    'No legacy component stylesheets',
  );
  assert.doesNotMatch(
    styles,
    /^\s*\.[\w-]+\s*\{/m,
    'Component styles must live in React utility classes',
  );

  assert.ok(packageJson.devDependencies['vite-plus']);
  assert.ok(packageJson.devDependencies['@playwright/test']);
  assert.equal(packageJson.scripts.test, 'vp test run');
});

test('session and memory rendering use reactive snapshots rather than mirrored state', () => {
  const sources = walk(join(root, 'src')).filter((path) => path.endsWith('.tsx'));
  for (const path of sources) {
    const source = readFileSync(path, 'utf8');
    assert.doesNotMatch(source, /\b(?:LS\.(?:get|set)|localStorage\.)/, relative(root, path));
    assert.doesNotMatch(source, /\bcurrent\.current\b/, relative(root, path));
  }
  const practice = readFileSync(join(root, 'src/practice/PracticePage.tsx'), 'utf8');
  assert.doesNotMatch(practice, /react\/set-state-in-effect/);
  const tag = readFileSync(join(root, 'src/memory/MemoryTag.tsx'), 'utf8');
  assert.match(tag, /useMemoryStats\(/);
});

test('modal interactions use shared shadcn primitives instead of native dialog controllers', () => {
  for (const path of walk(join(root, 'src')).filter((path) => /\.tsx?$/.test(path))) {
    const source = readFileSync(path, 'utf8');
    assert.doesNotMatch(source, /<dialog\b|\.showModal\(|HTMLDialogElement/, relative(root, path));
    assert.doesNotMatch(source, /@radix-ui\//, relative(root, path));
  }
});

test('shared UI primitives remain composable and feature code uses their public API', () => {
  const components = join(root, 'src/ui/components');
  const select = readFileSync(join(components, 'select.tsx'), 'utf8');
  for (const part of ['SelectTrigger', 'SelectValue', 'SelectContent', 'SelectItem']) {
    assert.ok(select.includes(part), 'Missing Select composition part: ' + part);
  }
  const sheet = readFileSync(join(components, 'sheet.tsx'), 'utf8');
  assert.doesNotMatch(sheet, /from ['"]\.\/dialog['"]/);
  const progress = readFileSync(join(components, 'progress.tsx'), 'utf8');
  assert.match(progress, /@base-ui\/react\/progress/);
  for (const path of walk(join(root, 'src')).filter((path) => /\.tsx?$/.test(path))) {
    const source = readFileSync(path, 'utf8');
    assert.doesNotMatch(source, /\bbuttonClass\(/, relative(root, path));
    if (!path.includes('/ui/components/')) {
      assert.doesNotMatch(source, /from ['"]@base-ui\/react\//, relative(root, path));
    }
  }
});

test('private question bank inputs match the checked-out submodule', () => {
  for (const cert of ['ccaf', 'ccao', 'ccap', 'ccdf']) {
    const source = join(root, 'questions', 'data', cert);
    const ids: string[] = JSON.parse(readFileSync(join(source, 'index.json'), 'utf8'));
    const qs = ids.map((id) => JSON.parse(readFileSync(join(source, id + '.json'), 'utf8')));
    assert.ok(
      readFileSync(join(root, 'data', cert + '.json'), 'utf8') === JSON.stringify({ qs }) + '\n',
      'Local private input is stale: ' + cert,
    );
  }
  for (const file of [
    'src/catalog/private/codec.ts',
    'scripts/private/protection.ts',
    'scripts/private/build-material.ts',
  ]) {
    assert.ok(
      readFileSync(join(root, 'questions', 'engine', file)).equals(readFileSync(join(root, file))),
      'Local private input is stale: ' + file,
    );
  }
});

test('native package imports and TypeScript 7 are the only alias/compiler configuration', () => {
  const packageJson = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const tsconfig = JSON.parse(readFileSync(join(root, 'tsconfig.json'), 'utf8'));
  const config = readFileSync(join(root, 'vite.config.ts'), 'utf8');
  assert.equal(packageJson.imports['#/*'], './src/*');
  assert.equal(tsconfig.compilerOptions.paths, undefined);
  assert.doesNotMatch(config, /resolve:\s*\{\s*alias:/);
  assert.match(packageJson.devDependencies.typescript, /^7\./);
  for (const path of walk(join(root, 'src')).filter((file) => /\.tsx?$/.test(file))) {
    if (path.includes('/private/')) continue;
    const ast = ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true);
    for (const statement of ast.statements) {
      if (
        (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) ||
        !statement.moduleSpecifier ||
        !ts.isStringLiteral(statement.moduleSpecifier)
      )
        continue;
      const specifier = statement.moduleSpecifier.text;
      const source = relative(root, path).replaceAll('\\', '/');
      assert.ok(!specifier.startsWith('@/'), source);
      if (specifier.startsWith('.')) {
        const target = relative(root, resolve(dirname(path), specifier)).replaceAll('\\', '/');
        if (target.startsWith('src/') && dirname(target) !== dirname(source)) {
          assert.equal(target.split('/')[1], source.split('/')[1], source + ': ' + specifier);
        }
      }
      if (!specifier.startsWith('#/')) continue;
      assert.match(specifier, /\.tsx?$/, source);
      assert.ok(existsSync(resolve(root, 'src', specifier.slice(2))), source + ': ' + specifier);
      const owner = source.split('/')[1];
      const dependency = specifier.split('/')[1];
      if (ts.isImportDeclaration(statement) && statement.importClause?.isTypeOnly) continue;
      if (ts.isExportDeclaration(statement) && statement.isTypeOnly) continue;
      if (source.startsWith('src/ui/components/')) {
        assert.ok(
          dependency === 'ui' || specifier === '#/core/i18n.ts',
          source + ': design-system primitive imports a feature',
        );
      }
      if (owner === 'catalog') {
        assert.ok(
          ['catalog', 'core'].includes(dependency),
          source + ': catalog imports UI/workflow',
        );
      }
      if (owner === 'core') {
        assert.ok(
          ['catalog', 'core', 'ui'].includes(dependency),
          source + ': runtime service imports a feature',
        );
      }
    }
  }
});

test('practice components and session composition have a single domain owner', () => {
  for (const name of [
    'PracticePage.tsx',
    'PracticeLayout.tsx',
    'QuestionCard.tsx',
    'ProtectedContent.tsx',
    'QuestionLoadError.tsx',
    'question-card.ts',
    'usePractice.ts',
    'classes.ts',
    'practice',
    'question',
  ]) {
    assert.ok(!existsSync(join(root, 'src/ui', name)), 'Legacy practice entrypoint: ' + name);
  }
  assert.ok(!existsSync(join(root, 'src/core/practice-session.ts')));
  assert.ok(existsSync(join(root, 'src/practice/PracticePage.tsx')));
  assert.ok(existsSync(join(root, 'src/catalog/question-format.ts')));
});
