import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import ts from "typescript";
import { createHash } from "node:crypto";

function moduleAt(path, mocks) {
  const exports = {};
  vm.runInNewContext(ts.transpileModule(readFileSync(new URL(path, import.meta.url), "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText, { exports, require: name => mocks[name] ?? {} });
  return exports;
}

test("assignment creates one fund from the remaining balance and reassignment preserves its original amount", async () => {
  const store = new Map();
  const row = { id: "source", name: "IEEE grant", date: "2026-11-01", incoming: 100000, balance: 60000 };
  const { assignTreasuryFund } = moduleAt("./treasury-assignments.ts", {
    "node:crypto": { createHash },
    "./treasury-balances": { treasuryBalances: async () => ({ rows: [row] }), combineTreasuryBalances: moduleAt("./treasury-balances.ts", {}).combineTreasuryBalances },
    "./volunteer-roster": { roster: async () => [{ email: "one@example.test" }, { email: "two@example.test" }] },
    "./volunteer-units": { volunteerUnits: async () => [{ id: "unit", label: "Student Branch" }] },
    "./volunteer-store": {
      allocatedReleases: async () => [],
      listIntakeRecords: async () => [...store.keys()],
      readIntakeJson: async path => path.startsWith("treasury-history/") ? { rows: [row] } : store.get(path),
      saveIntakeFile: async (path, value, overwrite) => {
        assert.equal(overwrite, store.has(path));
        store.set(path, JSON.parse(value));
      },
    },
  });
  assert.equal(await assignTreasuryFund("source", "one@example.test", "unit", "kip"), true);
  assert.equal(store.size, 1);
  assert.equal([...store.values()][0].cents, 60000);
  assert.equal([...store.values()][0].treasuryRowId, "source");
  row.balance = 40000;
  assert.equal(await assignTreasuryFund("source", "two@example.test", "unit", "kip"), true);
  assert.equal(store.size, 1);
  assert.equal([...store.values()][0].cents, 60000);
  assert.equal([...store.values()][0].volunteerEmail, "two@example.test");
  assert.equal(await assignTreasuryFund("source", "outsider@example.test", "unit", "kip"), false);
  assert.equal(await assignTreasuryFund("source", "one@example.test", "missing", "kip"), false);
  row.balance = 0;
  assert.equal(await assignTreasuryFund("source", "one@example.test", "unit", "kip"), false);
});

test("assigned funds remain private to their volunteer, honor the baseline cap, and reject a release for another unit", async () => {
  const fund = { id: "fund", name: "Grant", cents: 60000, treasuryRowId: "source", volunteerEmail: "one@example.test", unitId: "unit" };
  let baselineBalance = 60000;
  let ledger = [{ requestId: "previous", allocations: [{ id: "fund", cents: 20000 }] }];
  let writes = 0;
  const { fundsForVolunteer, releaseFunding } = moduleAt("./listed-funds.ts", {
    "./fund-amounts": { usdCents: value => Math.round(Number(value) * 100) },
    "./funding-reports": { fundingReport: async () => null },
    "./volunteer-store": {
      allocatedReleases: async () => ledger, volunteerSubmissions: async () => [],
      listIntakeRecords: async () => ["listed-funds/fund.json"],
      readIntakeJson: async path => path.startsWith("listed-funds/") ? fund
        : path.startsWith("treasury-history/") ? { rows: [{ id: "source", balance: baselineBalance }] }
        : { kind: "event", eventUnitId: "other-unit" },
      saveIntakeFile: async () => { writes++; },
    },
  });
  assert.equal((await fundsForVolunteer("one@example.test"))[0].remainingCents, 40000);
  assert.equal((await fundsForVolunteer("two@example.test")).length, 0);
  fund.volunteerEmail = undefined;
  assert.equal((await fundsForVolunteer("one@example.test")).length, 0, "Unassigned funds must not appear in the volunteer picker");
  fund.volunteerEmail = "one@example.test";
  baselineBalance = 30000;
  assert.equal((await fundsForVolunteer("one@example.test"))[0].remainingCents, 10000);
  ledger = [];
  const request = { id: "new", submittedBy: "one@example.test", fundingEventId: "activity",
    fundAllocations: [{ id: "fund", name: "Grant", cents: 10000 }] };
  assert.equal(await releaseFunding(request, "kip", "2026-11-27", "100 USD"), "funding-assignment");
  fund.unitId = undefined;
  fund.volunteerEmail = "two@example.test";
  assert.equal(await releaseFunding(request, "kip", "2026-11-27", "100 USD"), "funding-assignment");
  assert.equal(writes, 0);
  fund.unitId = undefined;
  fund.volunteerEmail = "one@example.test";
  fund.eventId = "another-activity";
  assert.equal(await releaseFunding(request, "kip", "2026-11-27", "100 USD"), "funding-assignment");
  assert.equal(writes, 0, "Activity-specific funds cannot be released for another event");
});

test("activity assignment preserves balances, validates ownership and unit, and locks approved reports", async () => {
  const row = { id: "source", name: "Grant", incoming: 60000, balance: 60000 };
  const store = new Map();
  let approvedEvent, writes = 0;
  const events = new Map([['event', { id: 'event', title: 'Workshop', submittedBy: 'one@example.test', eventUnitId: 'unit' }], ['other', { id: 'other', title: 'Outreach', submittedBy: 'one@example.test', eventUnitId: 'unit' }]]);
  const { assignTreasuryFund } = moduleAt("./treasury-assignments.ts", {
    "node:crypto": { createHash },
    "./treasury-balances": { combineTreasuryBalances: moduleAt("./treasury-balances.ts", {}).combineTreasuryBalances },
    "./volunteer-roster": { roster: async () => [{ email: "one@example.test" }, { email: "two@example.test" }] },
    "./volunteer-units": { volunteerUnits: async () => [{ id: "unit", label: "Chapter" }, { id: 'wrong', label: 'Other chapter' }] },
    "./funding-reports": { listFundingReports: async () => approvedEvent ? [{ eventId: approvedEvent, review: { decision: 'approved' } }] : [] },
    "./volunteer-store": {
      allocatedReleases: async () => [],
      ownVolunteerEvent: async (id, email) => events.get(id)?.submittedBy === email ? events.get(id) : null,
      listIntakeRecords: async () => [...store.keys()],
      readIntakeJson: async path => path.startsWith('treasury-history/') ? { rows: [row] } : store.get(path),
      saveIntakeFile: async (path, data) => { writes++; store.set(path, JSON.parse(data)); },
    },
  });
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', 'missing'), false);
  assert.equal(await assignTreasuryFund('source', 'two@example.test', 'unit', 'kip', 'event'), false);
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'wrong', 'kip', 'event'), false);
  assert.equal(writes, 0);
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', 'event'), true);
  assert.equal([...store.values()][0].cents, 60000);
  assert.equal([...store.values()][0].eventId, 'event');
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', 'other'), true);
  assert.equal(store.size, 1);
  assert.equal([...store.values()][0].cents, 60000);
  approvedEvent = 'other';
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', 'event'), false);
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', ''), false);
  approvedEvent = 'event';
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', 'event'), false);
  approvedEvent = undefined;
  row.balance = 0;
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', 'event'), true);
  assert.equal(store.size, 1);
  assert.equal([...store.values()][0].cents, 60000, 'Reassigning a fully released fund does not add money');
  row.balance = -100;
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', 'other'), true);
  assert.equal([...store.values()][0].cents, 60000);
  assert.equal(await assignTreasuryFund('source', 'one@example.test', 'unit', 'kip', ''), false);
  assert.equal(row.incoming, 60000);
  assert.equal(row.balance, -100);
});

test("assigning an imported fund does not reload every funding request and release", async () => {
  const row = { id: "source", name: "Grant", date: "2026-11-01", incoming: 100000, released: 40000, balance: 60000 };
  let fullLedgerReads = 0;
  const { assignTreasuryFund } = moduleAt("./treasury-assignments.ts", {
    "node:crypto": { createHash },
    "./treasury-balances": { treasuryBalances: async () => { fullLedgerReads++; return { rows: [row] }; } },
    "./volunteer-roster": { roster: async () => [{ email: "one@example.test" }] },
    "./volunteer-units": { volunteerUnits: async () => [{ id: "unit", label: "Chapter" }] },
    "./volunteer-store": { listIntakeRecords: async () => [], allocatedReleases: async () => [],
      readIntakeJson: async path => path.startsWith("treasury-history/") ? { rows: [row], includedRequestIds: [], includedPaymentIds: [] } : null,
      saveIntakeFile: async () => {} },
  });
  assert.equal(await assignTreasuryFund("source", "one@example.test", "unit", "kip"), true);
  assert.equal(fullLedgerReads, 0, "Assignment should read its source balance, not reload the entire ledger");
});

test("inline assignment keeps owner authorization and returns without a dashboard refresh", async () => {
  let email = "outsider@example.test", writes = 0;
  const { assignBalanceFundInline } = moduleAt("../app/dashboard/treasury-actions.ts", {
    "next/navigation": { redirect: () => { throw Error("Unexpected redirect"); } },
    "next/cache": { revalidatePath: () => { throw Error("Unexpected full dashboard refresh"); } },
    "@/lib/session": { getTeamAccess: async () => ({ role: "admin", email }) },
    "./TreasuryHistory": { treasuryHistoryOwner: "kipngeno.koech@ieee.org" },
    "@/lib/treasury-assignments": { assignTreasuryFund: async () => { writes++; return true; } },
  });
  assert.equal(await assignBalanceFundInline(new FormData()), "forbidden");
  assert.equal(writes, 0);
  email = "kipngeno.koech@ieee.org";
  assert.equal(await assignBalanceFundInline(new FormData()), "saved");
  assert.equal(writes, 1);
});

test("reassignment checks new allocations against the source without double counting imported releases", async () => {
  const source = { id: "source", name: "Grant", date: "2026-11-01", incoming: 100000, released: 40000, balance: 60000 };
  const fund = { id: "fund", name: "Grant", cents: 60000, treasuryRowId: "source" };
  let allocationCents = 60000, writes = 0;
  const { assignTreasuryFund } = moduleAt("./treasury-assignments.ts", {
    "node:crypto": { createHash },
    "./treasury-balances": { combineTreasuryBalances: moduleAt("./treasury-balances.ts", {}).combineTreasuryBalances,
      treasuryBalances: async () => { throw Error("Full ledger should not load"); } },
    "./volunteer-roster": { roster: async () => [{ email: "one@example.test" }] },
    "./volunteer-units": { volunteerUnits: async () => [{ id: "unit", label: "Chapter" }] },
    "./volunteer-store": { listIntakeRecords: async () => ["listed-funds/fund.json"],
      allocatedReleases: async () => [{ requestId: "old", allocations: [{ id: "fund", cents: 40000 }] }, {requestId:"new", allocations:[{id:"fund", cents:allocationCents}]}],
      readIntakeJson: async path => path.startsWith("treasury-history/") ? { rows: [source], includedRequestIds: ["old"], includedPaymentIds: [], includedFundIds: [] }
        : path.startsWith("listed-funds/") ? fund : {id:path.split('/')[1].replace('.json',''),title:'Request'},
      saveIntakeFile: async () => { writes++; } },
  });
  assert.equal(await assignTreasuryFund("source", "one@example.test", "unit", "kip"), false);
  assert.equal(writes, 0);
  allocationCents = 20000;
  assert.equal(await assignTreasuryFund("source", "one@example.test", "unit", "kip"), true);
  assert.equal(writes, 1);
  assert.equal(source.balance, 60000);
});
