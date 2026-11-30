/**
 * Reading playtest exports from disk (the pure part): turns the text of each file into a
 * validated export, and reports the files that could not be used instead of stopping.
 */
import { isRunExport } from "@groundup/metrics";
import type { RunExport } from "@groundup/metrics";

export interface FileText {
  name: string;
  text: string;
}

export interface ParsedExports {
  exports: RunExport[];
  problems: string[];
}

export function parseExports(files: FileText[]): ParsedExports {
  const exports: RunExport[] = [];
  const problems: string[] = [];
  for (const file of files) {
    let data: unknown;
    try {
      data = JSON.parse(file.text);
    } catch {
      problems.push(`${file.name}: not valid JSON`);
      continue;
    }
    if (!isRunExport(data)) {
      problems.push(`${file.name}: not a Ground Up run export`);
      continue;
    }
    exports.push(data);
  }
  return { exports, problems };
}

export interface PlaytestArgs {
  inputs: string[];
  jsonOut?: string;
}

/** `<paths...> [--json out.json]`, with the flag allowed anywhere. */
export function parsePlaytestArgs(argv: string[]): PlaytestArgs {
  const inputs: string[] = [];
  let jsonOut: string | undefined;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i] as string;
    if (arg === "--json") {
      jsonOut = argv[i + 1];
      i++;
    } else {
      inputs.push(arg);
    }
  }
  return { inputs, ...(jsonOut !== undefined ? { jsonOut } : {}) };
}
