import { storageLimit, validate, raw } from "./storage";
import { seed, record } from "../data/demo";
import { admissionState } from "../utils/fees";
import { expiry } from "./ledger";
import type { FitZoneAppData as Data } from "../types";
export const limit = storageLimit;
export const sizeOf = (d: Data) => JSON.stringify(d).length * 2;
export const formatSize = (bytes: number) =>
  (bytes / 1024 / 1024).toFixed(2) + " MiB";
export function inspect(value: unknown) {
  if (
    !value ||
    typeof value !== "object" ||
    !("schemaVersion" in value) ||
    value.schemaVersion !== 2
  )
    throw Error("Incompatible backup. Choose a FitZone version 2 JSON file.");
  let d: Data;
  try {
    d = validate(value);
  } catch {
    throw Error(
      "Invalid backup. Check fields, identifiers, linked records and financial totals.",
    );
  }
  function check(ok: unknown) {
    if (!ok)
      throw Error(
        "Invalid backup. A reference, counter or financial snapshot is inconsistent.",
      );
  }
  check(Object.keys(value).every((k) => Object.hasOwn(d, k)));
  const ids = new Set([
    ...Object.values(d).flatMap((v) =>
      Array.isArray(v) ? v.map((x) => x.id) : [],
    ),
    d.settings.id,
  ]);
  for (const n of d.notifications) {
    if (n.relatedRecordId) check(ids.has(n.relatedRecordId));
    if (n.targetRoute) check(n.targetRoute.startsWith("/admin/"));
  }
  for (const a of d.activityLogs) if (a.entityId) check(ids.has(a.entityId));
  for (const a of d.admissionObligations) admissionState(d, a.memberId);
  check(d.counters.salary >= d.trainerSalaries.length);
  for (const t of d.trainers)
    if (t.maximumMembers)
      check(
        d.trainerAssignments.filter((a) => !a.endedAt && a.trainerId === t.id)
          .length <= t.maximumMembers,
      );
  for (const r of d.subscriptionRequests) {
    check(
      r.status === "approved" ||
        (!r.approvedMemberId && !r.approvedSubscriptionId),
    );
    if (r.approvedMemberId)
      check(d.members.some((m) => m.id === r.approvedMemberId));
  }
  for (const s of d.subscriptions) {
    if (s.actualStartDate)
      check(
        expiry(s.actualStartDate, s.durationMonths) === s.expiryDate &&
          s.actualStartDate >= s.requestedStartDate,
      );
    check(!!s.actualStartDate === !!s.activatedAt);
    const visited = new Set([s.id]);
    let parent = s.renewedFromId;
    while (parent) {
      check(!visited.has(parent));
      visited.add(parent);
      parent = d.subscriptions.find((x) => x.id === parent)?.renewedFromId;
    }
    const inv = d.invoices.find((i) => i.id === s.invoiceId)!;
    check(!!s.cancelledAt === !!inv.cancelledAt);
    for (const line of inv.items) {
      check((line.type === "admission") === !!line.admissionObligationId);
      if (line.admissionObligationId)
        check(
          d.admissionObligations.some(
            (a) =>
              a.id === line.admissionObligationId &&
              line.originalAmount <= a.originalFee,
          ),
        );
    }
    for (const p of d.payments.filter((x) => x.invoiceId === inv.id)) {
      const r = p.receiptSnapshot;
      check(
        r.memberCode ===
          d.members.find((m) => m.id === p.memberId)?.memberCode &&
          r.planName === s.planNameSnapshot &&
          r.discount === s.discountAmount &&
          r.personalTrainingFee === s.personalTrainingFee &&
          r.membershipFee === s.membershipFee &&
          r.admissionFee ===
            (inv.items.find((x) => x.type === "admission")?.netAmount ?? 0) &&
          r.paymentStatus ===
            (r.balanceAfterPayment ? "partially_paid" : "fully_paid"),
      );
      check(
        new Set(p.allocations.map((a) => a.invoiceItemId)).size ===
          p.allocations.length,
      );
      for (const a of p.allocations)
        check(
          inv.items.some(
            (x) => x.id === a.invoiceItemId && x.netAmount >= a.amount,
          ),
        );
    }
  }
  return d;
}
export function parseBackup(input: string) {
  let value: unknown;
  try {
    value = JSON.parse(input.replace(/^\uFEFF/, ""));
  } catch {
    throw Error("Unreadable JSON. Choose a complete backup file.");
  }
  return inspect(value);
}
export function exportBackup(d: Data) {
  const current = raw();
  if (!current || validate(JSON.parse(current)).revision !== d.revision)
    throw Error("Records changed. Reload before exporting.");
  const copy = validate(d);
  const stamp = new Date().toISOString();
  copy.settings.lastBackupAt = stamp;
  const file = new Blob([JSON.stringify(copy)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = "FitZone-" + stamp.replaceAll(":", "-") + ".json";
  try {
    a.click();
  } finally {
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  return stamp;
}
export type Operation = "restore" | "reset" | "clear";
export function replaceData(
  draft: Data,
  action: Operation,
  confirmed: boolean,
  phrase: string,
  source?: Data,
) {
  if (!confirmed || (action === "clear" && phrase !== "DELETE"))
    throw Error("Confirm replacement first. Clearing requires DELETE.");
  const next =
    action === "restore" ? inspect(source) : seed(action === "clear");
  if (action === "clear") next.plans = structuredClone(draft.plans);
  if (action === "restore")
    next.activityLogs.push({
      ...record(),
      action: "restore",
      entityType: "FitZoneAppData",
      description: "Restored version 2 backup",
    });
  Object.assign(draft, next);
}
