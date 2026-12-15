import {
  TEAM_FORMULA_FIELDS,
  TEAM_LIMITS,
  type TeamFormulaField,
} from "@buffalo/schema";

import { counted } from "@/lib/counted";

// The small expression language a team's formula columns, filters and sorts
// are written in (docs/product.md, 12/14). A hand-written parser over a fixed
// list of fields, operators and functions: nothing here evaluates code, looks
// up a property by a name someone typed, or reaches anything but the row's
// measures. Pure, so tests hold every rule.
//
//   daysWorked / 28        pace >= 1        max(longestQuiet, 0)
//   if(quiet, 0, daysThisWeek)        sinceEvidence == null or sinceEvidence > 7

export class FormulaError extends Error {
  constructor(
    message: string,
    /** Where in the text it went wrong, counted from 0. */
    readonly at: number,
  ) {
    super(message);
    this.name = "FormulaError";
  }
}

export type FormulaValue = number | boolean | null;
export type FormulaType = "number" | "yes-no";
export type FormulaRow = Readonly<Record<TeamFormulaField, FormulaValue>>;

type Node =
  | { readonly t: "num"; readonly v: number }
  | { readonly t: "bool"; readonly v: boolean }
  | { readonly t: "null" }
  | { readonly t: "field"; readonly name: TeamFormulaField }
  | { readonly t: "neg" | "not"; readonly x: Node }
  | {
      readonly t: "bin";
      readonly op: BinaryOp;
      readonly a: Node;
      readonly b: Node;
    }
  | { readonly t: "call"; readonly fn: FunctionName; readonly args: Node[] };

type BinaryOp =
  | "+"
  | "-"
  | "*"
  | "/"
  | "%"
  | "=="
  | "!="
  | "<"
  | "<="
  | ">"
  | ">="
  | "and"
  | "or";

const BINARY_OPS: ReadonlySet<string> = new Set<BinaryOp>([
  "+",
  "-",
  "*",
  "/",
  "%",
  "==",
  "!=",
  "<",
  "<=",
  ">",
  ">=",
]);

function isBinaryOp(value: string): value is BinaryOp {
  return BINARY_OPS.has(value);
}

export function isNumber(value: FormulaValue | string): value is number {
  return typeof value === "number";
}

export function isYesNo(value: FormulaValue | string): value is boolean {
  return typeof value === "boolean";
}

/** A parsed formula: its tree and what it comes out as. */
export interface Formula {
  readonly source: string;
  readonly type: FormulaType;
  readonly node: Node;
}

/* Tokens */

type Token =
  | { readonly k: "num"; readonly v: number; readonly at: number }
  | { readonly k: "word"; readonly v: string; readonly at: number }
  | { readonly k: "op"; readonly v: string; readonly at: number }
  | { readonly k: "end"; readonly at: number };

const MAX_TOKENS = 120;
const MAX_DEPTH = 24;
const MAX_ARGS = 8;
const OPERATORS = [
  "==",
  "!=",
  "<=",
  ">=",
  "&&",
  "||",
  "+",
  "-",
  "*",
  "/",
  "%",
  "<",
  ">",
  "!",
  "(",
  ")",
  ",",
] as const;

function tokenize(source: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const char = source[i]!;
    if (char === " " || char === "\t") {
      i += 1;
      continue;
    }
    const number = /^\d+(?:\.\d+)?/u.exec(source.slice(i));
    if (number) {
      tokens.push({ k: "num", v: Number(number[0]), at: i });
      i += number[0].length;
    } else if (/[A-Za-z]/u.test(char)) {
      const word = /^[A-Za-z][A-Za-z0-9]*/u.exec(source.slice(i))![0];
      tokens.push({ k: "word", v: word, at: i });
      i += word.length;
    } else {
      const op = OPERATORS.find((candidate) => source.startsWith(candidate, i));
      if (!op) {
        throw new FormulaError(
          `"${char}" isn't part of a formula. Use numbers, the measures, + - * / %, comparisons, and, or, not and the listed functions`,
          i,
        );
      }
      tokens.push({ k: "op", v: op, at: i });
      i += op.length;
    }
    if (tokens.length > MAX_TOKENS) {
      throw new FormulaError("This formula is too long", i);
    }
  }
  tokens.push({ k: "end", at: source.length });
  return tokens;
}

