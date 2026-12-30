import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync, execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const script = fileURLToPath(new URL("../dependencyGraph.mjs", import.meta.url));
const source = "zeninstallerPvt/ui/corp-src";
const card = (name) => `${source}/cards/${name}`;

function fixture(t, beforeInstaller = false) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "ptr-graph-"));
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const write = (file, content) => {
    const target = path.join(root, file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, content);
  };
  const git = (...args) => execFileSync("git", ["-C", root, ...args], { stdio: "pipe" });
  git("init", "-q");
  let initial;
  if (beforeInstaller) {
    write("README", "initial");
    git("add", "README");
    git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "initial");
    initial = git("rev-parse", "HEAD").toString().trim();
  }
  write("zeninstallerPvt/ui/tsconfig.json", JSON.stringify({
    compilerOptions: { module: "ESNext", moduleResolution: "bundler", baseUrl: ".", paths: { "@/*": ["corp-src/*"] } },
    include: ["corp-src"],
  }));
  write("agents/PTR/sharedCardDirectories.json", JSON.stringify([card("Shared")]));
  write(`${source}/components/Link.tsx`, "export const link = 1;");
  write(`${source}/cards/Shared/Shared.tsx`, 'export { link } from "@/components/Link";');
  write(`${card("Alpha")}/Alpha.tsx`, 'import { link } from "../Shared/Shared"; export { link };');
  write(`${card("Beta")}/Beta.tsx`, "export const beta = 1;");
  write(`${source}/App.tsx`, 'import "./cards/Alpha/Alpha"; import "./cards/Beta/Beta";');
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "base");
  const cards = { [card("Shared")]: false, [card("Alpha")]: true, [card("Beta")]: true };
  const run = (changedFiles, selectedCards = cards) => spawnSync(process.execPath, [script, root, "HEAD"], {
    input: JSON.stringify({ changedFiles, cards: selectedCards }), encoding: "utf8",
  });
  return { root, write, run, cards, git, initial };
}

test("resolves aliases and transitive shared imports without selecting sibling cards", (t) => {
  const { root, run } = fixture(t);
  const result = run([`${source}/components/Link.tsx`]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [card("Alpha")]);
  const graph = JSON.parse(fs.readFileSync(path.join(root, ".ptr-dependency-graph.json"), "utf8"));
  assert.deepEqual(graph.current.files[`${card("Shared")}/Shared.tsx`], [`${source}/components/Link.tsx`]);
  assert.deepEqual(graph.current.unresolved, []);
});

test("accepts a base revision before the installer and its TypeScript configuration existed", (t) => {
  const { root, initial } = fixture(t, true);
  const result = spawnSync(process.execPath, [script, root, initial], {
    input: JSON.stringify({ changedFiles: [`${source}/App.tsx`], cards: { [card("Shared")]: false, [card("Alpha")]: true, [card("Beta")]: true } }),
    encoding: "utf8",
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [card("Alpha"), card("Beta")]);
});

test("inventories current shared UI source and its distinct direct and indirect card consumers", (t) => {
  const { root, write, run, git } = fixture(t);
  write(`${source}/components/Helper.ts`, "export const helper = 1;");
  write(`${source}/components/Link.tsx`, 'export { helper } from "./Helper";');
  write(`${source}/components/OnlyBeta.ts`, "export const beta = 1;");
  write(`${card("Alpha")}/Unused.tsx`, "export const unused = 1;");
  write(`${card("Beta")}/Beta.tsx`, 'import "../../components/Link"; import "../../components/OnlyBeta"; import "../Alpha/Alpha"; import "../Alpha/Unused";');
  write(`${source}/cards/CloudVariableDetail.tsx`, "export const unused = 1;");
  git("add", ".");
  git("-c", "user.name=Test", "-c", "user.email=test@example.invalid", "commit", "-qm", "shared baseline");
  let result = run([`${source}/components/Link.tsx`]);
  assert.equal(result.status, 0, result.stderr);
  let inventory = JSON.parse(fs.readFileSync(path.join(root, ".ptr-dependency-graph.json"), "utf8")).sharedUiInventory;
  assert.equal(inventory.complete, true);
  assert.deepEqual(inventory.unclassifiedDirectories, []);
  assert.deepEqual(inventory.files[`${source}/components/Link.tsx`], [card("Alpha"), card("Beta")]);
  assert.deepEqual(inventory.files[`${source}/components/Helper.ts`], [card("Alpha"), card("Beta")]);
  assert.deepEqual(inventory.files[`${card("Shared")}/Shared.tsx`], [card("Alpha"), card("Beta")]);
  assert.equal(inventory.files[`${source}/components/OnlyBeta.ts`], undefined);
  assert.equal(inventory.files[`${source}/cards/CloudVariableDetail.tsx`], undefined);
  assert.deepEqual(inventory.files[`${card("Alpha")}/Alpha.tsx`], [card("Alpha"), card("Beta")]);
  assert.equal(inventory.files[`${card("Alpha")}/Unused.tsx`], undefined);

  write(`${card("Beta")}/Beta.tsx`, "export const beta = 1;");
  result = run([`${source}/components/Link.tsx`]);
  assert.equal(result.status, 0, result.stderr);
  inventory = JSON.parse(fs.readFileSync(path.join(root, ".ptr-dependency-graph.json"), "utf8")).sharedUiInventory;
  assert.equal(inventory.files[`${source}/components/Link.tsx`], undefined);
});

test("marks the inventory incomplete when another card directory cannot be classified", (t) => {
  const { root, write, run, cards } = fixture(t);
  write(`${card("Unknown")}/Unknown.tsx`, "export const unknown = 1;");
  const result = run([`${source}/components/Link.tsx`], { ...cards, [card("Unknown")]: false });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stderr, /Shared UI inventory is incomplete/);
  const inventory = JSON.parse(fs.readFileSync(path.join(root, ".ptr-dependency-graph.json"), "utf8")).sharedUiInventory;
  assert.equal(inventory.complete, false);
  assert.deepEqual(inventory.unclassifiedDirectories, [card("Unknown")]);
});

