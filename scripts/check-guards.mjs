#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import postcss from "postcss";
import ts from "typescript";

const ROOT = resolve(import.meta.dirname, "..");
const failures = [];

function fail(rule, detail) {
  failures.push(`[${rule}] ${detail}`);
}

function readText(relPath) {
  return readFileSync(join(ROOT, relPath), "utf8");
}

function parseTypeScript(relPath) {
  const scriptKind = relPath.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  return ts.createSourceFile(relPath, readText(relPath), ts.ScriptTarget.Latest, true, scriptKind);
}

function walkFiles(dirPath) {
  const out = [];
  for (const entry of readdirSync(dirPath)) {
    const full = join(dirPath, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) {
      out.push(...walkFiles(full));
    } else {
      out.push(full);
    }
  }
  return out;
}

function pascalToScreamingSnake(name) {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z]+)([A-Z][a-z])/g, "$1_$2")
    .toUpperCase();
}

function pascalToCamel(name) {
  return name.charAt(0).toLowerCase() + name.slice(1);
}

function extractRustEnumVariants(source, enumName) {
  const regex = new RegExp(`pub\\s+enum\\s+${enumName}\\s*\\{([\\s\\S]*?)\\n\\}`);
  const match = regex.exec(source);
  if (!match) {
    fail("contract-parse", `Could not locate pub enum ${enumName} in Rust source.`);
    return [];
  }
  const variants = [];
  for (const rawLine of match[1].split("\n")) {
    const line = rawLine.trim();
    if (!line || line.startsWith("//") || line.startsWith("#[")) continue;
    if (line.startsWith("}") || line.includes(":")) continue;
    const m = /^([A-Z][A-Za-z0-9]*)\b/.exec(line);
    if (m) {
      variants.push(m[1]);
    }
  }
  return variants;
}

function extractTsUnionTags(source, typeName) {
  const regex = new RegExp(
    `export\\s+type\\s+${typeName}\\s*=([\\s\\S]*?);\\n\\n`,
    "m"
  );
  const match = regex.exec(source);
  if (!match) {
    fail("contract-parse", `Could not locate export type ${typeName} in contracts.ts.`);
    return [];
  }
  return Array.from(match[1].matchAll(/type:\s*"([A-Za-z0-9_]+)"/g), (m) => m[1]);
}

function assertSameSet(rule, label, leftName, leftItems, rightName, rightItems) {
  const left = new Set(leftItems);
  const right = new Set(rightItems);
  for (const item of left) {
    if (!right.has(item)) {
      fail(rule, `${label} "${item}" exists in ${leftName} but is missing in ${rightName}.`);
    }
  }
  for (const item of right) {
    if (!left.has(item)) {
      fail(rule, `${label} "${item}" exists in ${rightName} but is missing in ${leftName}.`);
    }
  }
}

// 1. ADR-0002: crates/codelab-core must remain 100% Tauri-free
const coreCargo = readText("crates/codelab-core/Cargo.toml");
if (/\btauri\b/i.test(coreCargo)) {
  fail(
    "adr-0002-core-purity",
    "crates/codelab-core/Cargo.toml must not depend on tauri crates."
  );
}

// 2. Frontend CoreClient seam: @tauri-apps/* only in src/core/tauriClient.ts, no __tests__ in prod
const sourceFiles = walkFiles(join(ROOT, "src")).map((file) =>
  relative(ROOT, file).replaceAll("\\", "/")
);
for (const rel of sourceFiles) {
  if (!rel.endsWith(".ts") && !rel.endsWith(".tsx")) continue;
  if (rel.startsWith("src/__tests__/")) continue;
  const content = readText(rel);

  if (rel !== "src/core/tauriClient.ts" && /@tauri-apps\//.test(content)) {
    fail(
      "core-client-seam",
      `${rel} imports @tauri-apps/* directly; route all IPC through CoreClient.`
    );
  }
  if (/["'][^"']*__tests__[^"']*["']/.test(content)) {
    fail(
      "no-test-double-in-prod",
      `${rel} imports from __tests__/; keep test doubles out of production modules.`
    );
  }
  if (/\bPrototypeSwitcher\b|\bVITE_PROTOTYPE\b|["'][^"']*\/prototype(?:\/|["'])/.test(content)) {
    fail(
      "no-prototype-in-prod",
      `${rel} references prototype code or PrototypeSwitcher; keep prototype code out of production modules.`
    );
  }
}

// 2b. Zero temporary prototype directory or npm/pnpm prototype script in production branch
if (existsSync(join(ROOT, "src/prototype"))) {
  fail(
    "no-prototype-in-prod",
    "src/prototype/ must not exist on the production branch; prototype sources live in faiz-gear/prototype-ui-ux-redesign."
  );
}
const rootPkg = JSON.parse(readText("package.json"));
for (const [scriptName, scriptCmd] of Object.entries(rootPkg.scripts ?? {})) {
  if (scriptName === "prototype" || /\bprototype\b/i.test(String(scriptCmd))) {
    fail(
      "no-prototype-in-prod",
      `package.json script "${scriptName}" must not expose prototype entrypoints in production.`
    );
  }
}

// 3. Rust <-> TypeScript <-> i18n contract parity
const rustErrorSrc = readText("crates/codelab-core/src/error.rs");
const rustAppSrc = readText("crates/codelab-core/src/app.rs");
const tsContractsSrc = readText("src/core/contracts.ts");

const rustErrorCodes = extractRustEnumVariants(rustErrorSrc, "ErrorCode").map(
  pascalToScreamingSnake
);
const tsErrorBlock = /export const ERROR_CODES = \[([\s\S]*?)\] as const;/.exec(
  tsContractsSrc
);
const tsErrorCodes = tsErrorBlock
  ? Array.from(tsErrorBlock[1].matchAll(/"([A-Z0-9_]+)"/g), (m) => m[1])
  : [];

// Frontend may define pure client transport codes (IPC_UNAVAILABLE, UNEXPECTED_ERROR)
const FRONTEND_ONLY_ERROR_CODES = new Set(["IPC_UNAVAILABLE", "UNEXPECTED_ERROR"]);
for (const code of rustErrorCodes) {
  if (!tsErrorCodes.includes(code)) {
    fail(
      "error-code-parity",
      `Rust ErrorCode "${code}" is missing from ERROR_CODES in src/core/contracts.ts.`
    );
  }
}
for (const code of tsErrorCodes) {
  if (!FRONTEND_ONLY_ERROR_CODES.has(code) && !rustErrorCodes.includes(code)) {
    fail(
      "error-code-parity",
      `TypeScript ErrorCode "${code}" is neither in Rust ErrorCode nor allowlisted as frontend-only.`
    );
  }
}

