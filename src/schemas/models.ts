import { z } from "zod";
import { today } from "../utils/date";
import { standards } from "../constants/plans";
const id = z.uuid(),
  time = z.iso.datetime({ offset: true }),
  date = z.iso.date(),
  money = z.int().nonnegative(),
  positive = z.int().positive(),
  str = z.string(),
  required = str.trim().min(1),
  bool = z.boolean(),
  notes = str.max(500).optional(),
  phone = str
    .regex(/^\+?\d[\d -]{8,18}\d$/)
    .refine((s) => /^\d{10,15}$/.test(s.replace(/\D/g, ""))),
  durationMonths = z.literal([1, 3, 6, 12]);
const base = { id, createdAt: time, updatedAt: time },
  person = {
    ...base,
    fullName: str.trim().min(2).max(80),
    phone,
    email: z.email().optional(),
    gender: str.optional(),
  },
  details = {
    dateOfBirth: date.refine((d) => d < today()).optional(),
    address: str.optional(),
  },
  profilePhoto = str
    .regex(/^data:image\/(jpeg|webp|png);base64,[A-Za-z0-9+/]+=*$/)
    .optional();
const code = (prefix: string) =>
  str.regex(new RegExp("^" + prefix + "-[0-9]{4,}$"));
export const Member = z.object({
  ...person,
  ...details,
  memberCode: code("MEM"),
  emergencyContact: str.optional(),
  emergencyPhone: phone.optional(),
  profilePhoto,
  joiningDate: date,
  notes,
  archived: bool,
  archivedAt: time.optional(),
});
export const MembershipPlan = z
  .object({
    ...base,
    planType: z.enum(["monthly", "quarterly", "half_yearly", "yearly"]),
    name: required,
    description: str,
    durationMonths,
    price: positive,
    benefits: str.array(),
    featured: bool,
    active: bool,
  })
  .refine((p) => standards[p.planType][1] === p.durationMonths);
export const AdmissionObligation = z
  .object({
    ...base,
    memberId: id,
    originalFee: money,
    waivedAmount: money,
    waiverReason: required.optional(),
    waivedAt: time.optional(),
  })
  .refine(
    (a) =>
      a.waivedAmount <= a.originalFee && (!a.waivedAmount || !!a.waiverReason),
  );
export const Subscription = z
  .object({
    ...base,
    subscriptionCode: required,
    memberId: id,
    planId: id,
    invoiceId: id,
    planNameSnapshot: required,
    durationMonths,
    membershipFee: money,
    personalTrainingEnabled: bool,
    trainerMonthlyFeeSnapshot: money,
    personalTrainingFee: money,
    discountType: z.enum(["none", "fixed", "percentage"]),
    discountValue: money,
    discountAmount: money,
    requestedStartDate: date,
    actualStartDate: date.optional(),
    expiryDate: date.optional(),
    approvedAt: time,
    activatedAt: time.optional(),
    renewedFromId: id.optional(),
    cancelledAt: time.optional(),
    cancellationReason: required.optional(),
  })
  .refine(
    (s) =>
      s.discountAmount <= s.membershipFee &&
      s.discountAmount ===
        (s.discountType === "percentage"
          ? Math.round((s.membershipFee * s.discountValue) / 100)
          : s.discountType === "fixed"
            ? s.discountValue
            : 0) &&
      (s.discountType !== "percentage" || s.discountValue <= 100) &&
      s.personalTrainingFee ===
        (s.personalTrainingEnabled
          ? s.trainerMonthlyFeeSnapshot * s.durationMonths
          : 0) &&
      (!s.cancelledAt || !!s.cancellationReason) &&
      ((!s.actualStartDate && !s.expiryDate) ||
        (!!s.actualStartDate &&
          !!s.expiryDate &&
          s.expiryDate >= s.actualStartDate)),
  );
export const InvoiceItem = z
  .object({
    id,
    type: z.enum(["membership", "admission", "personal_training"]),
    description: required,
    originalAmount: money,
    discountAmount: money,
    netAmount: money,
    admissionObligationId: id.optional(),
    closedAmount: money,
  })
  .refine(
    (i) =>
      i.originalAmount - i.discountAmount === i.netAmount &&
      i.closedAmount <= i.netAmount &&
      (i.type === "membership" || !i.discountAmount),
  );
export const Invoice = z
  .object({
    ...base,
    invoiceNumber: required,
    memberId: id,
    subscriptionId: id,
    items: InvoiceItem.array().min(1),
    subtotal: money,
    totalDiscount: money,
    totalPayable: money,
    issuedAt: time,
    cancelledAt: time.optional(),
  })
  .refine(
    (i) =>
      i.subtotal === i.items.reduce((n, x) => n + x.originalAmount, 0) &&
      i.totalDiscount === i.items.reduce((n, x) => n + x.discountAmount, 0) &&
      i.totalPayable === i.subtotal - i.totalDiscount,
  );