/* Functions: a fixed list, looked up in a Map so no typed name reaches an object. */

type FunctionName =
  | "min"
  | "max"
  | "abs"
  | "round"
  | "floor"
  | "ceil"
  | "if"
  | "coalesce";

const FUNCTIONS: ReadonlyMap<
  string,
  { readonly name: FunctionName; readonly min: number; readonly max: number }
> = new Map(
  (
    [
      ["min", 1, MAX_ARGS],
      ["max", 1, MAX_ARGS],
      ["abs", 1, 1],
      ["round", 1, 2],
      ["floor", 1, 1],
      ["ceil", 1, 1],
      ["if", 3, 3],
      ["coalesce", 1, MAX_ARGS],
    ] as const
  ).map(([name, min, max]) => [name, { name, min, max }]),
);

const FIELDS: ReadonlySet<string> = new Set(Object.keys(TEAM_FORMULA_FIELDS));
/** The one field that is yes or no; every other measure is a number. */
const YES_NO_FIELDS: ReadonlySet<TeamFormulaField> = new Set(["quiet"]);

/* Parser: precedence climbing, lowest first. */

class Parser {
  private index = 0;
  private depth = 0;

  constructor(private readonly tokens: readonly Token[]) {}

  parse(): Node {
    const node = this.or();
    const next = this.peek();
    if (next.k !== "end") {
      throw new FormulaError(`Unexpected ${describe(next)}`, next.at);
    }
    return node;
  }

  private peek(): Token {
    return this.tokens[this.index]!;
  }

  private take(): Token {
    const token = this.tokens[this.index]!;
    this.index += 1;
    return token;
  }

  /** The operator just peeked at, which the caller already knows is binary. */
  private takeBinary(): BinaryOp {
    const token = this.take();
    if (token.k !== "op" || !isBinaryOp(token.v)) {
      throw new FormulaError(`Unexpected ${describe(token)}`, token.at);
    }
    return token.v;
  }

  private isOp(...values: string[]): boolean {
    const token = this.peek();
    return token.k === "op" && values.includes(token.v);
  }

  private isWord(...values: string[]): boolean {
    const token = this.peek();
    return token.k === "word" && values.includes(token.v.toLowerCase());
  }

  private nest<T>(at: number, read: () => T): T {
    this.depth += 1;
    if (this.depth > MAX_DEPTH) {
      throw new FormulaError("This formula nests too deeply", at);
    }
    try {
      return read();
    } finally {
      this.depth -= 1;
    }
  }

  private or(): Node {
    let node = this.and();
    while (this.isOp("||") || this.isWord("or")) {
      this.take();
      node = { t: "bin", op: "or", a: node, b: this.and() };
    }
    return node;
  }

  private and(): Node {
    let node = this.not();
    while (this.isOp("&&") || this.isWord("and")) {
      this.take();
      node = { t: "bin", op: "and", a: node, b: this.not() };
    }
    return node;
  }

  private not(): Node {
    if (this.isOp("!") || this.isWord("not")) {
      const at = this.take().at;
      return this.nest(at, () => ({ t: "not", x: this.not() }));
    }
    return this.compare();
  }

  private compare(): Node {
    const node = this.add();
    if (this.isOp("==", "!=", "<", "<=", ">", ">=")) {
      const op = this.takeBinary();
      const right = this.add();
      if (this.isOp("==", "!=", "<", "<=", ">", ">=")) {
        throw new FormulaError(
          "Compare two things at a time; join comparisons with and",
          this.peek().at,
        );
      }
      return { t: "bin", op, a: node, b: right };
    }
    return node;
  }

  private add(): Node {
    let node = this.multiply();
    while (this.isOp("+", "-")) {
      const op = this.takeBinary();
      node = { t: "bin", op, a: node, b: this.multiply() };
    }
    return node;
  }

  private multiply(): Node {
    let node = this.unary();
    while (this.isOp("*", "/", "%")) {
      const op = this.takeBinary();
      node = { t: "bin", op, a: node, b: this.unary() };
    }
    return node;
  }

  private unary(): Node {
    if (this.isOp("-")) {
      const at = this.take().at;
      return this.nest(at, () => ({ t: "neg", x: this.unary() }));
    }
    return this.primary();
  }

