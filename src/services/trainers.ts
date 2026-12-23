import type { FitZoneAppData as Data, Trainer, Subscription } from "../types";
import { Trainer as schema } from "../schemas/models";
import { record, nextCode } from "../data/demo";
import { today } from "../utils/date";

export const loadCount = (d: Data, id: string) =>
  d.trainerAssignments.filter((a) => a.trainerId === id && !a.endedAt).length;
export const eligible = (d: Data, t: Trainer) =>
  t.status === "active" &&
  (!t.maximumMembers || loadCount(d, t.id) < t.maximumMembers);
export const trainable = (s: Subscription) =>
  s.personalTrainingEnabled &&
  !s.cancelledAt &&
  (!s.expiryDate || s.expiryDate >= today());
export type TrainerFields = Omit<
  Trainer,
  "id" | "trainerCode" | "createdAt" | "updatedAt"
>;
export function saveTrainer(d: Data, fields: TrainerFields, id?: string) {
  const old = d.trainers.find((t) => t.id === id);
  if (id && !old) throw Error("Trainer not found.");
  if (
    id &&
    fields.maximumMembers !== undefined &&
    fields.maximumMembers < loadCount(d, id)
  )
    throw Error(
      "Reassign members before lowering capacity below current assignments.",
    );
  const now = new Date().toISOString();
  const trainer = schema.parse({
    ...fields,
    id: old?.id ?? crypto.randomUUID(),
    trainerCode: old?.trainerCode ?? nextCode(d, "trainer"),
    createdAt: old?.createdAt ?? now,
    updatedAt: now,
  });
  if (!trainer.specializations.length)
    throw Error("Select at least one specialization.");
  if (old && old.status !== "active" && trainer.status === "active") {
    for (const a of d.trainerAssignments)
      if (a.trainerId === trainer.id && !a.endedAt) a.updatedAt = now;
  }
  if (old) Object.assign(old, trainer);
  else d.trainers.push(trainer);
  d.activityLogs.push({
    ...record(),
    entityId: trainer.id,
    entityType: "Trainer",
    action: old ? "update" : "create",
    description: trainer.trainerCode + " · " + trainer.status,
  });
  return trainer.id;
}
export function assignTrainer(
  d: Data,
  subscriptionId: string,
  trainerId?: string,
) {
  const s = d.subscriptions.find((x) => x.id === subscriptionId);
  if (
    !s ||
    !trainable(s) ||
    !d.members.some((m) => m.id === s.memberId && !m.archived)
  )
    throw Error("This membership is not eligible for personal training.");
  const current = d.trainerAssignments.find(
    (a) => !a.endedAt && a.memberId === s.memberId,
  );
  if (current && current.subscriptionId !== subscriptionId)
    throw Error(
      "This member has a trainer on another term. Wait for that assignment to end.",
    );
  if (trainerId === current?.trainerId)
    throw Error("Select a different trainer.");
  const t = d.trainers.find((x) => x.id === trainerId);
  if (trainerId && (!t || !eligible(d, t)))
    throw Error("Trainer inactive or at capacity.");
  const stamp = new Date().toISOString();
  if (current) {
    current.endedAt = current.updatedAt = stamp;
    current.endReason = t ? "Reassigned" : "Removed by administrator";
  }
  if (t)
    d.trainerAssignments.push({
      ...record(stamp),
      memberId: s.memberId,
      subscriptionId,
      trainerId: t.id,
      assignedAt: stamp,
    });
  d.activityLogs.push({
    ...record(),
    entityId: subscriptionId,
    entityType: "Subscription",
    action: t ? (current ? "reassign" : "assign") : "remove",
    description:
      s.subscriptionCode + " · " + (t?.trainerCode ?? "Trainer removed"),
  });
}
