import { readFileSync } from 'node:fs';

// Only legacy source-shape and isolated handler regression checks use this adapter.
// The browser loads the real modules, and domain tests import their public APIs.
const modules = [
  "catalog/question-bank",
  "ui/bank-status",
  "ui/icons",
  "catalog/certificates",
  "catalog/selectors",
  "exam/sampling",
  "exam/scoring",
  "core/storage",
  "memory/ledger",
  "memory/history",
  "memory/statistics",
  "memory/memory-view",
  "backup/backup-service",
  "memory/session-journal",
  "core/utils",
  "core/timer",
  "core/app-state",
  "core/question-session",
  "learn/learn-session",
  "exam/exam-session",
  "core/router",
  "ui/modal",
  "ui/shell",
  "ui/question-card",
  "learn/learn-controller",
  "exam/review",
  "exam/exam-controller",
  "core/keyboard",
  "app"
];
const legacyNames = {"route":"route","learn":"LRN","exam":"EXM","reviewFilter":"reviewFilter","reviewId":"reviewId","reveal":"REVEAL","peekId":"peekId","language":"LANG","settingsOpen":"settingsOpen"};

export function readModule(name) {
  return readFileSync(new URL('../src/'+name+'.js', import.meta.url),'utf8')
    .replace(/^import .*;\n/gm,'')
    .replace(/^export \{[^\n]*\};\n/gm,'')
    .replace(/\bappState\.(\w+)/g,(match,name)=>legacyNames[name] || match);
}

export function readAppSource() {
  const styles = ['base','practice','responsive'].map(name=>
    readFileSync(new URL('../styles/'+name+'.css',import.meta.url),'utf8'));
  return [...styles,...modules.map(readModule),
    readFileSync(new URL('../src/home/HomePage.tsx',import.meta.url),'utf8'),
    readFileSync(new URL('../src/backup/BackupPanel.tsx',import.meta.url),'utf8')].join('\n');
}