  private primary(): Node {
    const token = this.take();
    if (token.k === "num") {
      return { t: "num", v: token.v };
    }
    if (token.k === "op" && token.v === "(") {
      const node = this.nest(token.at, () => this.or());
      this.expect(")", "Close the bracket");
      return node;
    }
    if (token.k === "word") {
      const word = token.v;
      const lower = word.toLowerCase();
      if (lower === "true" || lower === "false") {
        return { t: "bool", v: lower === "true" };
      }
      if (lower === "null") {
        return { t: "null" };
      }
      const fn = FUNCTIONS.get(lower);
      if (fn && this.isOp("(")) {
        this.take();
        const args = this.nest(token.at, () => this.args());
        if (args.length < fn.min || args.length > fn.max) {
          throw new FormulaError(
            fn.min === fn.max
              ? `${fn.name} takes ${counted(fn.min, "value")}`
              : `${fn.name} takes ${fn.min} to ${fn.max} values`,
            token.at,
          );
        }
        return { t: "call", fn: fn.name, args };
      }
      if (FIELDS.has(word)) {
        return { t: "field", name: word as TeamFormulaField };
      }
      throw new FormulaError(
        `"${word.slice(0, 40)}" isn't a measure or a function. Measures: ${[...FIELDS].join(", ")}`,
        token.at,
      );
    }
    throw new FormulaError(
      token.k === "end"
        ? "The formula ends too early"
        : `Unexpected ${describe(token)}`,
      token.at,
    );
  }

  private args(): Node[] {
    const args: Node[] = [];
    if (this.isOp(")")) {
      this.take();
      return args;
    }
    for (;;) {
      args.push(this.or());
      if (args.length > MAX_ARGS) {
        throw new FormulaError("Too many values", this.peek().at);
      }
      if (this.isOp(",")) {
        this.take();
        continue;
      }
      this.expect(")", "Close the bracket");
      return args;
    }
  }

  private expect(op: string, message: string) {
    const token = this.take();
    if (token.k !== "op" || token.v !== op) {
      throw new FormulaError(message, token.at);
    }
  }
}

function describe(token: Token): string {
  return token.k === "end" ? "end" : `"${String(token.v)}"`;
}

/* Types: checked once, when a formula is saved, so a column never fails on a row. */

type Inferred = FormulaType | "null";

function typeOf(node: Node): Inferred {
  switch (node.t) {
    case "num":
      return "number";
    case "bool":
      return "yes-no";
    case "null":
      return "null";
    case "field":
      return YES_NO_FIELDS.has(node.name) ? "yes-no" : "number";
    case "neg":
      need(node.x, "number", "Only a number can be negative");
      return "number";
    case "not":
      need(node.x, "yes-no", "not takes yes or no");
      return "yes-no";
    case "bin":
      return binaryType(node.op, node.a, node.b);
    case "call":
      return callType(node.fn, node.args);
  }
}

function need(node: Node, type: FormulaType, message: string): void {
  const actual = typeOf(node);
  if (actual !== type && actual !== "null") {
    throw new FormulaError(message, 0);
  }
}

function binaryType(op: BinaryOp, a: Node, b: Node): Inferred {
  if (op === "and" || op === "or") {
    need(a, "yes-no", `${op} joins yes-or-no values`);
    need(b, "yes-no", `${op} joins yes-or-no values`);
    return "yes-no";
  }
  if (op === "==" || op === "!=") {
    const left = typeOf(a);
    const right = typeOf(b);
    if (left !== right && left !== "null" && right !== "null") {
      throw new FormulaError(
        "Compare a number with a number, or yes-no with yes-no",
        0,
      );
    }
    return "yes-no";
  }
  const message = ["<", "<=", ">", ">="].includes(op)
    ? `${op} compares numbers`
    : `${op} works on numbers`;
  need(a, "number", message);
  need(b, "number", message);
  return ["<", "<=", ">", ">="].includes(op) ? "yes-no" : "number";
}

function callType(fn: FunctionName, args: readonly Node[]): Inferred {
  if (fn === "if") {
    need(args[0]!, "yes-no", "if starts with something yes or no");
    return same(args.slice(1), "if gives the same kind of value both ways");
  }
  if (fn === "coalesce") {
    return same(args, "coalesce picks among the same kind of value");
  }
  for (const arg of args) {
    need(arg, "number", `${fn} works on numbers`);
  }
  return "number";
}

