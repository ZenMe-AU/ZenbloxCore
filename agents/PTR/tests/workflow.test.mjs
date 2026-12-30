import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const workflow = fs.readFileSync(new URL("../../../.github/workflows/testReviewer.yml", import.meta.url), "utf8");

function stepScript(name) {
  const lines = workflow.split(/\r?\n/);
  const start = lines.indexOf(`      - name: ${name}`);
  assert.notEqual(start, -1, `Missing step: ${name}`);
  const run = lines.indexOf("        run: |", start);
  assert.notEqual(run, -1, `Missing script: ${name}`);
  const body = [];
  for (const line of lines.slice(run + 1)) {
    if (line && !line.startsWith("          ")) break;
    body.push(line.slice(10));
  }
  return body.join("\n");
}

test("checkpoints successful reviews and retains missed changes across overlapping pushes and failures", (t) => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ptr-workflow-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const run = (cwd, command, args, env = {}) => spawnSync(command, args, {
    cwd, encoding: "utf8", env: { ...process.env, ...env },
  });
  const git = (cwd, ...args) => {
    const result = run(cwd, "git", args);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const write = (cwd, file, content) => {
    const target = path.join(cwd, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  const commit = (cwd, message) => {
    git(cwd, "add", ".");
    git(cwd, "-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", message);
    return git(cwd, "rev-parse", "HEAD");
  };
  const origin = path.join(root, "origin.git");
  const publisher = path.join(root, "publisher");
  fs.mkdirSync(publisher);
  git(root, "init", "--bare", "-q", origin);
  git(publisher, "init", "-q", "-b", "main");
  write(publisher, "agents/PTR/testReviewer.ps1", "param($BaseRef)\n[System.IO.File]::WriteAllText('selected-base.txt', $BaseRef)\nexit 0\n");
  write(publisher, "agents/PTR/reviewManifest.jsonl", "{}\n");
  write(publisher, "agents/PTR/report/report.html", "report\n");
  const initial = commit(publisher, "initial");
  git(publisher, "remote", "add", "origin", origin);
  git(publisher, "push", "-q", "-u", "origin", "main");
  write(publisher, "ui-a.ts", "change A\n");
  const shaA = commit(publisher, "change A");
  git(publisher, "push", "-q");
  const cloneA = path.join(root, "run-a");
  git(root, "clone", "-q", "-b", "main", origin, cloneA);
  write(publisher, "ui-b.ts", "change B\n");
  const shaB = commit(publisher, "change B");
  git(publisher, "push", "-q");
  const cloneB = path.join(root, "run-b");
  git(root, "clone", "-q", "-b", "main", origin, cloneB);

  const review = path.join(root, "review.ps1");
  const save = path.join(root, "save.ps1");
  fs.writeFileSync(review, stepScript("Build dependency graph and review changed installer cards"));
  fs.writeFileSync(save, stepScript("Commit PTR results"));
  const invoke = (cwd, script, env = {}) => run(cwd, "pwsh", ["-NoProfile", "-File", script], env);
  const saveEnv = (sha, outcome) => ({ REVIEWED_SHA: sha, TARGET_BRANCH: "main", REVIEW_OUTCOME: outcome });

  for (const clone of [cloneA, cloneB]) {
    const result = invoke(clone, review);
    assert.equal(result.status, 0, result.stderr);
    assert.equal(fs.readFileSync(path.join(clone, "selected-base.txt"), "utf8"), initial);
  }
  assert.notEqual(invoke(cloneA, save, saveEnv(shaA, "success")).status, 0, "Outdated review must not push");
  let result = invoke(cloneB, save, saveEnv(shaB, "success"));
  assert.equal(result.status, 0, result.stderr);

  const cloneC = path.join(root, "run-c");
  git(root, "clone", "-q", "-b", "main", origin, cloneC);
  assert.equal(fs.readFileSync(path.join(cloneC, "agents/PTR/reviewCheckpoint.txt"), "utf8").trim(), shaB);
  write(cloneC, "ui-c.ts", "change C\n");
  const shaC = commit(cloneC, "change C");
  git(cloneC, "push", "-q");
  result = invoke(cloneC, review);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(cloneC, "selected-base.txt"), "utf8"), shaB);
  write(cloneC, "agents/PTR/reviewManifest.jsonl", '{"partial":true}\n');
  result = invoke(cloneC, save, saveEnv(shaC, "failure"));
  assert.equal(result.status, 0, result.stderr);

  const cloneD = path.join(root, "run-d");
  git(root, "clone", "-q", "-b", "main", origin, cloneD);
  assert.equal(fs.readFileSync(path.join(cloneD, "agents/PTR/reviewCheckpoint.txt"), "utf8").trim(), shaB);
  result = invoke(cloneD, review);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(fs.readFileSync(path.join(cloneD, "selected-base.txt"), "utf8"), shaB);
  assert.match(git(cloneD, "diff", "--name-only", shaB, "HEAD"), /ui-c\.ts/);

  write(cloneD, "agents/PTR/reviewCheckpoint.txt", "not-a-commit\n");
  assert.notEqual(invoke(cloneD, review).status, 0, "Invalid checkpoints must fail");
});