test("uses base dependencies after deletion and selects every card when App changes", (t) => {
  const { root, write, run } = fixture(t);
  fs.unlinkSync(path.join(root, `${source}/components/Link.tsx`));
  write(`${card("Shared")}/Shared.tsx`, "export const link = 2;");
  let result = run([`${source}/components/Link.tsx`, `${card("Shared")}/Shared.tsx`]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [card("Alpha")]);
  result = run([`${source}/App.tsx`]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [card("Alpha"), card("Beta")]);
});

test("resolves the base graph using the base revision's path aliases", (t) => {
  const { root, write, run } = fixture(t);
  fs.unlinkSync(path.join(root, `${source}/components/Link.tsx`));
  write("zeninstallerPvt/ui/tsconfig.json", JSON.stringify({
    compilerOptions: { module: "ESNext", moduleResolution: "bundler", baseUrl: ".", paths: { "@/*": ["corp-src/replacement/*"] } },
    include: ["corp-src"],
  }));
  write(`${source}/replacement/components/Link.tsx`, "export const link = 2;");
  const result = run([`${source}/components/Link.tsx`]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [card("Alpha")]);
});

test("rejects unresolved imports and unclassified directories rather than silently missing cards", (t) => {
  const { write, run, cards } = fixture(t);
  for (const expression of ['import "./missing";', 'import "@/missing";', "import(somePath);"]) {
    write(`${card("Alpha")}/Alpha.tsx`, expression);
    const result = run([`${card("Alpha")}/Alpha.tsx`]);
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, /Dependency graph is incomplete/);
  }
  write(`${card("Alpha")}/Alpha.tsx`, "export const alpha = 1;");
  write(`${card("Unknown")}/Unknown.tsx`, "export const unknown = 1;");
  let result = run([`${card("Unknown")}/Unknown.tsx`], { ...cards, [card("Unknown")]: false });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Cannot classify affected card directory/);
  result = run([`${source}/components/Link.tsx`], { ...cards, [card("Shared")]: true });
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Shared directory is also identified as a card/);
});

test("handles literal dynamic imports and cycles", (t) => {
  const { write, run } = fixture(t);
  write(`${source}/components/Cycle.ts`, 'export * from "./Link";');
  write(`${source}/components/Link.tsx`, 'export * from "./Cycle";');
  write(`${card("Beta")}/Beta.tsx`, 'export const load = () => import("../../components/Cycle");');
  const result = run([`${source}/components/Link.tsx`]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), [card("Alpha"), card("Beta")]);
});
