import * as XLSX from "xlsx";

export function exportToExcel(rows: Record<string, unknown>[], sheetName: string, fileName: string) {
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 30));
  XLSX.writeFile(wb, `${fileName}.xlsx`);
}

export async function parseExcelFile(file: File): Promise<Record<string, unknown>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  return XLSX.utils.sheet_to_json(ws) as Record<string, unknown>[];
}

export function formatMoney(n: number | string | undefined | null): string {
  const num = Number(n || 0);
  return num.toLocaleString("vi-VN") + " đ";
}

export function formatNumber(n: number | string | undefined | null): string {
  const num = Number(n || 0);
  return num.toLocaleString("vi-VN");
}
