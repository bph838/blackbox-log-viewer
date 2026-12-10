/**
 * Split a blackbox file holding several flights into one file per flight.
 *
 * Each flight starts with its own header, so a split is a byte-for-byte cut at those headers -
 * nothing is decoded or re-encoded.
 */

import { FlightLogIndex } from "./flightlog_index.js";

// Browsers don't reveal a file's folder, but a handle to the file can be handed to the folder picker
// as its starting point. Kept to the side because a File object doesn't carry its handle.
const fileHandles = new WeakMap();

export function rememberFileHandle(file, handle) {
  fileHandles.set(file, handle);
}

export function getFileHandle(file) {
  return fileHandles.get(file) ?? null;
}

/** The bytes of each flight in the file, in order (views onto `bytes`, not copies). */
export function splitLogBytes(bytes) {
  const index = new FlightLogIndex(bytes);
  const parts = [];

  for (let i = 0; i < index.getLogCount(); i++) {
    parts.push(bytes.subarray(index.getLogBeginOffset(i), index.getLogBeginOffset(i + 1)));
  }

  return parts;
}

/** "LOG.BBL", 4 -> LOG_01.BBL ... LOG_04.BBL */
export function splitFileNames(fileName, count) {
  const dot = fileName.lastIndexOf(".");
  const stem = dot > 0 ? fileName.slice(0, dot) : fileName;
  const extension = dot > 0 ? fileName.slice(dot) : "";
  const width = Math.max(2, String(count).length);

  return Array.from(
    { length: count },
    (_, i) => `${stem}_${String(i + 1).padStart(width, "0")}${extension}`,
  );
}

async function fileExists(directory, name) {
  try {
    await directory.getFileHandle(name);
    return true;
  } catch (error) {
    if (error.name === "NotFoundError") return false;
    // A folder of that name also counts as taken
    if (error.name === "TypeMismatchError") return true;
    throw error;
  }
}

/** `name`, or "name (2)", "name (3)"... if it's taken - existing files are never overwritten. */
async function unusedName(directory, name) {
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const extension = dot > 0 ? name.slice(dot) : "";
  let candidate = name;

  for (let n = 2; await fileExists(directory, candidate); n++) {
    candidate = `${stem} (${n})${extension}`;
  }

  return candidate;
}

async function writeToDirectory(directory, name, data) {
  const handle = await directory.getFileHandle(name, { create: true });
  const writable = await handle.createWritable();
  await writable.write(data);
  await writable.close();
}

function download(name, data) {
  const url = URL.createObjectURL(new Blob([data], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/**
 * Save each flight in `bytes` as its own file. Asks for a folder, opened at the source file's folder
 * when `sourceHandle` is known; browsers without a folder picker download the files instead.
 *
 * Must be called straight from a click, or the browser refuses to show the picker.
 *
 * @returns {Promise<{names: string[], folder: string|null}|null>} null if the user cancelled
 */
export async function saveSplitLog(bytes, fileName, sourceHandle) {
  let directory = null;

  if (globalThis.showDirectoryPicker) {
    try {
      directory = await globalThis.showDirectoryPicker({
        mode: "readwrite",
        ...(sourceHandle && { startIn: sourceHandle }),
      });
    } catch (error) {
      if (error.name === "AbortError") return null;
      throw error;
    }
  }

  const parts = splitLogBytes(bytes);
  const names = splitFileNames(fileName, parts.length);

  for (let i = 0; i < parts.length; i++) {
    if (directory) {
      names[i] = await unusedName(directory, names[i]);
      await writeToDirectory(directory, names[i], parts[i]);
    } else {
      download(names[i], parts[i]);
    }
  }

  return { names, folder: directory?.name ?? null };
}
