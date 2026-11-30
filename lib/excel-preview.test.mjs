import assert from "node:assert/strict";
import test from "node:test";
import Excel from "exceljs";
import { excelPreviewSheets } from "./excel-preview.ts";
import { fundingApprovalSteps } from "./funding-approvals.ts";

test("Excel preview preserves merged headings, cached totals, text and zero; never invents formula results", async () => {
  const workbook = new Excel.Workbook();
  const sheet = workbook.addWorksheet("Budget");
  sheet.mergeCells("A1:C1"); sheet.getCell("A1").value = "Activity budget";
  sheet.getCell("A2").value = { formula: "1+2", result: 3 };
  sheet.getCell("B2").value = { formula: "0", result: 0 };
  sheet.getCell("C2").value = { formula: "SUM(A3:A4)" };
  sheet.getCell("A3").value = { text: "<script>unsafe</script>", hyperlink: "https://example.test" };
  workbook.addWorksheet("Funding").getCell("A1").value = 1450;
  workbook.addWorksheet("Hidden").state = "hidden";
  const restored = new Excel.Workbook();
  await restored.xlsx.load(await workbook.xlsx.writeBuffer());
  const preview = excelPreviewSheets(restored);
  assert.deepEqual(preview.map(s => s.name), ["Budget", "Funding"]);
  assert.equal(preview[0].rows[0][0].colSpan, 3);
  assert.equal(preview[0].rows[0][1], null);
  assert.equal(preview[0].rows[1][0].text, "3");
  assert.equal(preview[0].rows[1][1].text, "0");
  assert.equal(preview[0].rows[1][2].text, "Result not saved");
  assert.equal(preview[0].rows[2][0].text, "<script>unsafe</script>");
  restored.getWorksheet("Budget").getCell("A1008").font = { bold: true };
  assert.equal(excelPreviewSheets(restored)[0].rows.length, 3, "Unused formatted rows must not block the preview");
  restored.getWorksheet("Budget").getCell("A1001").value = "too large";
  assert.throws(() => excelPreviewSheets(restored), /too large/);
});

test("volunteer approval progress counts Vice Chair and Secretary as one required approval", () => {
  const approvals = ["Chair", "Vice Chair", "Secretary"].map(officerTitle => ({ officerTitle, approvedBy: "reviewer@example.test", approvedAt: "2026-11-30" }));
  const steps = fundingApprovalSteps(approvals);
  assert.deepEqual(steps.map(step => step.approvals.length), [1, 0, 2]);
  assert.equal(steps.filter(step => step.approvals.length).length, 2);
  assert.equal(fundingApprovalSteps([]).filter(step => step.approvals.length).length, 0);
});