assertSameSet(
  "command-parity",
  "AppCommand",
  "Rust",
  extractRustEnumVariants(rustAppSrc, "AppCommand").map(pascalToCamel),
  "TypeScript",
  extractTsUnionTags(tsContractsSrc, "AppCommand")
);
assertSameSet(
  "response-parity",
  "AppResponse",
  "Rust",
  extractRustEnumVariants(rustAppSrc, "AppResponse").map(pascalToCamel),
  "TypeScript",
  extractTsUnionTags(tsContractsSrc, "AppResponse")
);
assertSameSet(
  "event-parity",
  "AppEvent",
  "Rust",
  extractRustEnumVariants(rustAppSrc, "AppEvent").map(pascalToCamel),
  "TypeScript",
  extractTsUnionTags(tsContractsSrc, "AppEvent")
);

// 3b. Full-tree i18n dictionary key & placeholder parity (plus errors.* coverage).
function propertyName(name) {
  return ts.isIdentifier(name) || ts.isStringLiteral(name) ? name.text : undefined;
}

function readDictionaryObject(relPath, dictionaryName) {
  const source = parseTypeScript(relPath);
  const dictionary = source.statements
    .filter(ts.isVariableStatement)
    .flatMap((statement) => statement.declarationList.declarations)
    .find((declaration) => ts.isIdentifier(declaration.name) && declaration.name.text === dictionaryName)
    ?.initializer;
  if (!dictionary || !ts.isObjectLiteralExpression(dictionary)) {
    fail("i18n-parse", `Could not locate object literal ${dictionaryName} in ${relPath}.`);
    return null;
  }
  return dictionary;
}

function collectDictionaryLeaves(objectNode, relPath, prefix = "", out = new Map()) {
  for (const property of objectNode.properties) {
    if (!ts.isPropertyAssignment(property)) {
      fail("i18n-parse", `${relPath} contains a non-property-assignment entry under "${prefix || "<root>"}".`);
      continue;
    }
    const key = propertyName(property.name);
    if (key === undefined) {
      fail("i18n-parse", `${relPath} contains a dynamic property name under "${prefix || "<root>"}".`);
      continue;
    }
    const fullKey = prefix ? `${prefix}.${key}` : key;
    const init = property.initializer;
    if (ts.isObjectLiteralExpression(init)) {
      collectDictionaryLeaves(init, relPath, fullKey, out);
    } else if (ts.isStringLiteralLike(init)) {
      out.set(fullKey, init.text);
    } else if (init.kind === ts.SyntaxKind.NullKeyword) {
      out.set(fullKey, null);
    } else {
      fail("i18n-parse", `${relPath} leaf "${fullKey}" must be a string literal or null.`);
    }
  }
  return out;
}

function getSubMapKeys(leaves, sectionPrefix) {
  const prefix = `${sectionPrefix}.`;
  const keys = [];
  for (const key of leaves.keys()) {
    if (key.startsWith(prefix)) {
      const rest = key.slice(prefix.length);
      if (!rest.includes(".")) keys.push(rest);
    }
  }
  return keys;
}

function extractPlaceholders(template) {
  // Match the keys accepted by src/i18n/index.ts#interpolate.
  return Array.from(template.matchAll(/\{(\w+)\}/g), (match) => match[1]);
}

const zhPath = "src/i18n/zh-CN.ts";
const enPath = "src/i18n/en-US.ts";
const zhDict = readDictionaryObject(zhPath, "zhCN");
const enDict = readDictionaryObject(enPath, "enUS");
const zhLeaves = zhDict ? collectDictionaryLeaves(zhDict, zhPath) : new Map();
const enLeaves = enDict ? collectDictionaryLeaves(enDict, enPath) : new Map();

assertSameSet(
  "i18n-key-parity",
  "i18n key",
  zhPath,
  [...zhLeaves.keys()],
  enPath,
  [...enLeaves.keys()]
);

for (const [key, zhValue] of zhLeaves) {
  if (!enLeaves.has(key)) continue;
  const enValue = enLeaves.get(key);
  if ((zhValue === null) !== (enValue === null)) {
    fail(
      "i18n-nullability-parity",
      `i18n leaf "${key}" nullability differs between ${zhPath} and ${enPath}.`
    );
    continue;
  }
  if (typeof zhValue === "string" && typeof enValue === "string") {
    const zhKeys = extractPlaceholders(zhValue);
    const enKeys = extractPlaceholders(enValue);
    assertSameSet("i18n-placeholder-parity", `${key} placeholder`, zhPath, zhKeys, enPath, enKeys);
  }
}

for (const code of tsErrorCodes) {
  const fullKey = `errors.${code}`;
  for (const [relPath, leaves] of [
    [zhPath, zhLeaves],
    [enPath, enLeaves],
  ]) {
    const template = leaves.get(fullKey);
    if (typeof template !== "string") {
      fail("i18n-error-coverage", `${relPath} is missing a string template for ${code}.`);
      continue;
    }
    if (extractPlaceholders(template).includes("reason")) {
      fail(
        "i18n-no-raw-reason",
        `${relPath} ${code} renders {reason}. Use localized text for error reasons.`
      );
    }
  }
}

// 3b2. Rust <-> TypeScript <-> i18n ACP preset default command parity
function readTutorPresetLabels(leaves) {
  const labels = new Map();
  const prefix = "tutor.presets.";
  for (const [key, value] of leaves) {
    if (key.startsWith(prefix) && typeof value === "string") {
      labels.set(key.slice(prefix.length), value);
    }
  }
  return labels;
}

const rustTutorModelSrc = readText("crates/codelab-core/src/tutor/model.rs");
const rustDefaultCmdBlock =
  /pub fn default_command\(self\) -> &'static str \{([\s\S]*?)\n {4}\}/.exec(rustTutorModelSrc);