function same(args: readonly Node[], message: string): Inferred {
  const types = new Set(args.map(typeOf).filter((type) => type !== "null"));
  if (types.size > 1) {
    throw new FormulaError(message, 0);
  }
  return [...types][0] ?? "null";
}

/** Parse and check a formula, or throw a FormulaError that says what to fix. */
export function parseFormula(source: string): Formula {
  const text = source.trim();
  if (!text) {
    throw new FormulaError("Write a formula", 0);
  }
  if (text.length > TEAM_LIMITS.formula) {
    throw new FormulaError(
      `Keep a formula under ${TEAM_LIMITS.formula} characters`,
      TEAM_LIMITS.formula,
    );
  }
  const node = new Parser(tokenize(text)).parse();
  const type = typeOf(node);
  return { source: text, type: type === "null" ? "number" : type, node };
}

/* Evaluation: null in, null out; a number that isn't finite is null. */

function finite(value: number): number | null {
  return Number.isFinite(value) ? value : null;
}

function evaluate(node: Node, row: FormulaRow): FormulaValue {
  switch (node.t) {
    case "num":
    case "bool":
      return node.v;
    case "null":
      return null;
    case "field":
      // Own fields only: a row's prototype is never read.
      return Object.hasOwn(row, node.name) ? (row[node.name] ?? null) : null;
    case "neg": {
      const x = evaluate(node.x, row);
      return isNumber(x) ? finite(-x) : null;
    }
    case "not": {
      const x = evaluate(node.x, row);
      return isYesNo(x) ? !x : null;
    }
    case "bin":
      return binary(node.op, node.a, node.b, row);
    case "call":
      return call(node.fn, node.args, row);
  }
}

function binary(
  op: BinaryOp,
  aNode: Node,
  bNode: Node,
  row: FormulaRow,
): FormulaValue {
  const a = evaluate(aNode, row);
  // and/or read three ways: false wins an and, true wins an or, else unknown.
  if (op === "and" || op === "or") {
    const b = evaluate(bNode, row);
    const decisive = op === "or";
    if (a === decisive || b === decisive) {
      return decisive;
    }
    return a === null || b === null ? null : !decisive;
  }
  const b = evaluate(bNode, row);
  if (op === "==") {
    return a === b;
  }
  if (op === "!=") {
    return a !== b;
  }
  if (!isNumber(a) || !isNumber(b)) {
    return null;
  }
  switch (op) {
    case "+":
      return finite(a + b);
    case "-":
      return finite(a - b);
    case "*":
      return finite(a * b);
    case "/":
      return b === 0 ? null : finite(a / b);
    case "%":
      return b === 0 ? null : finite(a % b);
    case "<":
      return a < b;
    case "<=":
      return a <= b;
    case ">":
      return a > b;
    default:
      return a >= b;
  }
}

function call(
  fn: FunctionName,
  args: readonly Node[],
  row: FormulaRow,
): FormulaValue {
  if (fn === "if") {
    const condition = evaluate(args[0]!, row);
    if (condition === null) {
      return null;
    }
    return evaluate(condition ? args[1]! : args[2]!, row);
  }
  if (fn === "coalesce") {
    for (const arg of args) {
      const value = evaluate(arg, row);
      if (value !== null) {
        return value;
      }
    }
    return null;
  }
  const values = args.map((arg) => evaluate(arg, row));
  if (!values.every(isNumber)) {
    return null;
  }
  switch (fn) {
    case "min":
      return Math.min(...values);
    case "max":
      return Math.max(...values);
    case "abs":
      return Math.abs(values[0]!);
    case "floor":
      return Math.floor(values[0]!);
    case "ceil":
      return Math.ceil(values[0]!);
    default: {
      const digits = Math.max(0, Math.min(6, Math.trunc(values[1] ?? 0)));
      const scale = 10 ** digits;
      return finite(Math.round(values[0]! * scale) / scale);
    }
  }
}

/** A formula's value on one row. Never throws: a missing measure is null. */
export function evaluateFormula(
  formula: Formula,
  row: FormulaRow,
): FormulaValue {
  return evaluate(formula.node, row);
}
