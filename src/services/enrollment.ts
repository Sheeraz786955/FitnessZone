import { record, nextCode } from "../data/demo";
import { Member as memberSchema, SubscriptionRequest } from "../schemas/models";
import {
  calculatePersonalTrainingFee,
  ensureAdmission,
  admissionState,
} from "../utils/fees";
import { today } from "../utils/date";
import type {
  FitZoneAppData as Data,
  Member,
  Subscription,
  InvoiceItem,
  Payment,
  Trainer,
} from "../types";

export type Person = Pick<
  Member,
  | "fullName"
  | "phone"
  | "joiningDate"
  | "email"
  | "gender"
  | "address"
  | "dateOfBirth"
  | "profilePhoto"
  | "notes"
  | "emergencyContact"
  | "emergencyPhone"
>;
export interface Choice {
  planId: string;
  training: boolean;
  trainerId?: string;
  discountType?: Subscription["discountType"];
  discountValue?: number;
  initial?: number;
  method?: Payment["method"];
}
export const normalize = (phone: string) =>
  phone.replace(/\D/g, "").replace(/^03/, "923");
export function matches(d: Data, phone: string, except?: string) {
  return d.members.filter(
    (m) => m.id !== except && normalize(m.phone) === normalize(phone),
  );
}
export function eligible(d: Data, t: Trainer) {
  return (
    t.status === "active" &&
    (!t.maximumMembers ||
      d.trainerAssignments.filter((a) => a.trainerId === t.id && !a.endedAt)
        .length < t.maximumMembers)
  );
}
export function quote(d: Data, c: Choice, memberId?: string) {
  const plan = d.plans.find((p) => p.id === c.planId && p.active);
  if (!plan) throw Error("Choose an available plan.");
  const { settings: s } = d;
  const admission =
    memberId && d.admissionObligations.some((a) => a.memberId === memberId)
      ? admissionState(d, memberId).chargeable
      : s.admissionFeeEnabled
        ? s.admissionFee
        : 0;
  const training = calculatePersonalTrainingFee(
    s,
    plan.durationMonths,
    c.training,
  );
  const value = c.discountValue ?? 0;
  if (
    !Number.isSafeInteger(value) ||
    value < 0 ||
    value > (c.discountType === "percentage" ? 100 : plan.price)
  )
    throw Error("Discount exceeds the membership fee or 100%.");
  const discount =
    c.discountType === "percentage"
      ? Math.round((plan.price * value) / 100)
      : c.discountType === "fixed"
        ? value
        : 0;
  const subtotal = plan.price + admission + training;
  return {
    plan,
    admission,
    training,
    discount,
    subtotal,
    total: subtotal - discount,
  };
}
export function apply(
  d: Data,
  person: Person,
  c: Choice,
  terms: boolean,
  message?: string,
) {
  if (!d.settings.publicSubscriptionsEnabled)
    throw Error("Applications are closed.");
  if (!terms || typeof c.training !== "boolean")
    throw Error("Confirm training and accept the terms.");
  if (person.joiningDate < today())
    throw Error("Select today or a future date.");
  if (
    c.trainerId &&
    (!c.training ||
      !d.trainers.some(
        (t) => t.id === c.trainerId && t.publicVisible && eligible(d, t),
      ))
  )
    throw Error("Preferred trainer unavailable.");
  const q = quote(d, { planId: c.planId, training: c.training });
  const r = SubscriptionRequest.parse({
    ...person,
    ...record(),
    requestCode: nextCode(d, "request"),
    requestedStartDate: person.joiningDate,
    planId: c.planId,
    personalTrainingRequested: c.training,
    preferredTrainerId: c.trainerId,
    message,
    termsAccepted: terms,
    status: "pending",
    quotedMembershipFee: q.plan.price,
    quotedAdmissionFee: q.admission,
    quotedTrainingFee: q.training,
  });
  d.subscriptionRequests.push(r);
  d.notifications.push({
    ...record(),
    type: "new_request",
    deduplicationKey: "request-" + r.id,
    title: "New membership request",
    message: r.fullName + " · " + q.plan.name,
    relatedRecordId: r.id,
    targetRoute: "/admin/requests",
    read: false,
  });
  return r.requestCode;
}
export function savePerson(d: Data, p: Person, confirmed = false, id?: string) {
  if (matches(d, p.phone, id).length && !confirmed)
    throw Error("Confirm the duplicate phone number.");
  const old = d.members.find((m) => m.id === id);
  if (id && !old) throw Error("Member not found.");
  const m = memberSchema.parse({
    ...(old ?? {
      ...record(),
      memberCode: nextCode(d, "member"),
      archived: false,
    }),
    ...p,
    updatedAt: new Date().toISOString(),
  });
  if (old) Object.assign(old, m);
  else d.members.push(m);
  return m;
}
export function enroll(d: Data, m: Member, start: string, c: Choice) {
  if (m.archived) throw Error("Restore this member before approval.");
  if (
    d.subscriptions.some(
      (s) =>
        s.memberId === m.id &&
        !s.cancelledAt &&
        (!s.expiryDate || s.expiryDate >= start),
    )
  )
    throw Error(
      "Another membership is pending or overlaps this date. Check the member profile.",
    );
  if (
    c.trainerId &&
    (!c.training ||
      !d.trainers.some((t) => t.id === c.trainerId && eligible(d, t)) ||
      d.trainerAssignments.some((a) => a.memberId === m.id && !a.endedAt))
  )
    throw Error("Check trainer availability and current assignments.");
  const { plan, admission, training, discount, subtotal, total } = quote(
    d,
    c,
    m.id,
  );
  const amount = c.initial ?? 0;
  if (!Number.isSafeInteger(amount) || amount < 0 || amount > total)
    throw Error("Initial payment exceeds the total payable.");
  const obligation = ensureAdmission(d, m.id),
    s = record(),
    inv = record(),
    memberId = m.id,
    invoiceNumber = nextCode(d, "invoice"),
    now = s.createdAt;
  d.subscriptions.push({
    ...s,
    subscriptionCode: nextCode(d, "subscription"),
    memberId,
    planId: plan.id,
    invoiceId: inv.id,
    planNameSnapshot: plan.name,
    durationMonths: plan.durationMonths,
    membershipFee: plan.price,
    personalTrainingEnabled: c.training,
    trainerMonthlyFeeSnapshot: d.settings.personalTrainerMonthlyFee,
    personalTrainingFee: training,
    discountType: c.discountType ?? "none",
    discountValue: c.discountValue ?? 0,
    discountAmount: discount,
    requestedStartDate: start,
    approvedAt: now,
  });
  const items: InvoiceItem[] = [];
  function item(
    type: InvoiceItem["type"],
    description: string,
    originalAmount: number,
    discountAmount = 0,
  ) {
    items.push({
      id: crypto.randomUUID(),
      type,
      description,
      originalAmount,
      discountAmount,
      netAmount: originalAmount - discountAmount,
      closedAmount: 0,
      ...(type === "admission" && { admissionObligationId: obligation.id }),
    });
  }
  if (admission) item("admission", "Admission", admission);
  item("membership", plan.name, plan.price, discount);
  if (c.training) item("personal_training", "Personal training", training);
  d.invoices.push({
    ...inv,
    invoiceNumber,
    memberId,
    subscriptionId: s.id,
    items,
    subtotal,
    totalDiscount: discount,
    totalPayable: total,
    issuedAt: now,
  });
  if (c.trainerId)
    d.trainerAssignments.push({
      ...record(),
      trainerId: c.trainerId,
      memberId,
      subscriptionId: s.id,
      assignedAt: now,
    });
  if (amount) {
    let remaining = amount;
    const allocations = items
      .map((i) => {
        const paid = Math.min(remaining, i.netAmount);
        remaining -= paid;
        return { invoiceItemId: i.id, amount: paid };
      })
      .filter((x) => x.amount);
    const g = d.settings;
    d.payments.push({
      ...record(),
      memberId,
      invoiceId: inv.id,
      paymentCode: nextCode(d, "payment"),
      receiptNumber: nextCode(d, "receipt"),
      amount,
      allocations,
      method: c.method ?? "cash",
      paymentDate: today(),
      receiptSnapshot: {
        gymName: g.gymName,
        gymAddress: g.address,
        gymPhone: g.phone,
        memberName: m.fullName,
        memberCode: m.memberCode,
        invoiceNumber,
        planName: plan.name,
        membershipFee: plan.price,
        admissionFee: admission,
        personalTrainingFee: training,
        discount,
        totalPayable: total,
        previousPayments: 0,
        currentPayment: amount,
        balanceAfterPayment: total - amount,
        paymentStatus: amount === total ? "fully_paid" : "partially_paid",
        receiptFooter: g.receiptFooter,
      },
    });
  }
  return s.id;
}
type Decision =
  | {
      status: "approved";
      memberId?: string;
      confirmed: boolean;
      choice: Choice;
      start: string;
    }
  | { status: "rejected" | "cancelled"; reason?: string };
