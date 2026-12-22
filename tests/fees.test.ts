import { test, expect } from "vitest";
import { seed } from "../src/data/demo";
import {
  admissionState,
  ensureAdmission,
  calculatePersonalTrainingFee,
  waiveAdmission,
  paisa,
} from "../src/utils/fees";
import { validate } from "../src/services/storage";
test("four durations, prices and separate coaching", () => {
  const d = seed();
  expect(
    d.plans.map((p) => [
      p.durationMonths,
      p.price,
      calculatePersonalTrainingFee(d.settings, p.durationMonths),
    ]),
  ).toEqual([
    [1, 500000, 300000],
    [3, 1350000, 900000],
    [6, 2550000, 1800000],
    [12, 4800000, 3600000],
  ]);
  expect(paisa("10.01")).toBe(1001);
  expect(() => paisa("10.001")).toThrow();
  d.settings.personalTrainingEnabled = false;
  expect(() => calculatePersonalTrainingFee(d.settings, 1)).toThrow();
  expect(calculatePersonalTrainingFee(d.settings, 1, false)).toBe(0);
});
test("partial admission, no duplicate billing, waiver", () => {
  const d = seed(),
    id = d.members[20].id;
  expect(admissionState(d, id)).toEqual({
    allocated: 100000,
    billed: 100000,
    balance: 100000,
    chargeable: 0,
  });
  expect(() => waiveAdmission(d, id, " ")).toThrow();
  waiveAdmission(d, id, "Approved");
  expect(admissionState(d, id).balance).toBe(0);
  expect(() => waiveAdmission(d, id, "Again")).toThrow();
  validate(d);
});
test("cancelled invoice credits prior payments and void reopens", () => {
  const d = seed(),
    id = d.members[21].id;
  d.invoices.find((i) => i.memberId === id)!.cancelledAt =
    new Date().toISOString();
  expect(admissionState(d, id).chargeable).toBe(100000);
  d.payments.find((p) => p.memberId === id)!.voidedAt =
    new Date().toISOString();
  expect(admissionState(d, id).chargeable).toBe(200000);
});
test("new obligation only once, historical amounts preserved", () => {
  const d = seed(),
    id = crypto.randomUUID();
  d.members.push({ ...d.members[0], id });
  d.settings.admissionFeeEnabled = false;
  expect(ensureAdmission(d, id).originalFee).toBe(0);
  d.settings.admissionFeeEnabled = true;
  d.settings.admissionFee = 900000;
  expect(ensureAdmission(d, id).originalFee).toBe(0);
  expect(d.admissionObligations).toHaveLength(26);
  for (const m of d.members.slice(0, 2))
    expect(admissionState(d, m.id).balance).toBe(0);
});