if (!rustDefaultCmdBlock) {
  fail("acp-preset-parity", "Could not locate AcpAgentPreset::default_command in crates/codelab-core/src/tutor/model.rs.");
} else {
  const rustPresets = new Map();
  for (const match of rustDefaultCmdBlock[1].matchAll(/Self::([A-Z][A-Za-z0-9]*)\s*=>\s*"([^"]*)"/g)) {
    rustPresets.set(pascalToCamel(match[1]), match[2]);
  }
  const tsPresetsBlock = /export const ACP_AGENT_PRESETS[\s\S]*?=\s*\[([\s\S]*?)\] as const;/.exec(tsContractsSrc);
  const tsPresets = new Map();
  if (tsPresetsBlock) {
    for (const match of tsPresetsBlock[1].matchAll(/id:\s*"([A-Za-z0-9]+)"[^}]*defaultCommand:\s*"([^"]*)"/g)) {
      tsPresets.set(match[1], match[2]);
    }
  }
  assertSameSet("acp-preset-parity", "AcpAgentPreset", "Rust", [...rustPresets.keys()], "TypeScript", [...tsPresets.keys()]);
  const zhPresetLabels = readTutorPresetLabels(zhLeaves);
  const enPresetLabels = readTutorPresetLabels(enLeaves);
  for (const [id, rustCmd] of rustPresets) {
    const tsCmd = tsPresets.get(id);
    if (tsCmd !== rustCmd) {
      fail("acp-preset-parity", `Preset "${id}" default command mismatch: Rust has "${rustCmd}" vs TypeScript "${tsCmd}".`);
    }
    if (rustCmd) {
      if (!zhPresetLabels.get(id)?.includes(rustCmd)) {
        fail("acp-preset-parity", `${zhPath} tutor.presets.${id} does not show "${rustCmd}".`);
      }
      if (!enPresetLabels.get(id)?.includes(rustCmd)) {
        fail("acp-preset-parity", `${enPath} tutor.presets.${id} does not show "${rustCmd}".`);
      }
    }
  }
  const defaultTutorMatch =
    /export const DEFAULT_TUTOR_SETTINGS:\s*TutorSettings\s*=\s*\{([\s\S]*?)\};/.exec(tsContractsSrc);
  const defaultPreset = defaultTutorMatch && /preset:\s*"([A-Za-z0-9]+)"/.exec(defaultTutorMatch[1])?.[1];
  const defaultCommand = defaultTutorMatch && /command:\s*"([^"]*)"/.exec(defaultTutorMatch[1])?.[1];
  if (!defaultPreset || defaultCommand !== rustPresets.get(defaultPreset)) {
    fail(
      "acp-preset-parity",
      `DEFAULT_TUTOR_SETTINGS (${defaultPreset}: "${defaultCommand}") does not match Rust default "${rustPresets.get(defaultPreset)}".`
    );
  }
}

// 3c. Register every command called by the Tauri CoreClient.
const invokedCommands = new Set();
function collectInvokedCommands(node) {
  if (
    ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === "invoke"
  ) {
    const command = node.arguments[0];
    if (command && ts.isStringLiteralLike(command)) invokedCommands.add(command.text);
  }
  ts.forEachChild(node, collectInvokedCommands);
}
collectInvokedCommands(parseTypeScript("src/core/tauriClient.ts"));

const shellLibSrc = readText("src-tauri/src/lib.rs").replace(
  /"(?:[^"\\]|\\.)*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g,
  " "
);
const handlerBlock = /\bgenerate_handler\s*!\s*\[([\s\S]*?)\]/.exec(shellLibSrc);
if (!handlerBlock) {
  fail("tauri-invoke-parity", "Could not locate tauri::generate_handler![...] in src-tauri/src/lib.rs.");
} else {
  const handlerNames = handlerBlock[1]
    .split(",")
    .map((handler) => handler.split("::").at(-1).trim())
    .filter(Boolean);
  const registeredHandlers = new Set(handlerNames);
  for (const command of invokedCommands) {
    if (!registeredHandlers.has(command)) {
      fail("tauri-invoke-parity", `src/core/tauriClient.ts calls "${command}" without a registered Tauri handler.`);
    }
  }
}