export function review(d: Data, id: string, decision: Decision) {
  const r = d.subscriptionRequests.find((x) => x.id === id);
  if (!r || r.status !== "pending")
    throw Error("This application is no longer pending.");
  if (decision.status === "approved") {
    const { choice, start, memberId, confirmed } = decision;
    if (!confirmed || choice.initial)
      throw Error("Confirm details and pricing without payment.");
    const { fullName, phone, email, gender, address, dateOfBirth } = r;
    const m = memberId
      ? d.members.find((x) => x.id === memberId)
      : savePerson(
          d,
          {
            fullName,
            phone,
            email,
            gender,
            address,
            dateOfBirth,
            joiningDate: start,
          },
          confirmed,
        );
    if (!m) throw Error("Member not found.");
    r.approvedSubscriptionId = enroll(d, m, start, choice);
    r.approvedMemberId = m.id;
  } else if (decision.status === "rejected") {
    if (!decision.reason?.trim()) throw Error("Enter a rejection reason.");
    r.rejectionReason = decision.reason.trim();
  }
  r.status = decision.status;
  r.updatedAt = r.reviewedAt = new Date().toISOString();
  for (const n of d.notifications)
    if (n.relatedRecordId === id && n.type === "new_request") {
      n.read = true;
      n.resolvedAt = n.updatedAt = r.updatedAt;
    }
  d.activityLogs.push({
    ...record(),
    entityType: "SubscriptionRequest",
    entityId: id,
    action: r.status,
    description: r.requestCode + " · " + r.status,
  });
}
export function archive(d: Data, id: string, archived: boolean) {
  const m = d.members.find((x) => x.id === id);
  if (!m) throw Error("Member not found.");
  if (
    archived &&
    d.subscriptions.some(
      (s) =>
        s.memberId === id &&
        !s.cancelledAt &&
        (!s.expiryDate || s.expiryDate >= today()),
    )
  )
    throw Error("Complete or cancel outstanding memberships before archiving.");
  m.archived = archived;
  m.updatedAt = new Date().toISOString();
  m.archivedAt = archived ? m.updatedAt : undefined;
  d.activityLogs.push({
    ...record(),
    action: archived ? "archive" : "restore",
    entityType: "Member",
    entityId: id,
    description: m.memberCode,
  });
}
