import type { Cell, Workbook } from "exceljs";

function cellText(cell: Cell): string {
  if (cell.type === 6) {
    if (cell.result === undefined || cell.result === null) return "Result not saved";
    if (typeof cell.result === "object" && "error" in cell.result) return String(cell.result.error);
    return String(cell.result);
  }
  if (cell.value instanceof Date) return cell.value.toLocaleDateString("en-GB", { timeZone: "UTC" });
  return cell.text;
}

export function excelPreviewSheets(workbook: Workbook) {
  return workbook.worksheets.filter(sheet => sheet.state === "visible").map(sheet => {
    let rowCount = 0, columnCount = 0;
    sheet.eachRow(row => row.eachCell(cell => {
      if (cell.value !== null && cell.value !== undefined && cell.value !== "") {
        rowCount = Math.max(rowCount, Number(cell.row));
        columnCount = Math.max(columnCount, Number(cell.col));
      }
    }));
    if (rowCount > 1000 || columnCount > 50) throw new Error("This sheet is too large to preview. Download the workbook to view it.");
    const rows = Array.from({ length: rowCount }, (_, r) => Array.from({ length: columnCount }, (_, c) => {
      const cell = sheet.getCell(r + 1, c + 1);
      if (cell.isMerged && cell.master.address !== cell.address) return null;
      let colSpan = 1, rowSpan = 1;
      if (cell.isMerged) {
        while (c + colSpan < columnCount && sheet.getCell(r + 1, c + colSpan + 1).master.address === cell.address) colSpan++;
        while (r + rowSpan < rowCount && sheet.getCell(r + rowSpan + 1, c + 1).master.address === cell.address) rowSpan++;
      }
      const fill = cell.fill?.type === "pattern" ? cell.fill.fgColor?.argb : undefined;
      const color = cell.font?.color?.argb;
      return { text: cellText(cell), colSpan, rowSpan, bold: !!cell.font?.bold,
        fill: fill && /^[A-Fa-f0-9]{8}$/.test(fill) ? `#${fill.slice(2)}` : undefined,
        color: color && /^[A-Fa-f0-9]{8}$/.test(color) ? `#${color.slice(2)}` : undefined };
    }));
    return { name: sheet.name, rows };
  });
}