// 3d. Enforce CSS token integrity, Medium-Ceiling font-weight (<=500), gradient-token misuse, retired theme/accent selectors, and stylesheet manifest parity.
const appTokensPath = "src/styles/tokens.css";
const appTokens = readText(appTokensPath);
const tokensCss = postcss.parse(appTokens, { from: appTokensPath });
const gradientTokens = new Set();
const declaredCssTokens = new Set();
tokensCss.walkDecls(/^--/, (declaration) => {
  declaredCssTokens.add(declaration.prop);
  if (/\b(?:linear|radial|conic)-gradient\(/i.test(declaration.value)) {
    gradientTokens.add(declaration.prop);
  }
});

const cssFiles = sourceFiles.filter((rel) => rel.endsWith(".css"));
const parsedCssFiles = new Map();
for (const rel of cssFiles) {
  const css = rel === appTokensPath ? tokensCss : postcss.parse(readText(rel), { from: rel });
  parsedCssFiles.set(rel, css);
  if (rel !== appTokensPath) {
    css.walkDecls(/^--/, (declaration) => {
      declaredCssTokens.add(declaration.prop);
    });
  }
}

const COLOR_TYPED_PROPERTIES = new Set([
  "color",
  "border",
  "border-top",
  "border-right",
  "border-bottom",
  "border-left",
  "border-block",
  "border-block-start",
  "border-block-end",
  "border-inline",
  "border-inline-start",
  "border-inline-end",
  "outline",
  "box-shadow",
  "text-shadow",
  "text-decoration",
  "column-rule",
  "fill",
  "stroke",
]);
const FONT_WEIGHT_CEILING_ALLOWLIST = new Set([".md-prose strong"]);
// Consume quoted text so only actual var() calls contribute references; capture optional fallback comma.
const CSS_VARIABLE = /"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|\bvar\(\s*(--[\w-]+)\s*(,|\))/gi;

for (const [rel, css] of parsedCssFiles) {
  css.walkRules((rule) => {
    const location = `${rel}:${rule.source.start.line}`;
    if (/\[data-accent\b|\[data-theme\s*=/.test(rule.selector)) {
      fail(
        "css-no-legacy-theme-or-accent",
        `${location} uses retired selector "${rule.selector}"; use dual-scene [data-surface] / [data-surface-theme] tokens.`
      );
    }
  });
  css.walkDecls((declaration) => {
    const property = declaration.prop.toLowerCase();
    const location = `${rel}:${declaration.source.start.line}`;
    if (property === "font-weight") {
      const value = declaration.value.trim().toLowerCase();
      const numeric = Number(value);
      const exceedsCeiling =
        value === "bold" ||
        value === "bolder" ||
        (Number.isFinite(numeric) && numeric > 500);
      const selector = declaration.parent?.selector?.trim() ?? "";
      if (exceedsCeiling && !FONT_WEIGHT_CEILING_ALLOWLIST.has(selector)) {
        fail(
          "css-font-weight-ceiling",
          `${location} sets font-weight: ${declaration.value} on "${selector}"; DESIGN.md caps UI typography at 500.`
        );
      }
    }

    const expectsColor =
      COLOR_TYPED_PROPERTIES.has(property) ||
      (!property.startsWith("--") && property.endsWith("-color"));
    for (const [, token, delimiter] of declaration.value.matchAll(CSS_VARIABLE)) {
      if (!token) continue;
      if (delimiter !== "," && !declaredCssTokens.has(token)) {
        fail(
          "css-undefined-token",
          `${location} references undeclared CSS custom property ${token}.`
        );
      }
      if (expectsColor && gradientTokens.has(token)) {
        fail(
          "css-gradient-token-misuse",
          `${location} uses gradient token ${token} in color-typed property "${property}".`
        );
      }
    }
  });
}

// Ensure every stylesheet under src/styles/ is registered in src/styles/loadStyles.ts (shared by app & Playwright fixture).
const loadStylesSrc = readText("src/styles/loadStyles.ts");
const loadedStylesheets = new Set(
  Array.from(loadStylesSrc.matchAll(/import\s+["']\.\/([^"']+\.css)["']/g), (m) => `src/styles/${m[1]}`)
);
for (const rel of cssFiles) {
  if (rel.startsWith("src/styles/") && !loadedStylesheets.has(rel)) {
    fail(
      "css-stylesheet-manifest",
      `${rel} is not imported in src/styles/loadStyles.ts; register it so both the app and Playwright fixture load it.`
    );
  }
}

// 3e. Never Debug-format Rust ErrorCode variants into production strings.
function skipRustLiteral(source, i) {
  const prevIsIdent = i > 0 && /[A-Za-z0-9_]/.test(source[i - 1]);
  // Raw string literal: r"...", r#"..."#, br#"..."#, cr#"..."#
  const rawMatch = !prevIsIdent && /^(?:[bc]?r)(#*)"/.exec(source.slice(i));
  if (rawMatch) {
    const hashes = rawMatch[1];
    const pos = i + rawMatch[0].length;
    const endToken = `"${hashes}`;
    const closeIdx = source.indexOf(endToken, pos);
    return closeIdx === -1 ? source.length : closeIdx + endToken.length;
  }
  // Normal or byte/C string literal: "...", b"...", c"..."
  const strMatch = !prevIsIdent && /^[bc]?"/.exec(source.slice(i));
  if (strMatch) {
    let pos = i + strMatch[0].length;
    while (pos < source.length) {
      if (source[pos] === "\\") pos += 2;
      else if (source[pos] === "\"") return pos + 1;
      else pos += 1;
    }
    return pos;
  }
  // Character / byte-character literal (avoid consuming Rust lifetimes like 'a or 'static)
  const charMatch =
    !prevIsIdent &&
    /^b?'(?:\\(?:x[0-9a-fA-F]{2}|u\{[0-9a-fA-F_]+\}|.)|[^'\\])'/.exec(
      source.slice(i)
    );
  if (charMatch) {
    return i + charMatch[0].length;
  }
  return i;
}

function stripRustCommentsPreserveLines(source) {
  let out = "";
  let i = 0;
  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === "/" && next === "/") {
      while (i < source.length && source[i] !== "\n") {
        out += " ";
        i += 1;
      }
      continue;
    }
    if (ch === "/" && next === "*") {
      let depth = 1;
      out += "  ";
      i += 2;
      while (i < source.length && depth > 0) {
        if (source[i] === "/" && source[i + 1] === "*") {
          depth += 1;
          out += "  ";
          i += 2;
        } else if (source[i] === "*" && source[i + 1] === "/") {
          depth -= 1;
          out += "  ";
          i += 2;
        } else {
          out += source[i] === "\n" ? "\n" : " ";
          i += 1;
        }
      }
      continue;
    }
    const litEnd = skipRustLiteral(source, i);
    if (litEnd > i) {
      out += source.slice(i, litEnd);
      i = litEnd;
      continue;
    }
    out += ch;
    i += 1;
  }
  return out;
}

function stripCfgTestBlocksPreserveLines(source) {
  let out = source;
  const cfgTest = /#\[cfg\(test\)\]/g;
  let match;
  while ((match = cfgTest.exec(out)) !== null) {
    const start = match.index;
    let pos = cfgTest.lastIndex;
    let end = pos;
    while (pos < out.length) {
      const litEnd = skipRustLiteral(out, pos);
      if (litEnd > pos) {
        pos = litEnd;
        continue;
      }
      if (out[pos] === ";") {
        end = pos + 1;
        break;
      }
      if (out[pos] === "{") {
        let depth = 1;
        pos += 1;
        while (pos < out.length && depth > 0) {
          const innerLitEnd = skipRustLiteral(out, pos);
          if (innerLitEnd > pos) {
            pos = innerLitEnd;
            continue;
          }
          if (out[pos] === "{") depth += 1;
          else if (out[pos] === "}") depth -= 1;
          pos += 1;
        }
        end = pos;
        break;
      }
      pos += 1;
    }
    const blanked = out.slice(start, end).replace(/[^\n]/g, " ");
    out = out.slice(0, start) + blanked + out.slice(end);
    cfgTest.lastIndex = end;
  }
  return out;
}

