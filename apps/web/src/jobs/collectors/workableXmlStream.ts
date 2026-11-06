import { CollectorError } from "@/lib/http/collectionTransport";

/** Strict, bounded parser for Workable's attribute-free source/job XML dialect.
 * CDATA is lexed before tags, so embedded markup never changes structure.
 * Unsupported XML constructs fail closed rather than certifying an inventory.
 */
export class WorkableXmlStream {
  private buffer = "";
  private stack: string[] = [];
  private row: Record<string, string> = {};
  private fieldText = "";
  private rowChars = 0;
  private declaration = false;
  private opened = false;
  private closed = false;
  rows = 0;
  constructor(
    private readonly onRow: (row: Record<string, string>) => void,
    private readonly maxFragmentChars = 2_000_000,
  ) {}

  private fail(): never {
    throw new CollectorError(
      "Malformed, unsupported or oversized Workable XML fragment",
      "invalid_response",
    );
  }

  private content(value: string, cdata = false) {
    if (
      !cdata &&
      /&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);)/.test(value)
    ) {
      this.fail();
    }
    if (
      [...value].some((character) => {
        const code = character.codePointAt(0)!;
        return (
          (code < 32 && ![9, 10, 13].includes(code)) ||
          code === 65534 ||
          code === 65535
        );
      }) ||
      (!cdata && value.includes("]]>"))
    ) {
      this.fail();
    }
    const decoded = cdata
      ? value
      : value.replace(
          /&(?:amp|lt|gt|quot|apos|#\d+|#x[\da-fA-F]+);/g,
          (entity) => {
            const named = new Map<string, string>(
              Object.entries({
                "&amp;": "&",
                "&lt;": "<",
                "&gt;": ">",
                "&quot;": '"',
                "&apos;": "'",
              }),
            );
            if (named.has(entity)) {
              return named.get(entity)!;
            }
            const number = entity.startsWith("&#x")
              ? parseInt(entity.slice(3, -1), 16)
              : Number(entity.slice(2, -1));
            if (
              !Number.isInteger(number) ||
              (number < 32 && ![9, 10, 13].includes(number)) ||
              number > 0x10ffff ||
              (number >= 0xd800 && number <= 0xdfff)
            ) {
              this.fail();
            }
            return String.fromCodePoint(number);
          },
        );
    if (this.stack.length === 3) {
      this.rowChars += decoded.length;
      if (this.rowChars > this.maxFragmentChars) {
        this.fail();
      }
      this.fieldText += decoded;
      if (this.fieldText.length > this.maxFragmentChars) {
        this.fail();
      }
    } else if (this.stack.length === 2 && this.stack[1] !== "job") {
      /* publisher metadata */
    } else if (decoded.trim()) {
      this.fail();
    }
  }

  write(chunk: string) {
    this.buffer += chunk;
    for (;;) {
      if (!this.buffer) {
        return;
      }
      if (this.buffer[0] !== "<") {
        const end = this.buffer.indexOf("<");
        if (end < 0) {
          break;
        }
        this.content(this.buffer.slice(0, end));
        this.buffer = this.buffer.slice(end);
        continue;
      }
      if (this.buffer.startsWith("<![CDATA[")) {
        const end = this.buffer.indexOf("]]>", 9);
        if (end < 0) {
          break;
        }
        if (this.stack.length !== 3) {
          this.fail();
        }
        this.content(this.buffer.slice(9, end), true);
        this.buffer = this.buffer.slice(end + 3);
        continue;
      }
      if (this.buffer.startsWith("<?xml ")) {
        const end = this.buffer.indexOf("?>");
        if (end < 0) {
          break;
        }
        if (this.opened || this.closed || this.declaration) {
          this.fail();
        }
        this.declaration = true;
        if (
          !/^<\?xml\s+version="1\.0"(?:\s+encoding="utf-8")?\s*\?>$/i.test(
            this.buffer.slice(0, end + 2),
          )
        ) {
          this.fail();
        }
        this.buffer = this.buffer.slice(end + 2);
        continue;
      }
      const end = this.buffer.indexOf(">");
      if (end < 0) {
        break;
      }
      const tag = this.buffer.slice(0, end + 1);
      const match = /^<(\/?)([a-z]+)(\/?)>$/.exec(tag);
      if (!match) {
        this.fail();
      }
      const name = match[2]!;
      if (match[1]) {
        if (match[3] || this.stack.pop() !== name) {
          this.fail();
        }
        if (this.stack.length === 2) {
          if (
            Object.hasOwn(this.row, name) ||
            Object.keys(this.row).length >= 64
          ) {
            this.fail();
          }
          this.row[name] = this.fieldText.trim();
          this.fieldText = "";
        }
        if (name === "job") {
          this.rows++;
          this.onRow(this.row);
          this.row = {};
        }
        if (name === "source") {
          this.closed = true;
        }
      } else {
        if (this.closed || this.stack.length > 2) {
          this.fail();
        }
        if (!this.stack.length) {
          if (this.opened || name !== "source") {
            this.fail();
          }
          this.opened = true;
        } else if (
          this.stack.length === 1 &&
          !["job", "publisher", "publisherurl", "lastbuilddate"].includes(name)
        ) {
          this.fail();
        }
        if (
          this.stack.length === 2 &&
          (this.stack[1] !== "job" || name === "job")
        ) {
          this.fail();
        }
        if (name === "job") {
          this.row = {};
          this.rowChars = 0;
        }
        this.stack.push(name);
        if (match[3]) {
          this.buffer = `</${name}>` + this.buffer.slice(end + 1);
          continue;
        }
      }
      this.buffer = this.buffer.slice(end + 1);
    }
    if (this.buffer.length > this.maxFragmentChars) {
      this.fail();
    }
  }
  end() {
    if (
      this.buffer.trim() ||
      !this.opened ||
      !this.closed ||
      this.stack.length
    ) {
      this.fail();
    }
  }
}
