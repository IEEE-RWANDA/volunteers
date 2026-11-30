import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

test("consolidated reports share review status while retaining original versions and release coverage", async () => {
  const owner = "b44a804a-fe49-f04e-4b4d-af24ea81a0d3", other = "a063cf34-0471-9241-7309-6f6ce3156295", later = "ba8a3a60-f205-076d-6c53-44a7da2f74df";
  const coveredReleases = [{ requestId: owner, amount: "600.00 USD" }, { requestId: other, amount: "360.00 USD" }];
  const store = new Map([
    [`funding-reports/${owner}.json`, { requestId: owner, receivedAt: "2026-11-27", attachments: [] }],
    [`funding-reports/${other}.json`, { requestId: other, receivedAt: "2026-11-27", attachments: [] }],
    [`funding-reports/${later}.json`, { requestId: later, receivedAt: "2026-11-27", attachments: [] }],
    [`funding-report-revisions/${owner}/2.json`, { requestId: owner, receivedAt: "2026-11-30", coveredReleases, attachments: [{ name: "receipts.pdf" }] }],
    [`funding-report-reviews/${other}/1.json`, { decision: "returned", comments: "Original comments" }],
    [`funding-report-reviews/${owner}/2.json`, { decision: "returned", comments: "Combined review" }],
    [`funding-report-groups/${other}.json`, { requestId: owner }],
  ]);
  const api = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL("./funding-reports.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText, { exports: api, require: () => ({
    submissionIdPattern: /^[a-f0-9-]{36}$/,
    readIntakeJson: async path => store.get(path) ?? null,
    listIntakeRecords: async prefix => [...store.keys()].filter(path => path.startsWith(prefix.replace(/\/$/, "") + "/")),
  }) });
  const combined = await api.fundingReport(other);
  assert.equal(combined.requestId, owner);
  assert.equal(combined.review.comments, "Combined review");
  assert.equal(combined.coveredReleases.length, 2);
  assert.equal(combined.attachments.length, 1);
  const original = await api.fundingReport(other, 1);
  assert.equal(original.requestId, other);
  assert.equal(original.review.comments, "Original comments");
  assert.equal((await api.listFundingReports()).length, 2);
  const statuses = await api.fundingReportStatuses([owner, other, later]);
  assert.equal(statuses.get(other).requestId, owner);
  assert.equal(statuses.get(other).label, "Changes requested");
  // A subsequent release is never covered merely because its activity matches.
  assert.equal(statuses.get(later).requestId, later);
  store.set(`funding-report-reviews/${owner}/2.json`, { decision: "approved", comments: "Approved consolidated report" });
  assert.equal((await api.fundingReport(other)).review.decision, "approved");
  assert.equal((await api.fundingReport(other, 1)).review.decision, "returned");
  assert.equal(await api.fundingReport("../private"), null);
});
