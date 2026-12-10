import { describe, expect, it, vi, afterEach } from "vitest";
import { FlightLogParser } from "./flightlog_parser.js";
import { saveSplitLog, splitFileNames, splitLogBytes } from "./log_split.js";

const marker = [...FlightLogParser.prototype.FLIGHT_LOG_START_MARKER];
const flight = (...body) => [...marker, ...body];
const twoFlights = new Uint8Array([...flight(1, 2, 3), ...flight(4, 5)]);

function fakeDirectory(existing = []) {
  const files = new Map(existing.map((name) => [name, null]));
  return {
    name: "logs",
    files,
    async getFileHandle(name, options) {
      if (!files.has(name) && !options?.create) {
        throw Object.assign(new Error("missing"), { name: "NotFoundError" });
      }
      return {
        createWritable: async () => ({
          write: async (data) => files.set(name, [...data]),
          close: async () => {},
        }),
      };
    },
  };
}

afterEach(() => vi.unstubAllGlobals());

describe("splitLogBytes", () => {
  it("cuts at each header without altering any bytes", () => {
    expect(splitLogBytes(twoFlights).map((part) => [...part])).toEqual([
      flight(1, 2, 3),
      flight(4, 5),
    ]);
  });
});

describe("splitFileNames", () => {
  it("numbers the flights and keeps the extension", () => {
    expect(splitFileNames("a.b.BBL", 2)).toEqual(["a.b_01.BBL", "a.b_02.BBL"]);
    expect(splitFileNames("noext", 1)).toEqual(["noext_01"]);
  });
});

describe("saveSplitLog", () => {
  it("opens the picker at the source file and never overwrites", async () => {
    const directory = fakeDirectory(["log_01.BBL"]);
    const picker = vi.fn(async () => directory);
    vi.stubGlobal("showDirectoryPicker", picker);
    const source = {};

    const result = await saveSplitLog(twoFlights, "log.BBL", source);

    expect(picker).toHaveBeenCalledWith({ mode: "readwrite", startIn: source });
    expect(result).toEqual({ names: ["log_01 (2).BBL", "log_02.BBL"], folder: "logs" });
    expect(directory.files.get("log_01.BBL")).toBeNull();
    expect(directory.files.get("log_02.BBL")).toEqual(flight(4, 5));
  });

  it("does nothing when the picker is cancelled", async () => {
    vi.stubGlobal("showDirectoryPicker", async () => {
      throw Object.assign(new Error("cancel"), { name: "AbortError" });
    });

    expect(await saveSplitLog(twoFlights, "log.BBL", null)).toBeNull();
  });
});
