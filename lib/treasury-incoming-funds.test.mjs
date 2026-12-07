import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

const compiled = ts.transpileModule(readFileSync(new URL("./treasury-incoming-funds.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exports = {};
vm.runInNewContext(compiled, { exports, require: name => name === "./fund-amounts" ? { usdCents: value => {
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(value)) return 0;
  const [whole, fraction = ""] = value.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
} } : {} });
const { parseIncomingFund } = exports;
const form = fields => { const value = new FormData(); for (const [key, item] of fields) value.set(key, item); return value; };

test("parses a positive incoming fund with a stable MyNextGen id", () => {
  const fund = parseIncomingFund(form([
    ["name", "CBTRA | I&M Society Support"],
    ["amount", "5000"],
    ["date", "2026-12-05"],
    ["transactionId", "1455298"],
  ]));
  assert.equal(JSON.stringify(fund), JSON.stringify({ id: "incoming-1455298", name: "CBTRA | I&M Society Support", date: "2026-12-05", incoming: 500000, released: 0, balance: 500000, reference: "MyNextGen 1455298" }));
});

test("rejects malformed or non-positive funds", () => {
  assert.equal(parseIncomingFund(form([["name", "x"], ["amount", "0"], ["date", "2026-12-05"], ["transactionId", "1"]])), null);
  assert.equal(parseIncomingFund(form([["name", "x"], ["amount", "1"], ["date", "2026-02-30"], ["transactionId", "1"]])), null);
});
