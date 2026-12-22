import { test, expect, beforeEach, vi } from "vitest";
import { load, save, raw, validate } from "../src/services/storage";
import { seed, nextCode } from "../src/data/demo";
import { review } from "../src/services/enrollment";
test("approval is atomic on quota failure and retry", () => {
  const d = load(),
    r = d.subscriptionRequests[0];
  const approve = () =>
    save(d, (draft) =>
      review(draft, r.id, {
        status: "approved",
        confirmed: true,
        choice: { planId: r.planId, training: false },
        start: r.requestedStartDate,
      }),
    );
  vi.mocked(localStorage.setItem).mockImplementationOnce(() => {
    throw new DOMException("quota", "QuotaExceededError");
  });
  expect(approve).toThrow(/full/);
  expect(load()).toEqual(d);
  const saved = approve();
  expect(saved.revision).toBe(d.revision + 1);
  expect(saved.members.length).toBe(d.members.length + 1);
  expect(approve).toThrow(/Reload/);
  expect(load()).toEqual(saved);
});
beforeEach(() => {
  const map = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: vi.fn((k: string, v: string) => map.set(k, v)),
  });
});
test("seed counts and first launch only", () => {
  const d = load();
  expect(
    [
      d.members,
      d.plans,
      d.trainers,
      d.invoices,
      d.subscriptions,
      d.payments,
      d.trainerSalaries,
      d.salaryPayments,
      d.subscriptionRequests,
      d.notifications,
    ].map((a) => a.length),
  ).toEqual([25, 4, 5, 35, 35, 45, 10, 12, 5, 5]);
  expect(load()).toEqual(d);
  expect(localStorage.setItem).toHaveBeenCalledTimes(1);
});
test("revision, counters, empty records survive load", () => {
  const d = load();
  save(d, (x) => {
    expect(nextCode(x, "member")).toBe("MEM-0026");
  });
  expect(load().counters.member).toBe(26);
  expect(() => save(d, () => {})).toThrow(/Reload/);
  save(load(), (x) => Object.assign(x, seed(true)));
  expect(load().members).toHaveLength(0);
});
test("invalid and quota writes preserve data", () => {
  const d = load(),
    before = raw();
  expect(() => save(d, (x) => x.payments[0].amount++)).toThrow();
  vi.mocked(localStorage.setItem).mockImplementation(() => {
    throw new DOMException("quota", "QuotaExceededError");
  });
  expect(() => save(d, (x) => x.members.pop())).toThrow();
  expect(() => save(d, () => {})).toThrow(/full/);
  expect(raw()).toBe(before);
});
test("corrupt storage preserved", () => {
  localStorage.setItem("fitzone_data_v2", "{");
  expect(() => load()).toThrow(/preserved/);
  expect(raw()).toBe("{");
});
test("reject duplicate IDs and invalid salary totals", () => {
  const d = seed();
  d.members.push(d.members[0]);
  expect(() => validate(d)).toThrow();
  d.members.pop();
  d.trainerSalaries[0].netSalary++;
  expect(() => validate(d)).toThrow();
});
