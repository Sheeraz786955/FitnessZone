import { test, expect, vi, beforeEach } from "vitest";
import { load, save, raw, keys } from "../src/services/storage";
import { inspect, parseBackup, replaceData } from "../src/services/backup";
import { seed } from "../src/data/demo";
import { enroll, savePerson, quote } from "../src/services/enrollment";
import { today } from "../src/utils/date";
import { reminders, templates } from "../src/services/reminders";
import { validate } from "../src/services/storage";
import type { FitZoneAppData } from "../src/types";
beforeEach(() => {
  const map = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: vi.fn((k: string, v: string) => map.set(k, v)),
  });
});
test("round trip and replace without merging or changing session", () => {
  const d = load(),
    other = seed();
  reminders(other);
  localStorage.setItem(keys.auth, "true");
  const next = save(d, (x) =>
    replaceData(x, "restore", true, "", parseBackup(JSON.stringify(other))),
  );
  expect(next.members).toEqual(other.members);
  expect(next.payments).toEqual(other.payments);
  expect(next.activityLogs.at(-1)?.action).toBe("restore");
  expect(localStorage.getItem(keys.auth)).toBe("true");
  expect(load()).toEqual(next);
});
test("invalid files cannot change current records", () => {
  const d = load(),
    initial = raw();
  expect(() => parseBackup("{")).toThrow();
  const damages: ((x: FitZoneAppData) => unknown)[] = [
    (x) => Object.assign(x, { schemaVersion: 1 }),
    (x) => x.members.push(x.members[0]),
    (x) => x.members.pop(),
    (x) => x.invoices[0].subtotal++,
    (x) => x.payments[0].receiptSnapshot.admissionFee++,
    (x) => x.payments[0].allocations[0].amount++,
    (x) => (x.counters.member = 0),
    (x) => x.trainerSalaries[0].netSalary++,
    (x) => x.plans.pop(),
    (x) => (x.settings.closingTime = "00:00"),
    (x) => (x.trainerAssignments[0].trainerId = crypto.randomUUID()),
    (x) => (x.subscriptions[0].renewedFromId = x.subscriptions[0].id),
  ];
  for (const damage of damages) {
    const file = structuredClone(d);
    damage(file);
    expect(() =>
      save(d, (x) => replaceData(x, "restore", true, "", file)),
    ).toThrow();
    expect(raw()).toEqual(initial);
  }
});
test("reset and clear are guarded, quota-safe and do not reseed", () => {
  const d = load(),
    initial = raw();
  expect(() => save(d, (x) => replaceData(x, "reset", false, ""))).toThrow();
  expect(() =>
    save(d, (x) => replaceData(x, "clear", true, "delete")),
  ).toThrow();
  vi.mocked(localStorage.setItem).mockImplementationOnce(() => {
    throw Error("Quota");
  });
  expect(() =>
    save(d, (x) => replaceData(x, "restore", true, "", seed(true))),
  ).toThrow(/full/);
  expect(raw()).toBe(initial);
  const cleared = save(d, (x) => replaceData(x, "clear", true, "DELETE"));
  expect(load().members).toHaveLength(0);
  expect(cleared.plans).toEqual(d.plans);
  expect(cleared.settings.receiptFooter).toBe(
    "Thank you for choosing FitZone Fitness.",
  );
  const reset = save(cleared, (x) => replaceData(x, "reset", true, ""));
  expect(reset.members).toHaveLength(25);
  expect(reset.members[0].id).not.toBe(d.members[0].id);
});
test("new pricing and receipt branding preserve prior snapshots", () => {
  const d = seed(),
    old = structuredClone(d);
  Object.assign(d.settings, {
    gymName: "Peak Club",
    phone: "03001112222",
    email: "peak@example.com",
    receiptFooter: "Visit again",
    personalTrainerMonthlyFee: 250000,
    admissionFee: 90000,
  });
  d.plans[0].price = 400000;
  const m = savePerson(d, {
    fullName: "Demo Member",
    phone: "03001234567",
    joiningDate: today(),
  });
  const c = { planId: d.plans[0].id, training: true };
  expect(quote(d, c).total).toBe(740000);
  enroll(d, m, today(), { ...c, initial: 50000 });
  expect(d.payments.at(-1)?.receiptSnapshot).toMatchObject({
    gymName: "Peak Club",
    gymEmail: "peak@example.com",
    gymPhone: "03001112222",
    receiptFooter: "Visit again",
    membershipFee: 400000,
    admissionFee: 90000,
    personalTrainingFee: 250000,
  });
  expect(templates(d, m).Approval).toContain("03001112222");
  expect(d.payments.slice(0, -1)).toEqual(old.payments);
  expect(d.subscriptions.slice(0, -1)).toEqual(old.subscriptions);
  expect(d.admissionObligations.slice(0, -1)).toEqual(old.admissionObligations);
  expect(inspect(validate(d)).payments).toEqual(d.payments);
});
