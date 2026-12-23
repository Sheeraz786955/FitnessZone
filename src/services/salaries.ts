import type {
  FitZoneAppData as Data,
  TrainerSalary,
  Trainer,
  SalaryPayment,
} from "../types";
import {
  TrainerSalary as salarySchema,
  SalaryPayment as paymentSchema,
} from "../schemas/models";
import { record, nextCode } from "../data/demo";
import { today } from "../utils/date";
export function calculateSalary(base: number, bonus = 0, deduction = 0) {
  if (
    ![base, bonus, deduction, base + bonus].every(
      (n) => Number.isSafeInteger(n) && n >= 0,
    )
  )
    throw Error("Salary amounts must be nonnegative integer paisa.");
  if (deduction > base + bonus)
    throw Error("Deduction exceeds base salary plus bonus.");
  return base + bonus - deduction;
}
export function salaryState(d: Data, s: TrainerSalary) {
  const payments = d.salaryPayments.filter((p) => p.salaryId === s.id);
  const paid = payments.reduce((n, p) => (p.voidedAt ? n : n + p.amount), 0),
    balance = s.netSalary - paid;
  return {
    payments,
    paid,
    balance,
    status: !balance ? "Paid" : paid ? "Partial" : "Unpaid",
  };
}
export const payrollEligible = (t: Trainer, month: string) =>
  t.status === "active" && t.joiningDate.slice(0, 7) <= month;
type Amounts = Pick<
  TrainerSalary,
  "baseSalary" | "bonus" | "deduction" | "notes"
>;
export function generate(
  d: Data,
  salaryMonth: string,
  id?: string,
  amounts?: Amounts,
) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(salaryMonth))
    throw Error("Select a valid salary month.");
  const trainers = d.trainers.filter(
    (t) =>
      (!id || t.id === id) &&
      payrollEligible(t, salaryMonth) &&
      !d.trainerSalaries.some(
        (s) => s.trainerId === t.id && s.salaryMonth === salaryMonth,
      ),
  );
  if (!trainers.length)
    throw Error("No missing salary records for eligible trainers this month.");
  for (const t of trainers) {
    const a =
      id && amounts
        ? amounts
        : { baseSalary: t.monthlySalary, bonus: 0, deduction: 0 };
    const netSalary = calculateSalary(a.baseSalary, a.bonus, a.deduction);
    d.trainerSalaries.push(
      salarySchema.parse({
        ...a,
        ...record(),
        trainerId: t.id,
        salaryMonth,
        netSalary,
      }),
    );
    nextCode(d, "salary");
  }
  return trainers.length;
}
export function adjust(d: Data, id: string, a: Amounts) {
  const s = d.trainerSalaries.find((x) => x.id === id);
  if (!s || salaryState(d, s).payments.length)
    throw Error("Salary amounts are locked after the first payment.");
  const netSalary = calculateSalary(a.baseSalary, a.bonus, a.deduction);
  Object.assign(
    s,
    salarySchema.parse({
      ...s,
      baseSalary: a.baseSalary,
      bonus: a.bonus,
      deduction: a.deduction,
      notes: a.notes,
      netSalary,
      updatedAt: new Date().toISOString(),
    }),
  );
}
export function paySalary(
  d: Data,
  id: string,
  amount: number,
  method: SalaryPayment["method"],
  paymentDate: string,
  notes?: string,
) {
  const s = d.trainerSalaries.find((x) => x.id === id);
  if (
    !s ||
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount > salaryState(d, s).balance
  )
    throw Error(
      "Enter a positive payment within the outstanding salary balance.",
    );
  if (paymentDate > today())
    throw Error("Payment date cannot be in the future.");
  const payment = paymentSchema.parse({
    ...record(),
    salaryId: id,
    trainerId: s.trainerId,
    amount,
    method,
    paymentDate,
    notes,
  });
  d.salaryPayments.push(payment);
  return payment.id;
}
export function voidSalary(d: Data, id: string, reason: string) {
  const p = d.salaryPayments.find((x) => x.id === id);
  if (!p || p.voidedAt || !reason.trim())
    throw Error("Select a valid payment and provide a void reason.");
  p.voidReason = reason.trim();
  p.voidedAt = p.updatedAt = new Date().toISOString();
  d.activityLogs.push({
    ...record(),
    action: "void",
    entityType: "SalaryPayment",
    entityId: id,
    description: p.voidReason,
  });
}
