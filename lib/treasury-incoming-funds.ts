import { usdCents } from "./fund-amounts";

export type IncomingFund = {
  id: string;
  name: string;
  date: string;
  incoming: number;
  released: number;
  balance: number;
  reference: string;
};

export function parseIncomingFund(form: FormData): IncomingFund | null {
  const name = String(form.get("name") ?? "").trim();
  const amount = String(form.get("amount") ?? "").trim();
  const date = String(form.get("date") ?? "").trim();
  const transactionId = String(form.get("transactionId") ?? "").trim();
  const cents = usdCents(amount);
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(`${date}T00:00:00Z`).toISOString().slice(0, 10) === date;
  if (!name || name.length > 500 || !validDate || !transactionId || !/^[A-Za-z0-9._-]{1,80}$/.test(transactionId) || cents <= 0) return null;
  return { id: `incoming-${transactionId}`, name, date, incoming: cents, released: 0, balance: cents, reference: `MyNextGen ${transactionId}` };
}
