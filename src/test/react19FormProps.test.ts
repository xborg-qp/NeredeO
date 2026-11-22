// Sade: React 19 form sözleşmesini korur.
// Teknik: function action kullanan formlarda encType/method/target yasak prop'ları bulunmaz.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(process.cwd(), "src");

function tsxFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return tsxFiles(full);
    return entry.name.endsWith(".tsx") ? [full] : [];
  });
}

// React 19, function action alan <form> üzerinde encType/method/target
// verilirse dev modda console.error fırlatır (react-dom-client, action prop'u).
const FORBIDDEN = /\b(?:encType|method|target)\s*=/;

function offendingForms(): string[] {
  const offenders: string[] = [];
  for (const file of tsxFiles(SRC)) {
    const source = fs.readFileSync(file, "utf8");
    for (const match of source.matchAll(/<form\b[^>]*>/g)) {
      if (/\baction\s*=/.test(match[0]) && FORBIDDEN.test(match[0])) {
        offenders.push(`${path.relative(SRC, file)}: ${match[0].replace(/\s+/g, " ").trim()}`);
      }
    }
  }
  return offenders;
}

describe("React 19 form action uyumu", () => {
  it("function action kullanan formlarda encType/method/target bulunmaz", () => {
    expect(offendingForms()).toEqual([]);
  });
});
