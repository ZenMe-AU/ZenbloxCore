import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const sourceRoot = "zeninstallerPvt/ui/corp-src";
const cardsRoot = `${sourceRoot}/cards`;
const appFile = `${sourceRoot}/App.tsx`;
const sourceExtension = /\.(?:[cm]?[jt]sx?)$/;
const ignoredSource = /(?:^|\/)(?:archive|test)\/|(?:^|\/)[^/]+\.(?:test|spec)\.[cm]?[jt]sx?$/;
const slash = (value) => value.replaceAll("\\", "/");

function isSource(file) {
  return sourceExtension.test(file) && !ignoredSource.test(file);
}

function git(root, args, options = {}) {
  return execFileSync("git", ["-C", root, ...args], { maxBuffer: 128 * 1024 * 1024, ...options });
}

function currentFiles(root) {
  const files = new Map();
  function visit(directory) {
    for (const entry of fs.readdirSync(path.join(root, directory), { withFileTypes: true })) {
      const relative = `${directory}/${entry.name}`;
      if (entry.isDirectory()) {
        if (entry.name !== "archive" && entry.name !== "test") visit(relative);
      } else if (entry.isFile() && isSource(relative)) {
        files.set(relative, fs.readFileSync(path.join(root, relative), "utf8"));
      }
    }
  }
  visit(sourceRoot);
  return files;
}

function baseFiles(root, base) {
  const entries = git(root, ["ls-tree", "-r", "-z", "--full-tree", base, "--", sourceRoot])
    .toString("utf8").split("\0").filter(Boolean).map((entry) => {
      const match = /^(\d+) blob ([0-9a-f]+)\t([\s\S]+)$/.exec(entry);
      if (!match) throw new Error(`Unexpected Git tree entry: ${entry}`);
      return { oid: match[2], file: match[3] };
    }).filter(({ file }) => isSource(file));
  if (!entries.length) return new Map();
  const output = git(root, ["cat-file", "--batch"], { input: entries.map(({ oid }) => oid).join("\n") + "\n" });
  let offset = 0;
  const files = new Map();
  for (const { oid, file } of entries) {
    const end = output.indexOf(10, offset);
    const header = output.subarray(offset, end).toString("utf8");
    const match = /^([0-9a-f]+) blob (\d+)$/.exec(header);
    if (!match || match[1] !== oid) throw new Error(`Could not read base file ${file}: ${header}`);
    const size = Number(match[2]);
    offset = end + 1;
    files.set(file, output.subarray(offset, offset + size).toString("utf8"));
    offset += size + 1;
  }
  return files;
}

