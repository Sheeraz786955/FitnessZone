import { test, expect } from "vitest";
import { seed } from "../src/data/demo";
import {
  apply,
  savePerson,
  enroll,
  review,
  archive,
} from "../src/services/enrollment";
import { validate } from "../src/services/storage";
import { today } from "../src/utils/date";
const person = {
  fullName: "Test Person",
  phone: "03001234567",
  joiningDate: today(),
};
test("public gates and validation", () => {
  const d = seed(),
    c = { planId: d.plans[0].id, training: false };
  expect(() => apply(d, person, c, false)).toThrow();
  expect(() =>
    apply(d, { ...person, dateOfBirth: today() }, c, true),
  ).toThrow();
  expect(() => apply(d, { ...person, phone: "1" }, c, true)).toThrow();
  d.plans[0].active = false;
  expect(() => apply(d, person, c, true)).toThrow();
  d.settings.publicSubscriptionsEnabled = false;
  expect(() =>
    apply(d, person, { ...c, planId: d.plans[1].id }, true),
  ).toThrow();
});
test("approval only once, no activation, independent quote and snapshot", () => {
  const d = seed(),
    choice = {
      planId: d.plans[1].id,
      training: true,
      trainerId: d.trainers[0].id,
    };
  apply(d, person, choice, true);
  const r = d.subscriptionRequests.at(-1)!;
  expect(r.status).toBe("pending");
  expect(d.members).toHaveLength(25);
  d.plans[1].price += 100;
  const decision = {
    status: "approved",
    choice,
    start: today(),
    confirmed: true,
  } as const;
  review(d, r.id, decision);
  expect(() => review(d, r.id, decision)).toThrow();
  expect(d.members.at(-1)?.memberCode).toBe("MEM-0026");
  expect(d.subscriptions.at(-1)?.activatedAt).toBeUndefined();
  expect(d.subscriptions.at(-1)?.membershipFee).toBe(
    r.quotedMembershipFee + 100,
  );
  expect(d.invoices.at(-1)?.totalPayable).toBe(2450100);
  expect(d.invoices).toHaveLength(36);
  expect(d.trainerAssignments.at(-1)?.memberId).toBe(r.approvedMemberId);
  validate(d);
});
test("link previously settled expired member without recharging", () => {
  const d = seed(),
    m = d.members[10],
    choice = { planId: d.plans[0].id, training: false };
  review(d, d.subscriptionRequests[0].id, {
    status: "approved",
    memberId: m.id,
    choice,
    start: today(),
    confirmed: true,
  });
  expect(d.members).toHaveLength(25);
  expect(d.invoices.at(-1)?.totalPayable).toBe(500000);
  expect(() => archive(d, m.id, true)).toThrow();
  validate(d);
});
test("walk-in snapshot, discounted invoice, allocation and duplicate confirmation", () => {
  const d = seed(),
    m = savePerson(d, person);
  expect(() => savePerson(d, { ...person, phone: "+923001234567" })).toThrow();
  const c = {
    planId: d.plans[0].id,
    training: false,
    discountType: "percentage",
    discountValue: 10,
  } as const;
  expect(() => enroll(d, m, today(), { ...c, initial: 650001 })).toThrow();
  enroll(d, m, today(), { ...c, initial: 300000 });
  expect(d.invoices.at(-1)?.totalPayable).toBe(650000);
  expect(d.payments.at(-1)?.allocations.map((x) => x.amount)).toEqual([
    200000, 100000,
  ]);
  expect(() => enroll(d, m, today(), c)).toThrow();
  validate(d);
});
test("archive and restore keep all history", () => {
  const d = seed(),
    m = d.members[10],
    before = JSON.stringify([d.payments, d.subscriptions, d.invoices]);
  archive(d, m.id, true);
  archive(d, m.id, false);
  expect(JSON.stringify([d.payments, d.subscriptions, d.invoices])).toBe(
    before,
  );
  validate(d);
});
test("mandatory rejection reason and final decisions", () => {
  const d = seed(),
    id = d.subscriptionRequests[0].id;
  expect(() => review(d, id, { status: "rejected", reason: " " })).toThrow();
  review(d, id, { status: "rejected", reason: "Incomplete" });
  expect(() => review(d, id, { status: "cancelled" })).toThrow();
  review(d, d.subscriptionRequests[1].id, { status: "cancelled" });
  validate(d);
});