export const Allocation = z.object({ invoiceItemId: id, amount: positive });
export const ReceiptSnapshot = z.object({
  gymName: required,
  gymAddress: str,
  gymEmail: z.email().optional(),
  gymLogo: profilePhoto,
  gymPhone: str,
  memberCode: required,
  memberName: required,
  invoiceNumber: required,
  planName: required,
  membershipFee: money,
  admissionFee: money,
  personalTrainingFee: money,
  discount: money,
  totalPayable: money,
  previousPayments: money,
  currentPayment: positive,
  balanceAfterPayment: money,
  closedAmount: money.optional(),
  paymentStatus: z.enum(["unpaid", "partially_paid", "fully_paid"]),
  receiptFooter: str,
});
const transaction = {
  ...base,
  amount: positive,
  method: z.enum([
    "cash",
    "bank_transfer",
    "easypaisa",
    "jazzcash",
    "card",
    "other",
  ]),
  paymentDate: date.refine((d) => d <= today()),
  notes,
  voidedAt: time.optional(),
  voidReason: required.optional(),
};
export const Payment = z
  .object({
    ...transaction,
    paymentCode: required,
    receiptNumber: required,
    memberId: id,
    invoiceId: id,
    allocations: Allocation.array(),
    transactionReference: str.optional(),
    receiptSnapshot: ReceiptSnapshot,
  })
  .refine(
    (p) =>
      (!p.voidedAt || !!p.voidReason) &&
      p.amount === p.allocations.reduce((n, a) => n + a.amount, 0) &&
      p.amount === p.receiptSnapshot.currentPayment,
  );
export const Trainer = z.object({
  ...person,
  trainerCode: code("TRN"),
  profilePhoto,
  specializations: z
    .enum([
      "strength",
      "bodybuilding",
      "weight loss",
      "general fitness",
      "cardio",
      "functional",
      "personal training",
      "coaching",
    ])
    .array(),
  experienceYears: z.number().nonnegative().optional(),
  joiningDate: date,
  monthlySalary: money,
  workingHours: str.optional(),
  maximumMembers: positive.optional(),
  publicVisible: bool,
  publicBio: str.optional(),
  status: z.enum(["active", "inactive", "archived"]),
  notes,
});
export const TrainerAssignment = z.object({
  ...base,
  memberId: id,
  trainerId: id,
  subscriptionId: id,
  assignedAt: time,
  endedAt: time.optional(),
  endReason: str.optional(),
});
export const TrainerSalary = z
  .object({
    ...base,
    trainerId: id,
    salaryMonth: str.regex(/^\d{4}-(0[1-9]|1[012])$/),
    baseSalary: money,
    bonus: money,
    deduction: money,
    netSalary: money,
    notes,
  })
  .refine((s) => s.netSalary === s.baseSalary + s.bonus - s.deduction);
export const SalaryPayment = z
  .object({ ...transaction, salaryId: id, trainerId: id })
  .refine((p) => !p.voidedAt || !!p.voidReason);
export const SubscriptionRequest = z
  .object({
    ...person,
    ...details,
    requestCode: required,
    planId: id,
    requestedStartDate: date,
    personalTrainingRequested: bool,
    preferredTrainerId: id.optional(),
    quotedMembershipFee: money,
    quotedAdmissionFee: money,
    quotedTrainingFee: money,
    message: str.max(500).optional(),
    termsAccepted: z.literal(true),
    status: z.enum(["pending", "approved", "rejected", "cancelled"]),
    reviewedAt: time.optional(),
    rejectionReason: required.optional(),
    approvedMemberId: id.optional(),
    approvedSubscriptionId: id.optional(),
  })
  .refine((r) =>
    r.status === "approved"
      ? !!r.approvedMemberId && !!r.approvedSubscriptionId
      : r.status !== "rejected" || !!r.rejectionReason,
  );
export const Notification = z.object({
  ...base,
  deduplicationKey: required,
  type: z.enum([
    "new_request",
    "payment_pending",
    "membership_activated",
    "membership_expiring",
    "membership_expired",
    "renewal_pending",
    "trainer_assignment",
    "salary_pending",
    "backup_reminder",
  ]),
  title: required,
  message: str,
  relatedRecordId: id.optional(),
  targetRoute: str.optional(),
  read: bool,
  dismissed: bool.optional(),
  resolvedAt: time.optional(),
});
const clock = str.regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const GymSettings = z
  .object({
    ...base,
    gymName: required,
    tagline: str,
    logo: profilePhoto,
    description: str,
    phone,
    email: z.email(),
    address: str,
    whatsappNumber: phone,
    openingTime: clock,
    closingTime: clock,
    currency: z.literal("PKR"),
    language: z.literal("English"),
    timezone: z.literal("Asia/Karachi"),
    theme: z.literal("dark-blue"),
    admissionFeeEnabled: bool,
    admissionFee: money,
    personalTrainingEnabled: bool,
    personalTrainerMonthlyFee: money,
    expiryReminderDays: money,
    backupReminderDays: money,
    publicSubscriptionsEnabled: bool,
    facilities: str.array(),
    benefits: str.array(),
    faqs: z.object({ question: required, answer: required }).array(),
    receiptFooter: str,
    lastBackupAt: time.optional(),
  })
  .refine((s) => s.closingTime > s.openingTime);
export const ActivityLog = z.object({
  ...base,
  action: required,
  entityType: required,
  entityId: id.optional(),
  description: str,
});
export const FitZoneAppData = z.object({
  schemaVersion: z.literal(2),
  revision: money,
  members: Member.array(),
  plans: MembershipPlan.array().length(4),
  admissionObligations: AdmissionObligation.array(),
  subscriptions: Subscription.array(),
  subscriptionRequests: SubscriptionRequest.array(),
  invoices: Invoice.array(),
  payments: Payment.array(),
  trainers: Trainer.array(),
  trainerAssignments: TrainerAssignment.array(),
  trainerSalaries: TrainerSalary.array(),
  salaryPayments: SalaryPayment.array(),
  notifications: Notification.array(),
  activityLogs: ActivityLog.array(),
  settings: GymSettings,
  counters: z.object({
    member: money,
    trainer: money,
    subscription: money,
    request: money,
    invoice: money,
    payment: money,
    receipt: money,
    salary: money,
  }),
  initialized: z.literal(true),
  createdAt: time,
  updatedAt: time,
});
