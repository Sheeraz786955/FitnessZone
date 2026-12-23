import { expect, test } from "vitest";
import { seed } from "../src/data/demo";
import {
  saveTrainer,
  assignTrainer,
  eligible,
  loadCount,
} from "../src/services/trainers";
import { savePerson, enroll } from "../src/services/enrollment";
import { term, evaluate, pay } from "../src/services/ledger";
import { validate } from "../src/services/storage";
import {
  generate,
  adjust,
  paySalary,
  voidSalary,
  calculateSalary,
  salaryState,
} from "../src/services/salaries";
import { today } from "../src/utils/date";
const date = today();
test("capacity, assignment history and access when inactive", () => {
  const d = seed(),
    id = saveTrainer(d, {
      ...d.trainers[0],
      fullName: "New trainer",
      maximumMembers: 1,
    });
  const t = d.trainers.at(-1)!;
  expect(t.trainerCode).toBe("TRN-0006");
  const m = savePerson(d, {
    fullName: "Test Member",
    phone: "03001234569",
    joiningDate: date,
  });
  const sub = enroll(d, m, date, {
    planId: d.plans[0].id,
    training: true,
    initial: 1000000,
  });
  const s = d.subscriptions.at(-1)!;
  expect(term(d, s).status).toBe("Awaiting trainer");
  assignTrainer(d, sub, id);
  evaluate(d);
  expect(term(d, s).status).toBe("Active");
  const start = s.actualStartDate;
  expect(eligible(d, t)).toBe(false);
  const other = d.trainerAssignments[0];
  expect(() => assignTrainer(d, other.subscriptionId, id)).toThrow();
  expect(other.endedAt).toBeUndefined();
  saveTrainer(d, { ...t, status: "inactive" }, id);
  expect(term(d, s).status).toBe("Active");
  assignTrainer(d, sub, d.trainers[1].id);
  expect(loadCount(d, id)).toBe(0);
  expect(() => assignTrainer(d, sub, id)).toThrow();
  assignTrainer(d, sub);
  expect(
    d.trainerAssignments.filter((a) => a.memberId === m.id && a.endedAt),
  ).toHaveLength(2);
  expect(s.actualStartDate).toBe(start);
  validate(d);
});
test("inactive trainer blocks first activation and archive keeps history", () => {
  const d = seed(),
    t = d.trainers[0];
  const m = savePerson(d, {
    fullName: "New Member",
    phone: "03001234569",
    joiningDate: date,
  });
  enroll(d, m, date, {
    planId: d.plans[0].id,
    trainerId: t.id,
    training: true,
  });
  saveTrainer(d, { ...t, status: "archived" }, t.id);
  expect(eligible(d, t)).toBe(false);
  const sub = d.subscriptions.at(-1)!;
  pay(d, sub.invoiceId, 1000000, "cash");
  expect(term(d, sub).status).toBe("Awaiting trainer");
  expect(sub.activatedAt).toBeUndefined();
  expect(d.trainerAssignments.some((a) => a.trainerId === t.id)).toBe(true);
  validate(d);
});
test("salary generation is unique and preserves snapshots", () => {
  const d = seed(),
    t = d.trainers[0],
    month = "2030-01";
  generate(d, month, t.id);
  const s = d.trainerSalaries.at(-1)!,
    base = t.monthlySalary;
  saveTrainer(d, { ...t, monthlySalary: 100 }, t.id);
  expect(s.baseSalary).toBe(base);
  expect(() => generate(d, month, t.id)).toThrow();
  saveTrainer(d, { ...d.trainers[1], status: "inactive" }, d.trainers[1].id);
  expect(generate(d, month)).toBe(3);
  expect(() => generate(d, month)).toThrow();
  expect(() => generate(d, "1900-01")).toThrow();
  validate(d);
});
test("adjustments, payment validation, void and separation from member collections", () => {
  const d = seed(),
    before = JSON.stringify(d.payments);
  generate(d, "2030-02", d.trainers[0].id);
  const s = d.trainerSalaries.at(-1)!,
    values = { baseSalary: 4000000, bonus: 300000, deduction: 100000 };
  adjust(d, s.id, values);
  expect(s.netSalary).toBe(4200000);
  for (const amount of [-1, 0, 4200001, 1.2])
    expect(() => paySalary(d, s.id, amount, "cash", date)).toThrow();
  expect(() => paySalary(d, s.id, 1, "cash", "2999-12-31")).toThrow();
  const p = paySalary(d, s.id, 2000000, "cash", date);
  expect(salaryState(d, s).status).toBe("Partial");
  expect(() => adjust(d, s.id, values)).toThrow();
  paySalary(d, s.id, 2200000, "bank_transfer", date);
  expect(salaryState(d, s).balance).toBe(0);
  expect(() => voidSalary(d, p, " ")).toThrow();
  voidSalary(d, p, "Reversal");
  expect(() => voidSalary(d, p, "Again")).toThrow();
  expect(salaryState(d, s).balance).toBe(2000000);
  expect(JSON.stringify(d.payments)).toBe(before);
  validate(d);
});
test("deductions capped at gross", () => {
  expect(calculateSalary(100, 50, 150)).toBe(0);
  expect(() => calculateSalary(100, 50, 151)).toThrow();
  expect(() => calculateSalary(-1, 50, 1)).toThrow();
});