function buildGraph(root, files, options) {
  const absolute = (file) => slash(path.resolve(root, file));
  const virtual = new Map([...files].map(([file, text]) => [absolute(file), text]));
  const sourcePath = `${absolute(sourceRoot)}/`;
  const directories = new Set();
  for (const file of virtual.keys()) {
    let dir = path.posix.dirname(file);
    while (dir.startsWith(sourcePath)) {
      directories.add(dir);
      dir = path.posix.dirname(dir);
    }
  }
  directories.add(absolute(sourceRoot));
  const host = {
    ...ts.sys,
    fileExists: (file) => {
      const name = slash(path.resolve(file));
      return name.startsWith(sourcePath) ? virtual.has(name) : ts.sys.fileExists(file);
    },
    readFile: (file) => {
      const name = slash(path.resolve(file));
      return name.startsWith(sourcePath) ? virtual.get(name) : ts.sys.readFile(file);
    },
    directoryExists: (dir) => {
      const name = slash(path.resolve(dir));
      return name === absolute(sourceRoot) || name.startsWith(sourcePath)
        ? directories.has(name)
        : ts.sys.directoryExists(dir);
    },
    realpath: (file) => file,
  };
  const graph = {};
  const unresolved = [];
  const pathAliases = Object.keys(options.paths ?? {}).map((alias) =>
    new RegExp(`^${alias.split("*").map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`));
  for (const [file, text] of [...files].sort(([a], [b]) => a.localeCompare(b))) {
    const kind = file.endsWith(".tsx") ? ts.ScriptKind.TSX : file.endsWith(".jsx") ? ts.ScriptKind.JSX : ts.ScriptKind.TS;
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, kind);
    if (source.parseDiagnostics.length) {
      throw new Error(`Cannot parse ${file}: ${ts.flattenDiagnosticMessageText(source.parseDiagnostics[0].messageText, " ")}`);
    }
    const dependencies = new Set();
    function add(specifier) {
      const result = ts.resolveModuleName(specifier, absolute(file), options, host).resolvedModule;
      if (result) {
        const resolved = slash(path.relative(root, result.resolvedFileName));
        if (files.has(resolved)) dependencies.add(resolved);
      } else if ((specifier.startsWith(".") || pathAliases.some((alias) => alias.test(specifier))) &&
          !/\.(?:css|scss|svg|png|jpe?g|gif|webp|json)$/.test(specifier)) {
        unresolved.push(`${file}: ${specifier}`);
      }
    }
    function visit(node) {
      if ((ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) && node.moduleSpecifier && ts.isStringLiteral(node.moduleSpecifier)) {
        add(node.moduleSpecifier.text);
      } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference) &&
          node.moduleReference.expression && ts.isStringLiteral(node.moduleReference.expression)) {
        add(node.moduleReference.expression.text);
      } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument) && ts.isStringLiteral(node.argument.literal)) {
        add(node.argument.literal.text);
      } else if (ts.isCallExpression(node) &&
          (node.expression.kind === ts.SyntaxKind.ImportKeyword || (ts.isIdentifier(node.expression) && node.expression.text === "require"))) {
        if (node.arguments.length && ts.isStringLiteralLike(node.arguments[0])) add(node.arguments[0].text);
        else unresolved.push(`${file}: non-literal import or require`);
      }
      ts.forEachChild(node, visit);
    }
    visit(source);
    graph[file] = [...dependencies].sort();
  }
  return { files: graph, unresolved: unresolved.sort() };
}

function reverseGraph(graph) {
  const reverse = new Map();
  for (const [consumer, dependencies] of Object.entries(graph.files)) {
    for (const dependency of dependencies) {
      if (!reverse.has(dependency)) reverse.set(dependency, []);
      reverse.get(dependency).push(consumer);
    }
  }
  return reverse;
}

function affectedFiles(reverse, changed) {
  const visited = new Set(changed);
  const queue = [...changed];
  for (let index = 0; index < queue.length; index++) {
    const file = queue[index];
    if (file === appFile) continue;
    for (const consumer of reverse.get(file) ?? []) {
      if (!visited.has(consumer)) {
        visited.add(consumer);
        queue.push(consumer);
      }
    }
  }
  return visited;
}

function cardDirectory(file) {
  const match = new RegExp(`^${cardsRoot}/([^/]+)/`).exec(file);
  return match ? `${cardsRoot}/${match[1]}` : null;
}

function compilerOptions(root, readFile, fileExists = ts.sys.fileExists) {
  const configPath = path.join(root, "zeninstallerPvt", "ui", "tsconfig.json");
  const config = ts.readConfigFile(configPath, readFile);
  if (config.error) throw new Error(ts.flattenDiagnosticMessageText(config.error.messageText, " "));
  const parsed = ts.parseJsonConfigFileContent(config.config, { ...ts.sys, readFile, fileExists }, path.dirname(configPath));
  if (parsed.errors.length) throw new Error(ts.flattenDiagnosticMessageText(parsed.errors[0].messageText, " "));
  return parsed.options;
}

export function selectCards(current, base, changed, shared, existingCards) {
  const selected = new Set();
  const appChanged = changed.includes(appFile);
  for (const graph of [current, base]) {
    const appCards = new Set((graph.files[appFile] ?? []).map(cardDirectory).filter(Boolean));
    const reached = affectedFiles(reverseGraph(graph), changed);
    if (appChanged) for (const card of appCards) selected.add(card);
    for (const file of reached) {
      const card = cardDirectory(file);
      if (!card || !existingCards.has(card) || shared.has(card)) continue;
      if (!existingCards.get(card) && !appCards.has(card)) {
        throw new Error(`Cannot classify affected card directory ${card}; add a stateMachine, a matching spec, or register it as shared.`);
      }
      selected.add(card);
    }
  }
  return [...selected].filter((card) => existingCards.has(card) && !shared.has(card)).sort();
}

