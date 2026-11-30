import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

test("funding request previews remain admin-only and read the selected private attachment", async () => {
  let role = "admin";
  const reads = [], responses = [], api = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../app/api/funding-requests/[id]/[file]/route.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports: api, Response, URL,
    require: name => name === "@/lib/session" ? { getTeamAccess: async () => ({ role }) } : {
      fundingRequest: async () => ({ attachments: ["budget.xlsx", "invoice.pdf", "quote.pdf", "quote2.pdf", "approval.pdf", "poster.png"] }),
      readIntakeFile: async path => { reads.push(path); return new Uint8Array([1]); },
      privateAttachmentResponse: (bytes, name, preview) => { responses.push({ name, preview }); return new Response(bytes); },
    },
  });
  const get = (file, query = "") => api.GET(new Request(`http://localhost/api/funding-requests/request/${file}${query}`), { params: Promise.resolve({ id: "request", file }) });
  assert.equal((await get("1", "?preview=1")).status, 200);
  assert.deepEqual(responses.pop(), { name: "invoice.pdf", preview: true });
  assert.equal(reads.pop(), "files/request/1");
  assert.equal((await get("5")).status, 200);
  assert.deepEqual(responses.pop(), { name: "poster.png", preview: false });
  assert.equal((await get("6")).status, 404);
  assert.equal((await get("../1")).status, 404);
  const count = reads.length;
  role = "volunteer";
  assert.equal((await get("1", "?preview=1")).status, 404);
  assert.equal(reads.length, count);
});
