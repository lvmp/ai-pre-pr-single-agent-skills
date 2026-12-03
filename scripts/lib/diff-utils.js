import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';

export function estimateTokens(text) {
  return Math.ceil((text || '').length / 4);
}

export function loadDiff(diffArg) {
  if (diffArg) {
    const resolved = path.resolve(diffArg);
    return {
      source: path.basename(resolved),
      content: fs.readFileSync(resolved, 'utf8'),
    };
  }
  try {
    const staged = execSync('git diff --staged', { encoding: 'utf8' });
    if (staged.trim()) return { source: 'git diff --staged', content: staged };
  } catch {
    // fallback below
  }
  return {
    source: 'sample_diffs/02-sql-n-plus-1.diff',
    content: fs.readFileSync(path.resolve('sample_diffs/02-sql-n-plus-1.diff'), 'utf8'),
  };
}

export function extractChangedFiles(diffText) {
  const files = new Set();
  for (const line of diffText.split(/\r?\n/)) {
    if (line.startsWith('+++ b/')) {
      files.add(line.slice(6).trim());
    }
  }
  return [...files];
}

export function globMatch(filePath, pattern) {
  if (pattern === '*') return true;
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*/g, '.*');
  const fileName = path.basename(filePath);
  const regex = new RegExp(`^${escaped}$`, 'i');
  return regex.test(fileName) || regex.test(filePath);
}

export function parseAddedLines(diffText) {
  const added = [];
  let currentFile = 'unknown';
  let currentLine = 0;

  for (const raw of diffText.split(/\r?\n/)) {
    if (raw.startsWith('+++ b/')) {
      currentFile = raw.slice(6).trim();
    } else if (raw.startsWith('@@')) {
      const m = raw.match(/\+(\d+)/);
      currentLine = m ? Number(m[1]) : 1;
    } else if (raw.startsWith('+') && !raw.startsWith('+++')) {
      added.push({ file: currentFile, line: currentLine, text: raw.slice(1) });
      currentLine += 1;
    } else if (!raw.startsWith('-')) {
      currentLine += 1;
    }
  }
  return added;
}
