/**
 * Read dropped/selected files (or whole folders) into a single text blob the
 * artifact parser can accept. Honest about its limits: the parser takes text
 * (`/api/artifacts/parse`, ≤4096 chars), so binary files (PDF, images, archives)
 * are skipped and reported — never silently dropped or faked into a parse.
 */

const MAX_CHARS = 3800; // headroom under the API's 4096 cap
const MAX_FILES = 40;

const TEXT_EXT =
  /\.(md|markdown|mdx|txt|text|rst|json|jsonc|ya?ml|toml|ini|cfg|conf|csv|tsv|tsx?|jsx?|mjs|cjs|vue|svelte|astro|py|rb|go|rs|java|kt|kts|swift|c|h|hpp|cc|cpp|cs|php|sh|bash|zsh|html?|css|scss|sass|less|sql|graphql|gql|prisma|ipynb|lock)$/i;

const TEXT_NAME =
  /^(readme|license|licence|dockerfile|makefile|changelog|contributing|notice|authors|todo|gitignore|package)$/i;

const BINARY_EXT =
  /\.(pdf|png|jpe?g|gif|webp|svg|ico|bmp|tiff?|zip|gz|tgz|tar|rar|7z|mp[34]|m4a|mov|avi|mkv|wav|ogg|flac|woff2?|ttf|otf|eot|exe|dll|so|dylib|bin|class|wasm|psd|sketch|fig|docx?|xlsx?|pptx?|key|pages|numbers)$/i;

const SENSITIVE_NAME =
  /(^|\/)(\.env(\..*)?|\.npmrc|\.pypirc|\.netrc|id_rsa.*|id_dsa.*|id_ecdsa.*|id_ed25519.*|.*secret.*|.*credential.*|.*token.*)$/i;

function isTextLike(file: File): boolean {
  const name = file.name;
  const path = file.webkitRelativePath || name;
  if (SENSITIVE_NAME.test(path) || SENSITIVE_NAME.test(name)) {
    return false;
  }
  if (BINARY_EXT.test(name)) {
    return false;
  }
  if (file.type.startsWith("text/")) {
    return true;
  }
  if (file.type === "application/json" || file.type === "application/xml") {
    return true;
  }
  if (TEXT_EXT.test(name)) {
    return true;
  }
  const base = name.replace(/^\./, "").replace(/\.[^.]*$/, "");
  if (TEXT_NAME.test(base)) {
    return true;
  }
  // Unknown type, no extension (e.g. "Makefile") and not flagged binary.
  return file.type === "" && !name.includes(".");
}

export interface DroppedTextResult {
  text: string;
  included: string[];
  skipped: string[];
  truncated: boolean;
}

interface NamedFile {
  file: File;
  path: string;
}

/** Walk a webkit FileSystemEntry tree into a flat, capped list of files. */
async function walkEntry(
  entry: FileSystemEntry,
  out: NamedFile[],
): Promise<void> {
  if (out.length >= MAX_FILES) {
    return;
  }
  if (entry.isFile) {
    await new Promise<void>((resolve) => {
      (entry as FileSystemFileEntry).file(
        (f) => {
          out.push({ file: f, path: entry.fullPath.replace(/^\//, "") });
          resolve();
        },
        () => resolve(),
      );
    });
    return;
  }
  if (entry.isDirectory) {
    const reader = (entry as FileSystemDirectoryEntry).createReader();
    await new Promise<void>((resolve) => {
      reader.readEntries(
        (entries) => {
          void (async () => {
            for (const child of entries) {
              await walkEntry(child, out);
            }
            resolve();
          })();
        },
        () => resolve(),
      );
    });
  }
}

async function filesFromDataTransfer(dt: DataTransfer): Promise<NamedFile[]> {
  const items = dt.items;
  const canWalk =
    items &&
    items.length > 0 &&
    typeof items[0]?.webkitGetAsEntry === "function";

  if (canWalk) {
    const entries: FileSystemEntry[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const entry = items[i]?.webkitGetAsEntry?.();
      if (entry) {
        entries.push(entry);
      }
    }
    if (entries.length > 0) {
      const out: NamedFile[] = [];
      for (const entry of entries) {
        await walkEntry(entry, out);
      }
      return out;
    }
  }
  return Array.from(dt.files).map((file) => ({
    file,
    path: file.webkitRelativePath || file.name,
  }));
}

/** Order so README / top-level manifests lead; shallower paths first. */
function rank(path: string): number {
  const lower = path.toLowerCase();
  if (/(^|\/)readme/.test(lower)) {
    return 0;
  }
  if (/(^|\/)package\.json$/.test(lower)) {
    return 1;
  }
  return 2 + (path.split("/").length - 1);
}

function assemble(named: NamedFile[]): Promise<DroppedTextResult> {
  return (async () => {
    const skipped: string[] = [];
    const textFiles = named.filter(({ file }) => {
      if (isTextLike(file)) {
        return true;
      }
      skipped.push(file.name);
      return false;
    });
    textFiles.sort((a, b) => rank(a.path) - rank(b.path));

    const included: string[] = [];
    let text = "";
    let truncated = false;

    for (const { file, path } of textFiles) {
      if (text.length >= MAX_CHARS) {
        truncated = true;
        break;
      }
      let content = "";
      try {
        content = await file.text();
      } catch {
        skipped.push(file.name);
        continue;
      }
      // File separator must not read as a markdown heading — the parser
      // derives the project title from the first heading-like line, and a
      // `# path` header would beat the README's real H1.
      const header = textFiles.length > 1 ? `--- ${path} ---\n` : "";
      const remaining = MAX_CHARS - text.length;
      const block = (header + content.trim()).slice(0, remaining);
      if (block.trim().length === 0) {
        continue;
      }
      text += (text ? "\n\n" : "") + block;
      included.push(path);
      if (header.length + content.length > remaining) {
        truncated = true;
      }
    }

    return { text: text.trim(), included, skipped, truncated };
  })();
}

/** Read files chosen via a file/folder `<input>`. */
export function readFileList(list: FileList): Promise<DroppedTextResult> {
  const named = Array.from(list)
    .slice(0, MAX_FILES)
    .map((file) => ({ file, path: file.webkitRelativePath || file.name }));
  return assemble(named);
}

/** Read files/folders from a drop event's DataTransfer. */
export async function readDataTransfer(
  dt: DataTransfer,
): Promise<DroppedTextResult> {
  const named = await filesFromDataTransfer(dt);
  return assemble(named.slice(0, MAX_FILES));
}

/**
 * Flatten a drop's files AND folders into plain Files (capped at MAX_FILES).
 * Must be called synchronously from the drop handler — DataTransfer entries
 * go stale once the event handler yields, and the entry grab here runs before
 * the first await.
 */
export async function filesFromDrop(dt: DataTransfer): Promise<File[]> {
  const named = await filesFromDataTransfer(dt);
  return named.slice(0, MAX_FILES).map((n) => n.file);
}
