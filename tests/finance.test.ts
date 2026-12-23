import { test, expect } from "vitest";
import { seed, record } from "../src/data/demo";
import { validate } from "../src/services/storage";
import {
  savePerson,
  enroll,
  renew,
  quote,
  type Choice,
} from "../src/services/enrollment";
import {
  term,
  pay,
  cancel,
  voidPayment,
  evaluate,
  expiry,
  shift,
} from "../src/services/ledger";
import { today } from "../src/utils/date";
import { memberView } from "../src/utils/memberView";
const day = today();
function setup(opts: Partial<Choice> = {}, start = day) {
  const d = seed(),
    m = savePerson(d, {
      fullName: "Demo Person",
      joiningDate: day,
      phone: "03002345998",
    });
  const c = { planId: d.plans[0].id, training: false, ...opts };
  enroll(d, m, start, c);
  const s = d.subscriptions.at(-1)!,
    view = () => term(d, s);
  return { d, m, s, c, view, id: s.invoiceId };
}
test("itemized discounts, training and allocation", () => {
  const { d, id, view, c } = setup({
    training: true,
    discountType: "percentage",
    discountValue: 10,
  });
  expect(view().invoice.subtotal).toBe(1000000);
  expect(view().due).toBe(950000);
  expect(
    quote(d, { ...c, discountType: "fixed", discountValue: 50000 }).total,
  ).toBe(950000);
  for (const value of [-1, 101, 1.1])
    expect(() => quote(d, { ...c, discountValue: value })).toThrow();
  expect(() =>
    quote(d, { ...c, discountType: "fixed", discountValue: 500001 }),
  ).toThrow();
  const p = pay(d, id, 700000, "cash");
  expect(p.allocations.map((a) => a.amount)).toEqual([200000, 450000, 50000]);
  expect(view().status).toBe("Awaiting payment");
  pay(d, id, 250000, "cash");
  expect(view().status).toBe("Awaiting trainer");
  d.trainerAssignments.push({
    ...record(),
    trainerId: d.trainers[0].id,
    memberId: view().s.memberId,
    subscriptionId: view().s.id,
    assignedAt: new Date().toISOString(),
  });
  evaluate(d);
  expect(view().status).toBe("Active");
  validate(d);
});
test("invalid payments rejected", () => {
  const { d, id } = setup();
  for (const amount of [-1, 0, 700001, 0.5])
    expect(() => pay(d, id, amount, "cash")).toThrow();
  expect(() => pay(d, id, 100, "cash", shift(day, 1))).toThrow();
});
test("void and correction keep the original dates and receipts", () => {
  const { d, id, s, view } = setup({}, shift(day, -10));
  const p = pay(d, id, 700000, "card", shift(day, -1));
  expect(s.actualStartDate).toBe(day);
  const snapshot = JSON.stringify(p.receiptSnapshot),
    end = s.expiryDate;
  expect(() => voidPayment(d, p.id, " ")).toThrow();
  voidPayment(d, p.id, "Correction");
  expect(view().status).toBe("Awaiting payment");
  expect(view().due).toBe(700000);
  const replacement = pay(d, id, 700000, "cash");
  expect(replacement.receiptNumber).not.toBe(p.receiptNumber);
  expect(s.expiryDate).toBe(end);
  expect(JSON.stringify(p.receiptSnapshot)).toBe(snapshot);
  validate(d);
});
test("future starts and zero invoices", () => {
  const start = shift(day, 5),
    { d, s, view, id } = setup({}, start);
  pay(d, id, 700000, "cash");
  expect(view().status).toBe("Upcoming");
  evaluate(d, shift(start, 3));
  expect(s.actualStartDate).toBe(start);
  const m = savePerson(d, {
    fullName: "No Fee",
    phone: "03001010101",
    joiningDate: day,
  });
  d.settings.admissionFeeEnabled = false;
  const n = d.payments.length;
  enroll(d, m, day, {
    planId: d.plans[0].id,
    training: false,
    discountType: "percentage",
    discountValue: 100,
  });
  expect(d.payments).toHaveLength(n);
  expect(d.subscriptions.at(-1)?.actualStartDate).toBe(day);
  validate(d);
});
test.each([
  ["2024-01-31", 1, "2024-02-28"],
  ["2025-01-31", 1, "2025-02-27"],
  ["2024-02-29", 12, "2025-02-27"],
  ["2025-01-05", 1, "2025-02-04"],
] as const)("calendar expiry %s", (start, n, end) =>
  expect(expiry(start, n)).toBe(end),
);
test("renewals stay separate and never overlap", () => {
  const { d, id, s, m, c } = setup();
  pay(d, id, 700000, "cash");
  renew(d, s.id, c);
  const next = d.subscriptions.at(-1)!;
  expect(next.requestedStartDate).toBe(shift(s.expiryDate!, 1));
  expect(memberView(d, m).status).toBe("Active");
  expect(term(d, next).due).toBe(500000);
  expect(() => renew(d, s.id, c)).toThrow();
  pay(d, next.invoiceId, 500000, "cash");
  expect(next.actualStartDate).toBeUndefined();
  evaluate(d, next.requestedStartDate);
  expect(next.actualStartDate).toBe(next.requestedStartDate);
  validate(d);
});
test("expired membership renewal starts on eligibility", () => {
  const d = seed(),
    s = d.subscriptions.find((x) => x.memberId === d.members[10].id)!;
  renew(d, s.id, { planId: d.plans[0].id, training: false }, shift(day, -5));
  const next = d.subscriptions.at(-1)!;
  pay(d, next.invoiceId, 500000, "cash");
  expect(next.actualStartDate).toBe(day);
});
test("cancel, carry admission once, reopen prior payment after void", () => {
  const { d, id, s, m, c, view } = setup();
  const p = pay(d, id, 100000, "cash");
  expect(() => cancel(d, s.id, " ", true)).toThrow();
  expect(() => cancel(d, s.id, "Stop", false)).toThrow();
  cancel(d, s.id, "Stop", true);
  expect(view().due).toBe(100000);
  expect(view().status).toBe("Cancelled");
  expect(() => renew(d, s.id, c)).toThrow();
  enroll(d, m, day, c);
  expect(view().due).toBe(0);
  voidPayment(d, p.id, "Reversed");
  expect(view().due).toBe(100000);
  pay(d, id, 100000, "cash");
  expect(memberView(d, m).balance).toBe(600000);
  expect(
    d.admissionObligations.filter((a) => a.memberId === m.id),
  ).toHaveLength(1);
  validate(d);
});
test("cancellation ends assignment and void never reopens service charges", () => {
  const { d, s, id, view } = setup({ training: true });
  d.trainerAssignments.push({
    ...record(),
    trainerId: d.trainers[0].id,
    memberId: s.memberId,
    subscriptionId: s.id,
    assignedAt: new Date().toISOString(),
  });
  const p = pay(d, id, 1000000, "cash");
  cancel(d, s.id, "Relocated", true);
  expect(d.trainerAssignments.at(-1)?.endedAt).toBeTruthy();
  voidPayment(d, p.id, "Error");
  expect(view().due).toBe(200000);
  expect(view().invoice.totalPayable).toBe(1000000);
  validate(d);
});
