import { mkdir, readdir, readFile, stat, writeFile } from "node:fs/promises";
import {
  dirname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";
import { fileURLToPath } from "node:url";

export const WORKSPACE_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../workspace"
);

const MAX_WRITE_CHARS = 200_000;
const MAX_BINARY_BYTES = 12 * 1024 * 1024;
const MAX_READ_BYTES = 200_000;
const MAX_LIST_ENTRIES = 200;

export async function ensureWorkspace() {
  await mkdir(WORKSPACE_DIR, { recursive: true });
  return WORKSPACE_DIR;
}

function toPosix(value) {
  return value.split(sep).join("/");
}

function resolveWorkspacePath(input) {
  const raw = String(input ?? ".").trim() || ".";
  if (raw.includes("\0")) throw new Error("Invalid file path");
  if (isAbsolute(raw) || /^[a-zA-Z]:/.test(raw)) {
    throw new Error("Use a relative path inside the workspace");
  }

  const abs = resolve(WORKSPACE_DIR, raw);
  if (abs !== WORKSPACE_DIR && !abs.startsWith(WORKSPACE_DIR + sep)) {
    throw new Error("Path escapes the workspace");
  }
  return { abs, rel: toPosix(relative(WORKSPACE_DIR, abs)) || "." };
}

export function workspaceFileUrl(relPath) {
  return `/api/files/${relPath.split("/").map(encodeURIComponent).join("/")}`;
}

export async function writeWorkspaceBinary(relPath, buffer) {
  if (!Buffer.isBuffer(buffer)) {
    throw new Error("buffer must be a Buffer");
  }
  if (buffer.length > MAX_BINARY_BYTES) {
    throw new Error(`file is too large (max ${MAX_BINARY_BYTES} bytes)`);
  }

  const { abs, rel } = resolveWorkspacePath(relPath);
  if (rel === ".") throw new Error("A file path is required");

  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, buffer);
  const info = await stat(abs);

  return { path: rel, bytes: info.size, url: workspaceFileUrl(rel) };
}

export async function writeWorkspaceFile(relPath, content) {
  if (typeof content !== "string") {
    throw new Error("content must be a string");
  }
  if (content.length > MAX_WRITE_CHARS) {
    throw new Error(`content is too large (max ${MAX_WRITE_CHARS} characters)`);
  }

  const { abs, rel } = resolveWorkspacePath(relPath);
  if (rel === ".") throw new Error("A file path is required");

  await mkdir(dirname(abs), { recursive: true });
  await writeFile(abs, content, "utf8");
  const info = await stat(abs);

  return { path: rel, bytes: info.size, url: workspaceFileUrl(rel) };
}

export async function readWorkspaceFile(relPath) {
  const { abs, rel } = resolveWorkspacePath(relPath);
  if (rel === ".") throw new Error("A file path is required");

  const info = await stat(abs);
  if (!info.isFile()) throw new Error("Not a file");

  const buffer = await readFile(abs);
  if (buffer.includes(0)) {
    throw new Error("Binary file; only UTF-8 text files can be read");
  }

  const truncated = buffer.length > MAX_READ_BYTES;
  return {
    path: rel,
    bytes: info.size,
    truncated,
    content: buffer.subarray(0, MAX_READ_BYTES).toString("utf8"),
  };
}

export async function createWorkspaceFolder(relPath) {
  const { abs, rel } = resolveWorkspacePath(relPath || ".");
  const info = await stat(abs).catch(() => null);
  if (info?.isFile()) {
    throw new Error("Path is a file, not a directory");
  }

  await mkdir(abs, { recursive: true });
  return { path: rel === "." ? "." : rel };
}

export async function listWorkspaceFiles(relDir = ".") {
  const { abs, rel } = resolveWorkspacePath(relDir);
  const info = await stat(abs);
  if (!info.isDirectory()) throw new Error("Not a directory");

  const entries = await readdir(abs, { withFileTypes: true });
  const rows = await Promise.all(
    entries.slice(0, MAX_LIST_ENTRIES).map(async (entry) => {
      const childAbs = join(abs, entry.name);
      const childRel = rel === "." ? entry.name : `${rel}/${entry.name}`;
      let size = null;
      if (entry.isFile()) {
        try {
          size = (await stat(childAbs)).size;
        } catch {
          /* ignore unreadable entry */
        }
      }
      return {
        path: childRel,
        type: entry.isDirectory() ? "directory" : "file",
        size,
      };
    })
  );

  rows.sort((a, b) =>
    a.type === b.type ? a.path.localeCompare(b.path) : a.type === "directory" ? -1 : 1
  );
  return { path: rel, entries: rows };
}