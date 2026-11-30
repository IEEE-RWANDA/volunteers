import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";

test("review comments preserve history and restrict writing to the relevant reviewers", async () => {
  const id = "772a7285-6ad6-403f-9e8c-aff6ffbf5063";
  let email = "owner@example.org", role = "volunteer", calendarReviewer = false, kind = "funding";
  const stored = new Map(), api = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL("../app/api/review-comments/[kind]/[id]/route.ts", import.meta.url), "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, {
    exports: api, Response, URL, Date,
    require: name => name === "node:crypto" ? { randomUUID: () => `comment-${stored.size}` }
      : name === "@/lib/session" ? { getVolunteer: async () => email, getTeamAccess: async () => ({ role }) }
      : name === "@/lib/calendar-reviewers" ? { calendarReviewAccess: async () => ({ canReview: calendarReviewer }) }
      : {
        submissionIdPattern: /^[a-f0-9-]{36}$/,
        readIntakeJson: async path => path === `records/${id}.json` ? { kind, submittedBy: "owner@example.org" } : path === `funding-reports/${id}.json` ? {} : stored.get(path) ?? null,
        listIntakeRecords: async prefix => [...stored.keys()].filter(path => path.startsWith(prefix + "/")),
        saveIntakeFile: async (path, data) => { assert.ok(!stored.has(path)); stored.set(path, JSON.parse(data)); },
      },
  });
  const get = (type = "funding", target = id) => api.GET(new Request("http://localhost"), { params: Promise.resolve({ kind: type, id: target }) });
  const post = (comments, type = "funding", origin = "http://localhost") => api.POST(new Request("http://localhost/api/review-comments", { method: "POST", headers: { Origin: origin, "Content-Type": "application/json" }, body: JSON.stringify({ comments }) }), { params: Promise.resolve({ kind: type, id }) });
  assert.equal((await get()).status, 200);
  assert.equal((await post("Owner cannot review")).status, 404);
  email = "other@example.org";
  assert.equal((await get()).status, 404);
  role = "admin";
  assert.equal((await post("  ")).status, 400);
  assert.equal((await post("x".repeat(2001))).status, 400);
  assert.equal((await post("Cross origin", "funding", "https://other.test")).status, 403);
  assert.equal((await post("Please replace the invoice")).status, 201);
  assert.equal((await post("The replacement also needs a date")).status, 201);
  assert.equal(stored.size, 2);
  email = "owner@example.org"; role = "volunteer";
  const result = await (await get()).json();
  assert.equal(result.comments.length, 2);
  assert.equal(result.canWrite, false);
  assert.equal((await get("funding", "../secret")).status, 404);
  kind = "event"; role = "admin";
  assert.equal((await post("Admin without delegation", "event")).status, 404);
  calendarReviewer = true; role = "volunteer";
  assert.equal((await post("Delegated event review", "event")).status, 201);
  assert.equal((await post("Not a funding reviewer")).status, 404);
  kind = "funding"; role = "admin";
  assert.equal((await post("Report feedback", "report")).status, 201);
  assert.equal((await get("report")).headers.get("cache-control"), "private, no-store");
});