function findRustFormatInvocations(source) {
  const results = [];
  const macroPattern = /\b(?:format|write|writeln)\s*!\s*([([{])/g;
  const closers = { "(": ")", "[": "]", "{": "}" };
  let match;
  while ((match = macroPattern.exec(source)) !== null) {
    const open = match[1];
    const close = closers[open];
    let depth = 1;
    let i = macroPattern.lastIndex;
    while (i < source.length && depth > 0) {
      const litEnd = skipRustLiteral(source, i);
      if (litEnd > i) {
        i = litEnd;
        continue;
      }
      if (source[i] === open) depth += 1;
      else if (source[i] === close) depth -= 1;
      i += 1;
    }
    const line = source.slice(0, match.index).split("\n").length;
    results.push({ line, body: source.slice(match.index, i) });
  }
  return results;
}

const rustCoreSrcFiles = walkFiles(join(ROOT, "crates/codelab-core/src")).map((file) =>
  relative(ROOT, file).replaceAll("\\", "/")
);
for (const rel of rustCoreSrcFiles) {
  if (!rel.endsWith(".rs") || rel === "crates/codelab-core/src/error.rs") continue;
  const cleaned = stripCfgTestBlocksPreserveLines(
    stripRustCommentsPreserveLines(readText(rel))
  );
  for (const { line, body } of findRustFormatInvocations(cleaned)) {
    const hasDebugSpec = /\{[^"{}]*:#?\?\}/.test(body);
    const referencesErrorCode =
      /\bErrorCode::/.test(body) ||
      /\.(?:error_)?code\b(?!\s*\()/.test(body) ||
      /\{\s*(?:err|error)_code\s*:#?\?\}/.test(body);
    if (hasDebugSpec && referencesErrorCode) {
      fail(
        "rust-no-debug-error-code",
        `${rel}:${line} Debug-formats an ErrorCode into a string; pass typed DomainError to UI or serialize via serde.`
      );
    }
  }
}

// 3f. Cross-seam Rust <-> i18n wire-token parity (stores, pack.rs reasonCodes, CheckDiff tokens, managed LSP).
const rustModelSrc = stripCfgTestBlocksPreserveLines(
  stripRustCommentsPreserveLines(readText("crates/codelab-core/src/model.rs"))
);
const rustStoreTokens = new Set(
  extractRustEnumVariants(rustModelSrc, "StoreKind").map(pascalToCamel)
);
for (const rel of rustCoreSrcFiles) {
  if (!rel.endsWith(".rs")) continue;
  const cleaned = stripCfgTestBlocksPreserveLines(
    stripRustCommentsPreserveLines(readText(rel))
  );
  for (const match of cleaned.matchAll(/\.with_detail\(\s*"store"\s*,\s*"([^"]+)"\s*\)/g)) {
    rustStoreTokens.add(match[1]);
  }
}
assertSameSet(
  "i18n-store-token-parity",
  "store detail token",
  "Rust",
  [...rustStoreTokens],
  `${zhPath} stores`,
  getSubMapKeys(zhLeaves, "stores")
);

const rustPackSrc = stripCfgTestBlocksPreserveLines(
  stripRustCommentsPreserveLines(readText("crates/codelab-core/src/course/pack.rs"))
);
const rustPackReasonCodes = new Set();
for (const pattern of [
  /\.with_detail\(\s*"reasonCode"\s*,\s*"([A-Z][A-Z0-9_]+)"\s*\)/g,
  /\b(?:manifest_field_error|check_field_error)\(\s*"([A-Z][A-Z0-9_]+)"/g,
  /\bread_pack_bytes\([\s\S]*?"([A-Z][A-Z0-9_]+)"\s*,?\s*\)/g,
]) {
  for (const match of rustPackSrc.matchAll(pattern)) {
    rustPackReasonCodes.add(match[1]);
  }
}
const jsonDiagnosticBlock = /fn\s+json_diagnostic\b[\s\S]*?\n\}/.exec(rustPackSrc);
if (jsonDiagnosticBlock) {
  for (const match of jsonDiagnosticBlock[0].matchAll(/"([A-Z][A-Z0-9_]+)"/g)) {
    rustPackReasonCodes.add(match[1]);
  }
}
if (rustPackReasonCodes.size === 0) {
  fail("i18n-diagnostic-reason-parity", "Failed to extract any pack.rs reasonCode tokens.");
}
assertSameSet(
  "i18n-diagnostic-reason-parity",
  "pack.rs reasonCode",
  "crates/codelab-core/src/course/pack.rs",
  [...rustPackReasonCodes],
  `${zhPath} coursePack.diagnosticReasons`,
  getSubMapKeys(zhLeaves, "coursePack.diagnosticReasons")
);

const rustDiffLabels = new Set();
const rustDiffValues = new Set();
for (const rel of rustCoreSrcFiles) {
  if (!rel.startsWith("crates/codelab-core/src/execution/verification/") || !rel.endsWith(".rs")) {
    continue;
  }
  const cleaned = stripCfgTestBlocksPreserveLines(
    stripRustCommentsPreserveLines(readText(rel))
  );
  for (const match of cleaned.matchAll(
    /CheckDiff\s*\{[\s\S]*?\blabel:\s*"([A-Za-z][A-Za-z0-9_]*)"\s*\.into\(\)/g
  )) {
    rustDiffLabels.add(match[1]);
  }
  for (const match of cleaned.matchAll(/\bcompare\(\s*"([A-Za-z][A-Za-z0-9_]*)"\s*,/g)) {
    rustDiffLabels.add(match[1]);
  }
  for (const match of cleaned.matchAll(/\bconst\s+REPORT_LABEL\s*:\s*&str\s*=\s*"([A-Za-z][A-Za-z0-9_]*)"/g)) {
    rustDiffLabels.add(match[1]);
  }
  for (const match of cleaned.matchAll(
    /\bapply_suite_report\(\s*[^,]+,\s*[^,]+,\s*"([A-Za-z][A-Za-z0-9_]*)"/g
  )) {
    rustDiffLabels.add(match[1]);
  }
  for (const match of cleaned.matchAll(
    /CheckDiff\s*\{[\s\S]*?\bexpected:\s*"([A-Za-z][A-Za-z0-9_]*)"\s*\.into\(\)/g
  )) {
    rustDiffValues.add(match[1]);
  }
  const reqProblemBlock = /fn\s+required_case_problem\b[\s\S]*?\n {4}\}/.exec(cleaned);
  if (reqProblemBlock) {
    for (const match of reqProblemBlock[0].matchAll(/(?:Some|then_some)\(\s*"([A-Za-z][A-Za-z0-9_]*)"\s*\)/g)) {
      rustDiffValues.add(match[1]);
    }
  }
}
if (rustDiffLabels.size === 0) {
  fail("i18n-check-diff-label-parity", "Failed to extract any CheckDiff wire label tokens.");
}
assertSameSet(
  "i18n-check-diff-label-parity",
  "CheckDiff wire label",
  "Rust verification",
  [...rustDiffLabels],
  `${zhPath} verification.diffLabels`,
  getSubMapKeys(zhLeaves, "verification.diffLabels")
);
if (rustDiffValues.size === 0) {
  fail("i18n-check-diff-value-parity", "Failed to extract any CheckDiff wire status tokens.");
}
assertSameSet(
  "i18n-check-diff-value-parity",
  "CheckDiff wire status token",
  "Rust verification",
  [...rustDiffValues],
  `${zhPath} verification.diffValues`,
  getSubMapKeys(zhLeaves, "verification.diffValues")
);

const rustRuntimeSrc = stripCfgTestBlocksPreserveLines(
  stripRustCommentsPreserveLines(readText("crates/codelab-core/src/runtime/mod.rs"))
);
if (/value:\s*Some\(\s*"managed"\.into\(\)\s*\)/.test(rustRuntimeSrc)) {
  if (!zhLeaves.get("runtime.managedTag") || !enLeaves.get("runtime.managedTag")) {
    fail(
      "i18n-managed-lsp-parity",
      'Rust runtime emits ToolCheck.value = "managed", so runtime.managedTag must exist in both locales.'
    );
  }
}

// 3g. Zero CJK in en-US.ts and all production src/ outside zh-CN.ts (allowlisting only the "简体中文" autonym).
const CJK_PATTERN = /[\u3400-\u4dbf\u4e00-\u9fff\uf900-\ufaff\u3001-\u303f\uff01-\uff5e]/;
const LOCALE_AUTONYM_ALLOWLIST = new Set([
  "src/components/EditorSettingsPanel.tsx",
]);

for (const rel of sourceFiles) {
  if (!rel.endsWith(".ts") && !rel.endsWith(".tsx")) continue;
  if (rel.startsWith("src/__tests__/") || rel === zhPath) continue;
  const sf = parseTypeScript(rel);
  function checkCjk(node) {
    let text = null;
    if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
      text = node.text;
    } else if (ts.isJsxText(node)) {
      text = node.getText(sf);
    }
    if (text !== null && CJK_PATTERN.test(text)) {
      const allowedAutonym = text.trim() === "简体中文" && LOCALE_AUTONYM_ALLOWLIST.has(rel);
      if (!allowedAutonym) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        fail(
          "i18n-no-cjk-outside-zh",
          `${rel}:${line + 1} contains CJK text ${JSON.stringify(text.trim())} outside ${zhPath}.`
        );
      }
    }
    ts.forEachChild(node, checkCjk);
  }
  checkCjk(sf);
}

// 3h. AST guard against hardcoded natural-language JSX text and UI attributes in production src/.
const UI_TEXT_ATTRIBUTES = new Set(["aria-label", "title", "placeholder", "alt"]);
const JSX_TEXT_ALLOWLIST = new Set([
  "ms",
  "tok",
  "ACP ·",
  "Esc",
  "⌘K",
  "⌘/Ctrl + K",
  "⌘/Ctrl + B",
  "⌘/Ctrl + S",
  "⌘/Ctrl + Enter",
  "Alt",
  "Shift",
  "N",
]);

function isInsideCodePreviewElement(node, sf) {
  let current = node.parent;
  while (current) {
    if (ts.isJsxElement(current)) {
      const tag = current.openingElement.tagName.getText(sf);
      if (tag === "pre") {
        const hasPreviewClass = current.openingElement.attributes.properties.some(
          (attr) =>
            ts.isJsxAttribute(attr) &&
            attr.name.getText(sf) === "className" &&
            attr.initializer &&
            ts.isStringLiteral(attr.initializer) &&
            attr.initializer.text.split(/\s+/).includes("code-preview")
        );
        if (hasPreviewClass) return true;
      }
    }
    current = current.parent;
  }
  return false;
}

function collectHardcodedStringLiterals(expr, out = []) {
  if (!expr) return out;
  if (ts.isStringLiteralLike(expr)) {
    out.push(expr);
  } else if (ts.isTemplateExpression(expr)) {
    out.push(expr.head);
    for (const span of expr.templateSpans) {
      out.push(span.literal);
    }
  } else if (ts.isParenthesizedExpression(expr)) {
    collectHardcodedStringLiterals(expr.expression, out);
  } else if (ts.isConditionalExpression(expr)) {
    collectHardcodedStringLiterals(expr.whenTrue, out);
    collectHardcodedStringLiterals(expr.whenFalse, out);
  } else if (ts.isBinaryExpression(expr) && (
    expr.operatorToken.kind === ts.SyntaxKind.BarBarToken ||
    expr.operatorToken.kind === ts.SyntaxKind.QuestionQuestionToken ||
    expr.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken
  )) {
    collectHardcodedStringLiterals(expr.left, out);
    collectHardcodedStringLiterals(expr.right, out);
  }
  return out;
}

for (const rel of sourceFiles) {
  if (!rel.endsWith(".tsx") || rel.startsWith("src/__tests__/")) continue;
  const sf = parseTypeScript(rel);
  function checkJsx(node) {
    if (
      (ts.isJsxOpeningElement(node) || ts.isJsxSelfClosingElement(node)) &&
      node.tagName.getText(sf) === "select"
    ) {
      const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
      fail(
        "no-native-select-jsx",
        `${rel}:${line + 1} renders native <select>; use the custom accessible <Select> component.`
      );
    }
    if (ts.isJsxText(node)) {
      const trimmed = node.getText(sf).replace(/\s+/g, " ").trim();
      if (
        trimmed &&
        /[A-Za-z\u3400-\u9fff]/.test(trimmed) &&
        !JSX_TEXT_ALLOWLIST.has(trimmed)
      ) {
        const { line } = sf.getLineAndCharacterOfPosition(node.getStart(sf));
        fail(
          "i18n-no-hardcoded-jsx-text",
          `${rel}:${line + 1} renders hardcoded JSX text ${JSON.stringify(trimmed)}; route UI prose through src/i18n/.`
        );
      }
    } else if (
      ts.isJsxExpression(node) &&
      node.expression &&
      node.parent &&
      (ts.isJsxElement(node.parent) || ts.isJsxFragment(node.parent)) &&
      !isInsideCodePreviewElement(node, sf)
    ) {
      for (const lit of collectHardcodedStringLiterals(node.expression)) {
        const trimmed = lit.text.replace(/\s+/g, " ").trim();
        if (
          trimmed &&
          /[A-Za-z\u3400-\u9fff]{2,}/.test(trimmed) &&
          !JSX_TEXT_ALLOWLIST.has(trimmed)
        ) {
          const { line } = sf.getLineAndCharacterOfPosition(lit.getStart(sf));
          fail(
            "i18n-no-hardcoded-jsx-text",
            `${rel}:${line + 1} renders hardcoded JSX string expression ${JSON.stringify(trimmed)}; route UI prose through src/i18n/.`
          );
        }
      }
    } else if (ts.isJsxAttribute(node)) {
      const attrName = node.name.getText(sf);
      if (UI_TEXT_ATTRIBUTES.has(attrName) && node.initializer) {
        const literals = ts.isStringLiteral(node.initializer)
          ? [node.initializer]
          : ts.isJsxExpression(node.initializer)
            ? collectHardcodedStringLiterals(node.initializer.expression)
            : [];
        for (const lit of literals) {
          const trimmed = lit.text.replace(/\s+/g, " ").trim();
          if (
            trimmed &&
            /[A-Za-z\u3400-\u9fff]/.test(trimmed) &&
            !JSX_TEXT_ALLOWLIST.has(trimmed)
          ) {
            const { line } = sf.getLineAndCharacterOfPosition(lit.getStart(sf));
            fail(
              "i18n-no-hardcoded-jsx-attr",
              `${rel}:${line + 1} sets hardcoded ${attrName}=${JSON.stringify(trimmed)}; route UI attributes through src/i18n/.`
            );
          }
        }
      }
    }
    ts.forEachChild(node, checkJsx);
  }
  checkJsx(sf);
}

// 3i. zh-CN mixed-English regression guard: reject banned bilingual suffixes, English glossary nouns,
// and unallowlisted Latin prose tokens in src/i18n/zh-CN.ts.
const ZH_MIXED_SKIP_KEYS = new Set([
  "importModal.pathPlaceholderMarkdown",
  "importModal.pathPlaceholderPack",
  "coursePack.gitUrlPlaceholder",
  "tutor.commandPlaceholder",
  "settings.privacy.metricsPathLabel",
]);
const ZH_MIXED_SKIP_PREFIXES = [
  "runtime.toolNames.",
];
const ZH_MIXED_SKIP_SUFFIXES = [
  ".installCommand",
  ".loginCommand",
];

const ZH_BANNED_TERMS = [
  /\bWorkspace\b/,
  /\bTrial\s+Workspace\b/,
  /\bCourse(?:\s+Pack)?\b/,
  /\bExercise\b/,
  /\bChapter\b/,
  /\bStarter\b/,
  /\bReference\s+Solution\b/,
  /\bCommand\s+Block\b/,
  /\bManaged\s+(?:Runtime|Daemon)\b/,
  /\bTest\s+Suite\b/,
  /\bSelf-Check\b/,
  /\bTrust\s+State\b/,
  /\bTutor\s+Session\b/,
  /\bContext\s+Snapshot\b/,
  /\bPermission\s+Policy\b/,
  /\b(?:Light|Dark|Neutral|Violet|Blue|Green|Amber|Orange|Coral|Rose)\b/,
  /\b(?:daemon|oneshot|Custom|Overview)\b/,
  /\blanguage\s+server\b/i,
  /\binput\s+tokens?\b/i,
  /\btokens?\b/i,
  /[（(](?:settings|recents|trust)[)）]/,
];

const ZH_ALLOWED_LATIN_PHRASES = [
  "Git for Windows",
  "JUnit 5 Console Launcher JAR",
  "Claude Agent ACP",
  "Claude Code",
  "Gemini CLI",
  "Codex ACP",
  "Codex CLI",
  "Eclipse JDT",
  "CodeLab Studio",
  "claude auth login",
  "codex login",
  "gemini --acp",
  "opencode acp",
  "@agentclientprotocol/claude-agent-acp",
  "@agentclientprotocol/codex-acp",
  "claude-agent-acp",
  "codex-acp",
  "bash/sh/zsh",
  "net/http",
  "JS/TS",
  "JS·TS",
  "JSON-RPC",
  "UTF-8",
  "Shift+Enter",
  "⌘/Ctrl + B",
  "codelab.json",
  ".codelab-checks.json",
  ".codelab/",
  ".env",
  "*secret*",
  "*key*",
  ".md",
  ".java",
];

const ZH_ALLOWED_LATIN_TOKENS = new Set([
  "Go",
  "GoFrame",
  "TypeScript",
  "JS",
  "TS",
  "Python",
  "Java",
  "Temurin",
  "JDK",
  "JUnit",
  "uv",
  "pytest",
  "Git",
  "Windows",
  "OpenCode",
  "Pyright",
  "gopls",
  "Agent",
  "ACP",
  "LSP",
  "IDE",
  "AI",
  "CLI",
  "PATH",
  "URL",
  "HTTP",
  "HTML",
  "JSON",
  "Markdown",
  "Diff",
  "Schema",
  "ID",
  "stdio",
  "initialize",
  "H2",
  "bash",
  "sh",
  "javac",
  "java",
  "gemini",
  "opencode",
  "CODELAB_JUNIT_JAR",
  "Enter",
  "ms",
  "tok",
  "MB",
  "px",
  "k",
]);

function isSkippedZhKey(key) {
  return (
    ZH_MIXED_SKIP_KEYS.has(key) ||
    ZH_MIXED_SKIP_PREFIXES.some((prefix) => key.startsWith(prefix)) ||
    ZH_MIXED_SKIP_SUFFIXES.some((suffix) => key.endsWith(suffix))
  );
}

for (const [key, value] of zhLeaves) {
  if (typeof value !== "string" || isSkippedZhKey(key)) continue;
  const withoutPlaceholders = value.replace(/\{\w+\}/g, "");
  for (const banned of ZH_BANNED_TERMS) {
    if (banned.test(withoutPlaceholders)) {
      fail(
        "i18n-zh-no-mixed-english",
        `${zhPath} "${key}" contains banned English term matching ${banned}: ${JSON.stringify(value)}`
      );
    }
  }
  let stripped = withoutPlaceholders;
  for (const phrase of ZH_ALLOWED_LATIN_PHRASES) {
    stripped = stripped.replaceAll(phrase, " ");
  }
  for (const match of stripped.matchAll(/[A-Za-z][A-Za-z0-9_-]*/g)) {
    const token = match[0];
    if (!ZH_ALLOWED_LATIN_TOKENS.has(token)) {
      fail(
        "i18n-zh-no-mixed-english",
        `${zhPath} "${key}" contains unallowlisted English word "${token}" in ${JSON.stringify(value)}. Use natural Chinese or add a justified technical proper noun to ZH_ALLOWED_LATIN_TOKENS.`
      );
    }
  }
}

// 3j. Built-in Course Pack bilingual parity & zero-CJK in en-US guard.
const builtinCoursesDir = join(ROOT, "builtin-courses");
const builtinPackNames = readdirSync(builtinCoursesDir).filter((entry) =>
  statSync(join(builtinCoursesDir, entry)).isDirectory()
);

function collectJsonStrings(value, pathPrefix = "", out = []) {
  if (typeof value === "string") {
    out.push({ path: pathPrefix, text: value });
  } else if (Array.isArray(value)) {
    value.forEach((item, index) => collectJsonStrings(item, `${pathPrefix}[${index}]`, out));
  } else if (value && typeof value === "object") {
    for (const [k, v] of Object.entries(value)) {
      collectJsonStrings(v, pathPrefix ? `${pathPrefix}.${k}` : k, out);
    }
  }
  return out;
}

function extractH2Anchors(markdown, relPath) {
  const anchors = [];
  let inFence = false;
  for (const [idx, rawLine] of markdown.split(/\r?\n/).entries()) {
    const trimmed = rawLine.trim();
    if (/^`{3,}/.test(trimmed)) {
      inFence = !inFence;
      continue;
    }
    if (inFence) continue;
    if (/^##\s+/.test(trimmed)) {
      const match = /\{#([A-Za-z0-9][A-Za-z0-9._-]*)\}\s*$/.exec(trimmed);
      if (!match) {
        fail(
          "builtin-pack-anchor-parity",
          `${relPath}:${idx + 1} H2 heading lacks an explicit ASCII {#anchor}: ${JSON.stringify(trimmed)}`
        );
      } else {
        anchors.push(match[1]);
      }
    }
  }
  return anchors;
}

for (const packName of builtinPackNames) {
  const packPrefix = `builtin-courses/${packName}`;
  const manifestRel = `${packPrefix}/codelab.json`;
  const checksRel = `${packPrefix}/.codelab-checks.json`;
  const zhReadmeRel = `${packPrefix}/README.md`;
  const enReadmeRel = `${packPrefix}/README.en-US.md`;

  const manifest = JSON.parse(readText(manifestRel));
  const enManifest = manifest?.translations?.["en-US"];
  if (!enManifest || typeof enManifest !== "object") {
    fail("builtin-pack-i18n", `${manifestRel} is missing translations["en-US"].`);
  } else {
    for (const { path: fieldPath, text } of collectJsonStrings(enManifest, 'translations["en-US"]')) {
      if (CJK_PATTERN.test(text)) {
        fail("builtin-pack-no-cjk-en", `${manifestRel} ${fieldPath} contains CJK text: ${JSON.stringify(text)}`);
      }
    }
    if (!enManifest.title?.trim() || !enManifest.description?.trim()) {
      fail("builtin-pack-i18n", `${manifestRel} translations["en-US"] must provide non-empty title and description.`);
    }
    for (const chapter of manifest.chapters ?? []) {
      const enCh = enManifest.chapters?.[chapter.chapterId];
      if (!enCh?.title?.trim()) {
        fail("builtin-pack-i18n", `${manifestRel} translations["en-US"].chapters["${chapter.chapterId}"] is missing title.`);
      }
      if (chapter.guidance) {
        for (const key of ["objective", "instruction", "what", "why"]) {
          if (!enCh?.guidance?.[key]?.trim()) {
            fail("builtin-pack-i18n", `${manifestRel} translations["en-US"].chapters["${chapter.chapterId}"].guidance.${key} is missing.`);
          }
        }
        if (chapter.guidance.resultingBehavior?.trim() && !enCh?.guidance?.resultingBehavior?.trim()) {
          fail("builtin-pack-i18n", `${manifestRel} translations["en-US"].chapters["${chapter.chapterId}"].guidance.resultingBehavior is missing.`);
        }
      }
      for (const ce of chapter.changeExplanations ?? []) {
        const enCe = enCh?.changeExplanations?.[ce.id];
        for (const key of ["title", "what", "why", "resultingBehavior"]) {
          if (!enCe?.[key]?.trim()) {
            fail("builtin-pack-i18n", `${manifestRel} translations["en-US"].chapters["${chapter.chapterId}"].changeExplanations["${ce.id}"].${key} is missing.`);
          }
        }
      }
    }
  }

  const checks = JSON.parse(readText(checksRel));
  const enChecks = checks?.translations?.["en-US"]?.chapters;
  if (!enChecks || typeof enChecks !== "object") {
    fail("builtin-pack-i18n", `${checksRel} is missing translations["en-US"].chapters.`);
  } else {
    for (const { path: fieldPath, text } of collectJsonStrings(enChecks, 'translations["en-US"].chapters')) {
      if (CJK_PATTERN.test(text)) {
        fail("builtin-pack-no-cjk-en", `${checksRel} ${fieldPath} contains CJK text: ${JSON.stringify(text)}`);
      }
    }
    for (const ch of checks.chapters ?? []) {
      for (const c of ch.checks ?? []) {
        if (!enChecks?.[ch.chapterId]?.[c.id]?.trim()) {
          fail("builtin-pack-i18n", `${checksRel} translations["en-US"].chapters["${ch.chapterId}"]["${c.id}"] is missing.`);
        }
      }
    }
  }

  let enReadme = "";
  try {
    enReadme = readText(enReadmeRel);
  } catch {
    fail("builtin-pack-i18n", `${enReadmeRel} is missing.`);
  }
  if (enReadme) {
    if (CJK_PATTERN.test(enReadme)) {
      fail("builtin-pack-no-cjk-en", `${enReadmeRel} contains CJK text.`);
    }
    const zhAnchors = extractH2Anchors(readText(zhReadmeRel), zhReadmeRel);
    const enAnchors = extractH2Anchors(enReadme, enReadmeRel);
    if (JSON.stringify(zhAnchors) !== JSON.stringify(enAnchors)) {
      fail(
        "builtin-pack-anchor-parity",
        `${packPrefix} H2 anchor sequence differs between README.md (${zhAnchors.join(", ")}) and README.en-US.md (${enAnchors.join(", ")}).`
      );
    }
  }
}

// 4. Design token sync: src/styles/tokens.css <-> docs/design/tokens.css
const docTokens = readText("docs/design/tokens.css");
if (appTokens !== docTokens) {
  fail(
    "tokens-sync",
    "src/styles/tokens.css and docs/design/tokens.css have drifted; keep them identical."
  );
}

if (failures.length > 0) {
  console.error("Architecture & contract guard checks failed:\n");
  for (const item of failures) {
    console.error(`  - ${item}`);
  }
  process.exit(1);
}

console.log("Architecture, contract, i18n, and token guards passed.");