function sharedUiInventory(graph, shared, cards) {
  const appImports = new Set(graph.files[appFile] ?? []);
  const appCards = new Set([...appImports].map(cardDirectory).filter(Boolean));
  const directories = new Set(Object.keys(graph.files).map(cardDirectory).filter(Boolean));
  const unclassifiedDirectories = [...directories].filter((directory) =>
    !shared.has(directory) && (!cards.has(directory) || (!cards.get(directory) && !appCards.has(directory)))).sort();
  const reverse = reverseGraph(graph);
  const files = {};
  for (const file of Object.keys(graph.files)) {
    const consumers = new Set();
    for (const reached of affectedFiles(reverse, [file])) {
      if (reached === file && !appImports.has(file)) continue;
      const directory = cardDirectory(reached);
      if (directory && !shared.has(directory) && cards.has(directory) &&
          (cards.get(directory) || appCards.has(directory))) {
        consumers.add(directory);
      }
    }
    if (consumers.size >= 2) files[file] = [...consumers].sort();
  }
  return { complete: graph.unresolved.length === 0 && unclassifiedDirectories.length === 0, unclassifiedDirectories, files };
}

function main() {
  const [rootArgument, baseArgument] = process.argv.slice(2);
  if (!rootArgument || !baseArgument) throw new Error("Usage: node dependencyGraph.mjs <repository-root> <base-ref>");
  const root = path.resolve(rootArgument);
  const base = git(root, ["rev-parse", "--verify", "--end-of-options", `${baseArgument}^{commit}`]).toString("utf8").trim();
  const input = JSON.parse(fs.readFileSync(0, "utf8"));
  const baseConfigCache = new Map();
  const basePaths = new Set(git(root, ["ls-tree", "-r", "-z", "--name-only", base]).toString("utf8").split("\0"));
  const isExternal = (relative) =>
    relative.startsWith("../") || relative.startsWith("node_modules/") || relative.includes("/node_modules/");
  const readBaseConfig = (file) => {
    const relative = slash(path.relative(root, file));
    if (isExternal(relative)) return ts.sys.readFile(file);
    if (!basePaths.has(relative)) return undefined;
    if (!baseConfigCache.has(relative)) {
      baseConfigCache.set(relative, git(root, ["show", `${base}:${relative}`]).toString("utf8"));
    }
    return baseConfigCache.get(relative);
  };
  const baseConfigExists = (file) => {
    const relative = slash(path.relative(root, file));
    return isExternal(relative) ? ts.sys.fileExists(file) : basePaths.has(relative);
  };
  const current = buildGraph(root, currentFiles(root), compilerOptions(root, ts.sys.readFile));
  const previousFiles = baseFiles(root, base);
  const previous = buildGraph(root, previousFiles, previousFiles.size ? compilerOptions(root, readBaseConfig, baseConfigExists) : {});
  const shared = new Set(JSON.parse(fs.readFileSync(path.join(root, "agents", "PTR", "sharedCardDirectories.json"), "utf8")));
  const cards = new Map(Object.entries(input.cards));
  const inventory = sharedUiInventory(current, shared, cards);
  const conflictingShared = [...shared].find((directory) =>
    cards.get(directory) || (current.files[appFile] ?? []).some((file) => cardDirectory(file) === directory));
  if (conflictingShared) inventory.complete = false;
  const graph = { version: 1, scope: sourceRoot, base, current, previous, sharedUiInventory: inventory };
  fs.writeFileSync(path.join(root, ".ptr-dependency-graph.json"), `${JSON.stringify(graph, null, 2)}\n`);
  const issues = [...current.unresolved.map((issue) => `current: ${issue}`), ...previous.unresolved.map((issue) => `base: ${issue}`)];
  if (issues.length) throw new Error(`Dependency graph is incomplete:\n${issues.join("\n")}`);
  if (conflictingShared) throw new Error(`Shared directory is also identified as a card: ${conflictingShared}`);
  if (inventory.unclassifiedDirectories.length) {
    console.error(`WARNING: Shared UI inventory is incomplete; unclassified directories: ${inventory.unclassifiedDirectories.join(", ")}`);
  }
  const selected = selectCards(current, previous, input.changedFiles, shared, cards);
  process.stdout.write(JSON.stringify(selected));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
