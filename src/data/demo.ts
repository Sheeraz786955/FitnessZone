import { addMonths, addDays, formatISO, parseISO } from "date-fns";
import { today } from "../utils/date";
import { standards } from "../constants/plans";
import type { FitZoneAppData, MembershipPlan, InvoiceItem } from "../types";
export const record = (stamp = new Date().toISOString()) => ({
  id: crypto.randomUUID(),
  createdAt: stamp,
  updatedAt: stamp,
});
export function nextCode(
  d: FitZoneAppData,
  key: keyof FitZoneAppData["counters"],
) {
  const prefix = {
    member: "MEM",
    trainer: "TRN",
    payment: "PAY",
    receipt: "RCT",
    request: "REQ",
    invoice: "INV",
    subscription: "SUB",
    salary: "SAL",
  };
  return prefix[key] + "-" + String(++d.counters[key]).padStart(4, "0");
}
const iso = (date: Date) => formatISO(date, { representation: "date" });
const stamp = (date: string) => date + "T00:00:00+05:00";
export function seed(empty = false) {
  const now = new Date().toISOString(),
    base = parseISO(today()),
    day = (n: number) => iso(addDays(base, n));
  const d: FitZoneAppData = {
    createdAt: now,
    updatedAt: now,
    schemaVersion: 2,
    revision: 1,
    initialized: true,
    counters: {
      member: 0,
      trainer: 0,
      payment: 0,
      receipt: 0,
      request: 0,
      invoice: 0,
      subscription: 0,
      salary: 0,
    },
    members: [],
    trainers: [],
    subscriptions: [],
    invoices: [],
    payments: [],
    trainerAssignments: [],
    trainerSalaries: [],
    salaryPayments: [],
    admissionObligations: [],
    subscriptionRequests: [],
    activityLogs: [],
    notifications: [],
    plans: (Object.keys(standards) as MembershipPlan["planType"][]).map(
      (planType) => {
        const [name, durationMonths, price] = standards[planType];
        return {
          ...record(),
          name,
          durationMonths,
          price,
          planType,
          active: true,
          featured: durationMonths === 3,
          description: name + " gym access",
          benefits: ["Gym floor access"],
        };
      },
    ),
    settings: {
      ...record(),
      gymName: "FitZone Fitness",
      tagline: "Train. Transform. Achieve.",
      description:
        "Start with a warm-up, move to the weights and finish with a stretch. Our gym brings strength and cardio equipment together on one floor, with room for independent workouts and one-on-one coaching.",
      phone: "03000000000",
      email: "gym@example.com",
      address: "12 Example Road, Karachi",
      whatsappNumber: "923000000000",
      openingTime: "06:00",
      closingTime: "23:00",
      currency: "PKR",
      language: "English",
      timezone: "Asia/Karachi",
      theme: "dark-blue",
      admissionFeeEnabled: true,
      admissionFee: 200000,
      personalTrainingEnabled: true,
      personalTrainerMonthlyFee: 300000,
      expiryReminderDays: 7,
      backupReminderDays: 7,
      publicSubscriptionsEnabled: true,
      facilities: [],
      benefits: [],
      faqs: [],
      receiptFooter: "Thank you for choosing FitZone Fitness.",
    },
  };
  if (empty) return d;
  const phone = (i: number) => String(3000000000 + i).padStart(11, "0");
  for (const [i, fullName] of [
    "Amna Noor",
    "Saad Ali",
    "Rida Shah",
    "Zain Malik",
    "Hina Akram",
  ].entries()) {
    const trainerId = crypto.randomUUID(),
      baseSalary = 5000000 + i * 100000;
    d.trainers.push({
      ...record(stamp(day(-600))),
      id: trainerId,
      trainerCode: nextCode(d, "trainer"),
      fullName,
      phone: phone(40 + i),
      specializations: ["strength"],
      joiningDate: day(-600),
      monthlySalary: baseSalary,
      status: "active",
      publicVisible: true,
    });
    for (const offset of [-1, 0]) {
      const salaryMonth = iso(addMonths(base, offset)).slice(0, 7),
        paymentDate = salaryMonth + "-01",
        at = stamp(paymentDate),
        salaryId = crypto.randomUUID();
      nextCode(d, "salary");
      d.trainerSalaries.push({
        ...record(at),
        id: salaryId,
        trainerId,
        salaryMonth,
        baseSalary,
        bonus: 0,
        deduction: 0,
        netSalary: baseSalary,
      });
      for (const amount of offset && i < 2
        ? [baseSalary / 2, baseSalary / 2]
        : [offset ? baseSalary : baseSalary / 2])
        d.salaryPayments.push({
          ...record(at),
          trainerId,
          salaryId,
          amount,
          method: "cash",
          paymentDate,
        });
    }
    const plan = d.plans[i % 4],
      req = {
        ...record(),
        requestCode: nextCode(d, "request"),
        fullName: [
          "Zoya Khan",
          "Bilal Umar",
          "Ali Raza",
          "Maya Noor",
          "Hira Zia",
        ][i],
        phone: phone(50 + i),
        planId: plan.id,
        requestedStartDate: day(i + 1),
        personalTrainingRequested: false,
        quotedMembershipFee: plan.price,
        quotedAdmissionFee: 200000,
        quotedTrainingFee: 0,
        termsAccepted: true,
        status: "pending",
      } as const;
    d.subscriptionRequests.push(req);
    d.notifications.push({
      ...record(),
      type: "new_request",
      deduplicationKey: "request-" + req.id,
      title: "New membership request",
      message: req.fullName + " • " + plan.name,
      read: false,
      relatedRecordId: req.id,
      targetRoute: "/admin/requests",
    });
  }
  for (let i = 0; i < 25; i++) {
    const fullName =
        ["Aisha", "Omar", "Nadia", "Hamza", "Sara"][i % 5] +
        " " +
        ["Ali", "Shah", "Noor", "Khan", "Aziz"][Math.floor(i / 5)],
      memberCode = nextCode(d, "member"),
      memberId = crypto.randomUUID(),
      joiningDate = day(i < 10 ? -65 : i === 10 ? -50 : i === 12 ? -25 : -10),
      first = stamp(joiningDate);
    d.members.push({
      ...record(first),
      id: memberId,
      memberCode,
      fullName,
      joiningDate,
      phone: phone(i),
      archived: false,
    });
    const obligation = record(first),
      waived = i % 6 === 0;
    d.admissionObligations.push({
      ...obligation,
      memberId,
      originalFee: 200000,
      waivedAmount: waived ? 200000 : 0,
      ...(waived && { waiverReason: "Opening offer", waivedAt: first }),
    });
    for (let term = 0; term < (i < 10 ? 2 : 1); term++) {
      const plan =
          d.plans[(!term && i < 10) || i === 10 || i === 12 ? 0 : i % 4],
        paymentDate = term ? day(-10) : joiningDate,
        at = stamp(paymentDate),
        future = i === 19,
        partial = i >= 20,
        cancelled = i === 24,
        training = i >= 13 && i <= 17,
        active = !future && !partial;
      const requestedStartDate = future ? day(4) : paymentDate,
        subscriptionId = crypto.randomUUID(),
        invoiceId = crypto.randomUUID(),
        invoiceNumber = nextCode(d, "invoice"),
        membershipFee = plan.price,
        admissionFee = term || waived ? 0 : 200000,
        personalTrainingFee = training ? 300000 * plan.durationMonths : 0,
        totalPayable = membershipFee + admissionFee + personalTrainingFee;
      d.subscriptions.push({
        ...record(at),
        id: subscriptionId,
        subscriptionCode: nextCode(d, "subscription"),
        memberId,
        planId: plan.id,
        invoiceId,
        planNameSnapshot: plan.name,
        durationMonths: plan.durationMonths,
        membershipFee,
        personalTrainingEnabled: training,
        trainerMonthlyFeeSnapshot: 300000,
        personalTrainingFee,
        discountType: "none",
        discountValue: 0,
        discountAmount: 0,
        requestedStartDate,
        approvedAt: at,
        ...(active && {
          actualStartDate: requestedStartDate,
          activatedAt: at,
          expiryDate: iso(
            addDays(
              addMonths(parseISO(requestedStartDate), plan.durationMonths),
              -1,
            ),
          ),
        }),
        ...(term && { renewedFromId: d.subscriptions.at(-1)!.id }),
        ...(cancelled && {
          cancelledAt: now,
          cancellationReason: "Relocation",
        }),
      });
      if (training)
        d.trainerAssignments.push({
          ...record(at),
          memberId,
          subscriptionId,
          trainerId: d.trainers[i % 5].id,
          assignedAt: at,
        });
      const items: InvoiceItem[] = [];
      function item(type: InvoiceItem["type"], amount: number) {
        if (amount)
          items.push({
            id: crypto.randomUUID(),
            type,
            description: type,
            originalAmount: amount,
            netAmount: amount,
            discountAmount: 0,
            closedAmount: cancelled ? amount - 100000 : 0,
            ...(type === "admission" && {
              admissionObligationId: obligation.id,
            }),
          });
      }
      item("admission", admissionFee);
      item("membership", membershipFee);
      item("personal_training", personalTrainingFee);
      d.invoices.push({
        ...record(at),
        id: invoiceId,
        memberId,
        subscriptionId,
        invoiceNumber,
        items,
        subtotal: totalPayable,
        totalDiscount: 0,
        totalPayable,
        issuedAt: at,
        ...(cancelled && { cancelledAt: now }),
      });
      let previousPayments = 0;
      for (const amount of partial
        ? [100000]
        : i < 10 && !term
          ? [100000, totalPayable - 100000]
          : [totalPayable]) {
        let skip = previousPayments,
          left = amount;
        const allocations = items
          .map((x) => {
            const n = Math.min(left, Math.max(0, x.netAmount - skip));
            skip = Math.max(0, skip - x.netAmount);
            left -= n;
            return { invoiceItemId: x.id, amount: n };
          })
          .filter((x) => x.amount);
        const balanceAfterPayment = totalPayable - previousPayments - amount;
        d.payments.push({
          ...record(at),
          paymentCode: nextCode(d, "payment"),
          receiptNumber: nextCode(d, "receipt"),
          memberId,
          invoiceId,
          amount,
          allocations,
          method: "cash",
          paymentDate,
          receiptSnapshot: {
            gymName: d.settings.gymName,
            gymAddress: d.settings.address,
            gymPhone: d.settings.phone,
            memberCode,
            memberName: fullName,
            invoiceNumber,
            planName: plan.name,
            membershipFee,
            admissionFee,
            personalTrainingFee,
            discount: 0,
            totalPayable,
            previousPayments,
            currentPayment: amount,
            balanceAfterPayment,
            paymentStatus: balanceAfterPayment
              ? "partially_paid"
              : "fully_paid",
            receiptFooter: d.settings.receiptFooter,
          },
        });
        previousPayments += amount;
      }
    }
  }
  return d;
}
