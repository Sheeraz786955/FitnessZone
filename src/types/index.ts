import type { z } from "zod";
import type * as models from "../schemas/models";
export interface Member extends z.infer<typeof models.Member> {}
export interface MembershipPlan extends z.infer<typeof models.MembershipPlan> {}
export interface AdmissionObligation extends z.infer<
  typeof models.AdmissionObligation
> {}
export interface Subscription extends z.infer<typeof models.Subscription> {}
export interface InvoiceItem extends z.infer<typeof models.InvoiceItem> {}
export interface Invoice extends z.infer<typeof models.Invoice> {}
export interface Allocation extends z.infer<typeof models.Allocation> {}
export interface ReceiptSnapshot extends z.infer<
  typeof models.ReceiptSnapshot
> {}
export interface Payment extends z.infer<typeof models.Payment> {}
export interface Trainer extends z.infer<typeof models.Trainer> {}
export interface TrainerAssignment extends z.infer<
  typeof models.TrainerAssignment
> {}
export interface TrainerSalary extends z.infer<typeof models.TrainerSalary> {}
export interface SalaryPayment extends z.infer<typeof models.SalaryPayment> {}
export interface SubscriptionRequest extends z.infer<
  typeof models.SubscriptionRequest
> {}
export interface Notification extends z.infer<typeof models.Notification> {}
export interface GymSettings extends z.infer<typeof models.GymSettings> {}
export interface ActivityLog extends z.infer<typeof models.ActivityLog> {}
export interface FitZoneAppData extends z.infer<typeof models.FitZoneAppData> {}
