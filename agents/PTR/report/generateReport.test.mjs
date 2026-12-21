import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const generator = join(dirname(fileURLToPath(import.meta.url)), 'generateReport.ts');

test('generates HTML and Markdown with findings and coverage from the manifest', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ptr-report-test-'));
  try {
    const manifest = join(dir, 'manifest.jsonl');
    const html = join(dir, 'report.html');
    const markdown = join(dir, 'report.md');
    const record = {
      component: { path: 'cards/Example.tsx', gitHash: 'abc', reviewTimestamp: '2026-01-01' },
      mockTest: { path: 'mock.spec.ts', gitHash: 'def', findings: ['HIGH: Broken <button> *test*'] },
      generalfindings: ['General issue'],
      reviewMethod: 'Source review',
      stale: true,
      coverage: {
        comparison: 'Coverage comparison',
        limitations: 'Coverage limitation',
        recommendations: ['Add a test'],
        evidence: [{ path: 'coverage.json', capturedAt: '2026-01-02', entries: 3, zeroCountRanges: 1 }],
      },
    };
    writeFileSync(manifest, JSON.stringify(record));
    const result = spawnSync(process.execPath, [generator, '--in', manifest, '--out', html, '--markdown-out', markdown, '--no-host'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const output = readFileSync(markdown, 'utf8');
    for (const expected of [
      '1 components, 2 findings', '## Example', 'cards/Example\\.tsx', 'mock\\.spec\\.ts',
      'HIGH: Broken &lt;button&gt; \\*test\\*', 'No test suite recorded', 'General issue',
      'Coverage comparison', 'Coverage limitation', 'Add a test', 'coverage\\.json', 'entries: 3',
      '**Stale:** Reviewed files have changed; re-review required.',
    ]) assert.ok(output.includes(expected), `Missing ${expected}`);
    const htmlOutput = readFileSync(html, 'utf8');
    assert.match(htmlOutput, /PTR Review Report/);
    assert.match(htmlOutput, /Stale: reviewed files have changed; re-review required/);
    const rerun = spawnSync(process.execPath, [generator, '--in', manifest, '--out', html, '--markdown-out', markdown, '--no-host'], { encoding: 'utf8' });
    assert.equal(rerun.status, 0, rerun.stderr);
    assert.equal(readFileSync(html, 'utf8'), htmlOutput);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('reports malformed manifest lines as an error', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ptr-report-test-'));
  try {
    const manifest = join(dir, 'manifest.jsonl');
    writeFileSync(manifest, '{invalid}\n');
    const result = spawnSync(process.execPath, [generator, '--in', manifest, '--out', join(dir, 'report.html'), '--markdown-out', join(dir, 'report.md'), '--no-host'], { encoding: 'utf8' });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /line 1:/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('renders missing-spec findings with empty suite paths and hashes', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ptr-report-test-'));
  try {
    const manifest = join(dir, 'manifest.jsonl');
    const html = join(dir, 'report.html');
    const markdown = join(dir, 'report.md');
    writeFileSync(manifest, JSON.stringify({
      component: { path: 'cards/SourceOnly/SourceOnly.tsx', gitHash: 'abc' },
      mockTest: { path: '', gitHash: '', findings: ['Missing mock Playwright spec; no mock spec was reviewed.'] },
      integrationTest: { path: '', gitHash: '', findings: ['Missing integration Playwright spec; no integration spec was reviewed.'] },
    }));
    const result = spawnSync(process.execPath, [generator, '--in', manifest, '--out', html, '--markdown-out', markdown, '--no-host'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    for (const output of [readFileSync(html, 'utf8'), readFileSync(markdown, 'utf8')]) {
      assert.match(output, /Missing mock Playwright spec/);
      assert.match(output, /Missing integration Playwright spec/);
    }
    assert.match(readFileSync(html, 'utf8'), /data-suite="mock" data-path="" data-git-hash=""/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
