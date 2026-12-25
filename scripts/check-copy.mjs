// Copy check for PROJECT STANDARDS v1.0 writing rules.
// Scans UI source strings, index.html text, README.md and docs for banned characters and words.
// Usage: node scripts/check-copy.mjs
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join, extname } from 'node:path';

const roots = ['src', 'index.html', 'README.md'];
const skipDirs = new Set(['node_modules', 'dist', '.git', '.cloud-attachments', '.freebuff', 'test-results', 'playwright-report']);

function walk(path, out) {
  if (!existsSync(path)) return;
  const stat = statSync(path);
  if (stat.isDirectory()) {
    for (const name of readdirSync(path)) {
      if (skipDirs.has(name)) continue;
      walk(join(path, name), out);
    }
    return;
  }
  if (['.ts', '.tsx', '.html', '.md'].includes(extname(path))) out.push(path);
}

const files = [];
for (const root of roots) walk(root, files);

const bannedChars = [
  { label: 'em dash', test: (text) => /\u2014/.test(text) },
  { label: 'semicolon', test: (text) => text.includes(';') },
];

const bannedWords = [
  'very', 'really', 'literally', 'actually', 'certainly', 'probably', 'basically', 'could', 'maybe',
  'delve', 'embark', 'enlightening', 'esteemed', 'shed light', 'craft', 'crafting', 'not only',
  'not alone', 'in a world where', 'revolutionize', 'disruptive', 'utilize', 'using', 'dive deep',
  'tapestry', 'unravel', 'harness', 'exciting', 'groundbreaking', 'cutting-edge', 'remarkable',
  'remains to be seen', 'glimpse into', 'navigating the landscape', 'stark testament', 'in summary',
  'in conclusion', 'moreover', 'boost', 'skyrocketing', 'opened up', 'powerful', 'ever-evolving',
  'here is the thing', 'let that sink in', '#',
];

const escapeRe = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const wordPatterns = bannedWords.map((word) => ({
  word,
  re: word === '#' ? /#/ : new RegExp(`(^|[^a-z])${escapeRe(word)}([^a-z]|$)`, 'i'),
}));

/** Pull text that a person can read out of one source line. */
function extractCopy(file, line) {
  const ext = extname(file);
  const trimmed = line.trim();
  if (ext === '.md') {
    if (trimmed.startsWith('```')) return [];
    // Markdown headings use # as syntax, not as a hashtag.
    return [trimmed.replace(/^#+\s*/, '').replace(/`[^`]*`/g, ' ')];
  }
  if (ext === '.html') {
    if (
      trimmed.startsWith('<meta') ||
      trimmed.startsWith('<link') ||
      trimmed.startsWith('<script') ||
      trimmed.startsWith('content=') ||
      trimmed.startsWith('http-equiv=') ||
      trimmed.startsWith('name=') ||
      trimmed.startsWith('rel=')
    ) {
      return [];
    }
    const attrText = [...line.matchAll(/(?:content|aria-label|title|alt|placeholder)="([^"]+)"/g)].map((m) => m[1]);
    const visible = line.replace(/<[^>]*>/g, ' ');
    return [...attrText, visible];
  }
  // TS and TSX: string literals are UI copy. JSX text between tags is UI copy too.
  const strings = [...line.matchAll(/'((?:[^'\\]|\\.){2,})'|"((?:[^"\\]|\\.){2,})"|`((?:[^`\\]|\\.){2,})`/g)].map(
    (m) => m[1] ?? m[2] ?? m[3] ?? '',
  );
  const copy = [...strings];
  if (!trimmed.startsWith('//') && !trimmed.startsWith('*') && !trimmed.startsWith('/*')) {
    const betweenTags = line
      .replace(/<[^>]*>/g, ' ')
      .replace(/'[^']*'|"[^"]*"|`[^`]*`/g, ' ');
    if (/[A-Za-z]{2}/.test(betweenTags) && !/[=;{}()[\]]/.test(betweenTags)) {
      copy.push(betweenTags);
    }
  }
  return copy;
}

let issues = 0;
let scanned = 0;
for (const file of files) {
  const lines = readFileSync(file, 'utf8').split(/\r?\n/);
  lines.forEach((line, index) => {
    if (file.endsWith('tracker.test.ts')) return;
    for (const segment of extractCopy(file, line)) {
      if (!segment) continue;
      const prose = segment
        .replace(/https?:\/\/\S+/g, '')
        .replace(/url\([^)]*\)/g, '')
        .replace(/#[0-9a-fA-F]{3,8}\b/g, '');
      if (!/[A-Za-z]/.test(prose)) continue;
      // An in-page anchor like "#tracker" is a link target, not a hashtag.
      const isAnchorOnly = /^#[A-Za-z0-9_-]+$/.test(prose.trim());
      scanned += 1;
      for (const rule of bannedChars) {
        if (rule.test(prose)) {
          console.log(`${file}:${index + 1}: ${rule.label}: ${line.trim().slice(0, 130)}`);
          issues += 1;
        }
      }
      for (const { word, re } of wordPatterns) {
        if (word === '#' && (isAnchorOnly || !/#/.test(prose))) continue;
        if (re.test(prose)) {
          console.log(`${file}:${index + 1}: banned word "${word}": ${line.trim().slice(0, 130)}`);
          issues += 1;
        }
      }
    }
  });
}

console.log(`Copy check: ${files.length} files, ${scanned} text segments, ${issues} issues.`);
process.exit(issues === 0 ? 0 : 1);
