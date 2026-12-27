import { createRequire } from "node:module";

// Finds writes to a project's evidence (its events, the latest of each,
// its sources and source facts)
// that skip projectRecord/evidenceStore.ts, whose writer replaces the
// project's mark in the same commit. It follows references through a file's
// own variables, helpers, callbacks and snapshots. A reference handed in from another
// file is the test database's to catch (apps/web/src/test/firestoreFixture.ts).

const ts = createRequire(new URL("../apps/web/package.json", import.meta.url))(
  "typescript",
);

const NAMES = new Set([
  "recordEvents",
  "recordLatest",
  "recordSources",
  "recordFacts",
]);
const KEYS = new Set(["events", "latest", "sources"]);
const WRITES = new Set([
  "set",
  "create",
  "update",
  "delete",
  "add",
  "recursiveDelete",
]);
/** The one reference evidenceStore.ts hands out, for reading. */
const FACTS_READ = "sourceFactsOf";
/** Members of a reference, query or snapshot that still lead to its documents. */
const LEADS_ON = new Set(["ref", "docs", "parent"]);
/** Calls on one of those that hand back something else. */
const DATA_CALLS = new Set(["data", "count", "forEach", "some", "every"]);
const MAPS = new Set(["map", "flatMap"]);

function namesEvidence(node) {
  const constant = ts.isIdentifier(node) && declarationOf(node)?.declaration;
  if (constant && ts.isVariableDeclaration(constant) && constant.initializer)
    return (
      !ts.isIdentifier(constant.initializer) &&
      namesEvidence(constant.initializer)
    );
  return (
    (ts.isStringLiteralLike(node) && NAMES.has(node.text)) ||
    (ts.isPropertyAccessExpression(node) &&
      node.expression.getText() === "RECORD_COLLECTIONS" &&
      KEYS.has(node.name.text))
  );
}

/** The variable or parameter a name stands for, nearest scope first. */
function declarationOf(identifier) {
  const name = identifier.text;
  let found;
  const bind = (binding, declaration, path = []) => {
    if (ts.isIdentifier(binding)) {
      if (binding.text === name) found = { declaration, path };
      return;
    }
    binding.elements.forEach((element, index) => {
      if (ts.isOmittedExpression(element)) return;
      bind(element.name, declaration, [...path, index]);
    });
  };
  for (let scope = identifier.parent; scope && !found; scope = scope.parent) {
    const lists = [
      ...(scope.statements ?? [])
        .filter(ts.isVariableStatement)
        .map((statement) => statement.declarationList),
      ...(scope.initializer && ts.isVariableDeclarationList(scope.initializer)
        ? [scope.initializer]
        : []),
    ];
    for (const statement of scope.statements ?? [])
      if (ts.isFunctionDeclaration(statement) && statement.name?.text === name)
        found = { declaration: statement, path: [] };
    for (const list of lists)
      for (const declaration of list.declarations)
        bind(declaration.name, declaration);
    if (ts.isFunctionLike(scope))
      for (const parameter of scope.parameters) bind(parameter.name, parameter);
  }
  return found;
}

/** What a callback or helper hands back. */
function returnsOf(callback) {
  if (!ts.isBlock(callback.body)) return [callback.body];
  const returned = [];
  const visit = (node) => {
    if (ts.isReturnStatement(node) && node.expression)
      returned.push(node.expression);
    if (!ts.isFunctionLike(node)) ts.forEachChild(node, visit);
  };
  visit(callback.body);
  return returned;
}

const isCallback = (node) =>
  ts.isArrowFunction(node) || ts.isFunctionExpression(node);

/** The function in this file that a call by name runs. */
function helperOf(call) {
  if (!ts.isIdentifier(call.expression)) return null;
  const declaration = declarationOf(call.expression)?.declaration;
  if (!declaration) return null;
  if (ts.isFunctionDeclaration(declaration)) return declaration;
  const value = declaration.initializer;
  return value && isCallback(value) ? value : null;
}

/** Whether a value is a reference to evidence, or leads to one. */
function leadsToEvidence(node, seen = new Set()) {
  if (!node || seen.has(node)) return false;
  seen.add(node);
  const leads = (other) => leadsToEvidence(other, seen);
  if (ts.isIdentifier(node)) {
    const found = declarationOf(node);
    if (!found) return false;
    const { declaration, path } = found;
    if (ts.isParameter(declaration)) {
      const callback = declaration.parent;
      const call = callback.parent;
      return (
        callback.parameters[0] === declaration &&
        ts.isCallExpression(call) &&
        ts.isPropertyAccessExpression(call.expression) &&
        leads(call.expression.expression)
      );
    }
    const loop = declaration.parent.parent;
    if (ts.isForOfStatement(loop)) return leads(loop.expression);
    // `const [a, b] = await Promise.all([x, y])`: a is x alone.
    let value = declaration.initializer;
    for (const index of path) {
      while (
        value &&
        (ts.isAwaitExpression(value) || ts.isParenthesizedExpression(value))
      )
        value = value.expression;
      if (
        value &&
        ts.isCallExpression(value) &&
        value.expression.getText() === "Promise.all"
      )
        value = value.arguments[0];
      if (!value || !ts.isArrayLiteralExpression(value)) break;
      value = value.elements[index];
    }
    return leads(value);
  }
  if (ts.isPropertyAccessExpression(node))
    return LEADS_ON.has(node.name.text) && leads(node.expression);
  if (ts.isElementAccessExpression(node)) return leads(node.expression);
  if (ts.isConditionalExpression(node))
    return leads(node.whenTrue) || leads(node.whenFalse);
  if (ts.isBinaryExpression(node)) return leads(node.left) || leads(node.right);
  if (ts.isArrayLiteralExpression(node)) return node.elements.some(leads);
  if (ts.isCallExpression(node)) {
    if (node.arguments.some(namesEvidence)) return true;
    if (node.expression.getText() === FACTS_READ) return true;
    const helper = helperOf(node);
    if (helper?.body && returnsOf(helper).some(leads)) return true;
    const callback = node.arguments.find(isCallback);
    const on = ts.isPropertyAccessExpression(node.expression)
      ? node.expression
      : null;
    if (on && MAPS.has(on.name.text))
      return Boolean(callback) && returnsOf(callback).some(leads);
    // `doc.get("field")` is a value; `query.get()` is a snapshot.
    const readsField = on?.name.text === "get" && node.arguments.length > 0;
    if (
      on &&
      !DATA_CALLS.has(on.name.text) &&
      !readsField &&
      leads(on.expression)
    )
      return true;
    return (
      Boolean(on) &&
      ["get", "getAll", "all"].includes(on.name.text) &&
      node.arguments.some(leads)
    );
  }
  // await x, x!, (x), ...x, x as T
  return "expression" in node && !ts.isFunctionLike(node)
    ? leads(node.expression)
    : false;
}

/** Line numbers in a source file that write evidence themselves. */
export function evidenceWrites(path, source) {
  if (
    ![...NAMES].some((name) => source.includes(name)) &&
    !source.includes("RECORD_COLLECTIONS") &&
    !source.includes(FACTS_READ)
  )
    return [];
  const file = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  const lines = [];
  const visit = (node) => {
    if (
      ts.isCallExpression(node) &&
      ts.isPropertyAccessExpression(node.expression) &&
      WRITES.has(node.expression.name.text) &&
      (leadsToEvidence(node.arguments[0]) ||
        leadsToEvidence(node.expression.expression))
    )
      lines.push(file.getLineAndCharacterOfPosition(node.getStart()).line + 1);
    ts.forEachChild(node, visit);
  };
  visit(file);
  return lines;
}
