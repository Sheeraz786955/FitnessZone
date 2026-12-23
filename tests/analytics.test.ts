import { test, expect } from "vitest";
import { seed } from "../src/data/demo";
import {
  analytics,
  reports,
  reportRows,
  filterRows,
  groupRows,
  csv,
  range,
} from "../src/services/analytics";
import {
  reminders,
  templates,
  waLink,
  international,
} from "../src/services/reminders";
import { validate } from "../src/services/storage";
import { today } from "../src/utils/date";
import { voidPayment } from "../src/services/ledger";
test("all collections and trend exclude voids and salaries", () => {
  const d = seed();
  voidPayment(d, d.payments[0].id, "Correction");
  const a = analytics(d);
  const valid = d.payments.slice(1);
  expect(a.categories.reduce((sum, x) => sum + x.amount, 0)).toBe(
    valid.reduce((sum, p) => sum + p.amount, 0),
  );
  for (const point of a.trend)
    expect(point.amount).toBe(
      valid.reduce(
        (n, p) => n + (p.paymentDate.startsWith(point.month) ? p.amount : 0),
        0,
      ),
    );
  expect(a.distribution.reduce((n, x) => n + x.amount, 0)).toBe(25);
  expect(a.stats).toHaveLength(14);
  expect(analytics(seed(true)).categories.every((x) => x.amount === 0)).toBe(
    true,
  );
  for (const report of reports)
    expect(reportRows(seed(true), report)).toHaveLength(0);
});
test("report breakdowns, filters and CSV", () => {
  const d = seed();
  const rows = reportRows(d, "Revenue");
  const selected = filterRows(
    rows,
    { Plan: "Monthly", Method: "cash" },
    "",
    "",
    "MEM-0001",
  );
  expect(selected.length).toBeGreaterThan(0);
  expect(
    selected.every((x) => x.Plan === "Monthly" && x.ID === "MEM-0001"),
  ).toBe(true);
  for (const report of ["Payment method", "Plan performance"] as const)
    expect(
      groupRows(rows, report).reduce((n, x) => n + Number(x.Collected), 0),
    ).toBe(d.payments.reduce((n, p) => n + p.amount, 0));
  expect(range("Last month", "", "", "2024-03-02")).toEqual([
    "2024-02-01",
    "2024-02-29",
  ]);
  expect(filterRows(rows, {}, "2099-01-01", "", "")).toHaveLength(0);
  expect(
    csv([{ Member: "  =1+1", Phone: "+923001234567", Name: 'a"b', Paid: 100 }]),
  ).toContain('"\'  =1+1","\'+923001234567","a""b","PKR 1"');
});
test("deduplicated reminders retain read state and resolve", () => {
  const d = seed();
  d.settings.backupReminderDays = 0;
  expect(reminders(d)).toBe(true);
  const n = d.notifications.find((n) => n.type === "backup_reminder")!;
  n.read = true;
  expect(reminders(d)).toBe(false);
  expect(n.read).toBe(true);
  d.settings.backupReminderDays = 7;
  d.settings.lastBackupAt = new Date().toISOString();
  reminders(d);
  expect(n.resolvedAt).toBeTruthy();
  expect(new Set(d.notifications.map((n) => n.deduplicationKey)).size).toBe(
    d.notifications.length,
  );
  validate(d);
});
test("manual links and templates", () => {
  const d = seed();
  expect(international("0300 1234567")).toBe("923001234567");
  expect(waLink("abc", "ok")).toBe("");
  expect(waLink("+923001234567", "A & B")).toBe(
    "https://wa.me/923001234567?text=A%20%26%20B",
  );
  expect(Object.keys(templates(d, d.members[0]))).toHaveLength(6);
});
