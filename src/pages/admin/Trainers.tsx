import { download } from "../../services/analytics";
import { useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { Plus, Users } from "lucide-react";
import { Trainer as schema } from "../../schemas/models";
import type { Trainer } from "../../types";
import { useApp } from "../../stores/app";
import { loadCount, saveTrainer, trainable } from "../../services/trainers";
import { paisa, pkr } from "../../utils/fees";
import { compressPhoto } from "../../utils/photo";
import { today } from "../../utils/date";
import { message } from "../../features/Enrollment";
import { Assignment } from "../../features/Assignment";
const root = "/admin/trainers";
function Photo({ t }: { t: Trainer }) {
  return t.profilePhoto ? (
    <img className="face" src={t.profilePhoto} alt={t.fullName} />
  ) : (
    <span className="face">
      {t.fullName
        .split(/\s+/)
        .slice(0, 2)
        .map((n) => n[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Editor({ t }: { t?: Trainer }) {
  const nav = useNavigate(),
    [photo, setPhoto] = useState(t?.profilePhoto),
    [busy, setBusy] = useState(false),
    [error, set] = useState("");
  return (
    <>
      <Link to={t ? root + "/" + t.id : root}>← Back</Link>
      <h1>{t ? "Edit trainer" : "Add trainer"}</h1>
      <form
        className="columns"
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          const f = new FormData(e.currentTarget),
            get = (n: string) => String(f.get(n) ?? "").trim();
          try {
            let id = "";
            useApp.getState().commit((d) => {
              id = saveTrainer(
                d,
                {
                  fullName: get("fullName"),
                  phone: get("phone"),
                  gender: get("gender") || undefined,
                  email: get("email") || undefined,
                  profilePhoto: photo,
                  experienceYears: get("years")
                    ? Number(get("years"))
                    : undefined,
                  joiningDate: get("joined"),
                  monthlySalary: paisa(get("salary")),
                  workingHours: get("hours") || undefined,
                  maximumMembers: get("capacity")
                    ? Number(get("capacity"))
                    : undefined,
                  publicBio: get("bio") || undefined,
                  publicVisible: f.has("visible"),
                  status: get("status") as Trainer["status"],
                  specializations: f.getAll(
                    "skill",
                  ) as Trainer["specializations"],
                  notes: get("notes") || undefined,
                },
                t?.id,
              );
            });
            nav(root + "/" + id, { replace: true });
          } catch (err) {
            set(message(err));
          }
        }}
      >
        <section className="card stack">
          <h2>Trainer profile</h2>
          {photo && (
            <div className="identity">
              <img
                alt="Trainer preview"
                className="size-20 rounded-full"
                src={photo}
              />
              <button
                type="button"
                onClick={(e) => {
                  setPhoto(undefined);
                  e.currentTarget.form!.querySelector<HTMLInputElement>(
                    "input[type=file]",
                  )!.value = "";
                }}
              >
                Remove photo
              </button>
            </div>
          )}
          <label>
            Profile photo
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={async (e) => {
                const input = e.currentTarget,
                  file = input.files?.[0];
                if (!file) return;
                setBusy(true);
                set("");
                try {
                  setPhoto(await compressPhoto(file));
                } catch (err) {
                  set(message(err));
                  input.value = "";
                } finally {
                  setBusy(false);
                }
              }}
            />
          </label>
          <div className="fields">
            <label>
              Full name *
              <input
                name="fullName"
                required
                minLength={2}
                maxLength={80}
                defaultValue={t?.fullName}
              />
            </label>
            <label>
              Phone number *
              <input name="phone" type="tel" required defaultValue={t?.phone} />
            </label>
            <label>
              Email address
              <input name="email" type="email" defaultValue={t?.email} />
            </label>
            <label>
              Gender
              <input name="gender" defaultValue={t?.gender} />
            </label>
            <label>
              Experience (years)
              <input
                type="number"
                min="0"
                step="0.1"
                name="years"
                defaultValue={t?.experienceYears}
              />
            </label>
            <label>
              Joining date *
              <input
                name="joined"
                type="date"
                required
                defaultValue={t?.joiningDate ?? today()}
              />
            </label>
          </div>
          <fieldset>
            <legend className="mb-3">Specializations *</legend>
            <div className="fields">
              {schema.shape.specializations.element.options.map((x) => (
                <label className="capitalize" key={x}>
                  <input
                    type="checkbox"
                    name="skill"
                    value={x}
                    defaultChecked={t?.specializations.includes(x)}
                  />
                  {x}
                </label>
              ))}
            </div>
          </fieldset>
          <label>
            Public biography
            <textarea name="bio" defaultValue={t?.publicBio} />
          </label>
          <label>
            <input
              name="visible"
              type="checkbox"
              defaultChecked={t?.publicVisible}
            />{" "}
            Show active profile on the public website
          </label>
        </section>
        <section className="card stack">
          <h2>{t?.trainerCode ?? "Employment details"}</h2>
          <label>
            Trainer status
            <select name="status" defaultValue={t?.status}>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label>
            Monthly salary (PKR) *
            <input
              name="salary"
              type="number"
              step=".01"
              min="0"
              required
              defaultValue={t ? t.monthlySalary / 100 : undefined}
            />
          </label>
          <label>
            Working hours
            <input name="hours" defaultValue={t?.workingHours} />
          </label>
          <label>
            Maximum members
            <input
              type="number"
              min={1}
              name="capacity"
              placeholder="Unlimited"
              defaultValue={t?.maximumMembers}
            />
          </label>
          <label>
            Administrative notes
            <textarea name="notes" maxLength={500} defaultValue={t?.notes} />
          </label>
          <small>
            Salary changes apply to future records. Inactive and archived
            trainers cannot accept assignments.
          </small>
          {error && <div role="alert">{error}</div>}
          <button className="btn" disabled={busy}>
            {busy ? "Compressing…" : "Save trainer"}
          </button>
        </section>
      </form>
    </>
  );
}
function Profile({ t }: { t: Trainer }) {
  const d = useApp((x) => x.data!);
  const history = d.trainerAssignments
    .filter((a) => a.trainerId === t.id)
    .reverse();
  return (
    <>
      <Link to={root}>← Trainer directory</Link>
      <div className="line">
        <div className="identity">
          <Photo t={t} />
          <div>
            <small>
              {t.trainerCode} · {t.status}
            </small>
            <h1>{t.fullName}</h1>
          </div>
        </div>
        <Link className="btn" to="?edit">
          Edit trainer
        </Link>
      </div>
      <div className="card fields">
        {Object.entries({
          Phone: t.phone,
          Email: t.email,
          Gender: t.gender,
          Specializations: t.specializations.join(", "),
          "Experience (years)": t.experienceYears,
          Joined: t.joiningDate,
          "Monthly salary": pkr(t.monthlySalary),
          "Working hours": t.workingHours,
          Capacity: t.maximumMembers ?? "Unlimited",
          "Public profile":
            t.publicVisible && t.status === "active" ? "Visible" : "Hidden",
          Biography: t.publicBio,
          "Private notes": t.notes,
        }).map(([key, v]) => (
          <div key={key}>
            <small>{key}</small>
            {v ?? "—"}
          </div>
        ))}
      </div>
      {[false, true].map((past) => (
        <section key={String(past)} className="card stack">
          <h2>
            {past
              ? "Assignment history"
              : "Assigned members · " + loadCount(d, t.id)}
          </h2>
          {!history.some((a) => !!a.endedAt === past) && (
            <small>No records</small>
          )}
          {history
            .filter((a) => !!a.endedAt === past)
            .map((a) => {
              const m = d.members.find((x) => x.id === a.memberId)!;
              return (
                <div key={a.id} className="line">
                  <Link to={"/admin/members/" + m.id}>
                    {m.memberCode} · {m.fullName}
                  </Link>
                  <small>
                    {a.assignedAt.slice(0, 10)} –{" "}
                    {a.endedAt?.slice(0, 10) ?? "Current"} ·{" "}
                    {a.endReason ??
                      (t.status === "active"
                        ? "Assigned"
                        : "Replacement required")}
                  </small>
                  {!past && (
                    <Link to={root + "?assign=" + a.subscriptionId}>
                      Manage assignment
                    </Link>
                  )}
                </div>
              );
            })}
        </section>
      ))}
    </>
  );
}
export default function Trainers() {
  const d = useApp((x) => x.data!),
    { id } = useParams(),
    [params] = useSearchParams(),
    [q, search] = useState(""),
    [status, filter] = useState("");
  const t = d.trainers.find((x) => x.id === id);
  const rows = d.trainers
    .filter(
      (x) =>
        (!status || x.status === status) &&
        [x.fullName, x.phone, x.trainerCode, ...x.specializations]
          .join(" ")
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .reverse();
  const assignments = d.subscriptions.filter(trainable).map((s) => {
    const m = d.members.find((x) => x.id === s.memberId)!,
      a = d.trainerAssignments.find(
        (x) => x.subscriptionId === s.id && !x.endedAt,
      ),
      trainer = d.trainers.find((x) => x.id === a?.trainerId);
    return { m, s, trainer };
  });
  const selected = assignments.find((x) => x.s.id === params.get("assign"));
  const review = assignments.filter(
    (x) => x.trainer?.status !== "active",
  ).length;
  return (
    <div className="members stack">
      {params.has("new") || (params.has("edit") && t) ? (
        <Editor key={id} t={t} />
      ) : id ? (
        t ? (
          <Profile t={t} />
        ) : (
          <Link to={root}>Trainer not found · Back</Link>
        )
      ) : (
        <>
          <div className="line">
            <div>
              <div className="eyebrow">Coaching team</div>
              <h1>Trainers</h1>
            </div>
            <Link className="btn" to="?new">
              <Plus size={18} />
              Add trainer
            </Link>
          </div>
          <div className="tabs">
            <button
              aria-pressed={!params.has("assign")}
              onClick={() => (location.hash = "/admin/trainers")}
            >
              Directory
            </button>
            <Link className="identity" to="?assign">
              <Users size={18} />
              Assignments · {review} to review
            </Link>
          </div>
          {selected ? (
            <>
              <h2>
                {selected.m.fullName} · {selected.m.memberCode}
              </h2>
              <Assignment s={selected.s} />
            </>
          ) : params.has("assign") ? (
            <section className="card stack">
              <h2>Personal training</h2>
              {!assignments.length && (
                <small>No personal training memberships.</small>
              )}
              {assignments.map(({ m, s, trainer }) => (
                <div className="line" key={s.id}>
                  <Link to={"/admin/members/" + m.id}>
                    {m.fullName}
                    <small>
                      {m.memberCode} · {s.subscriptionCode}
                    </small>
                  </Link>
                  <div>
                    {trainer?.fullName ?? "Unassigned"}
                    {trainer?.status !== "active" && (
                      <small>
                        {trainer ? "Replacement required" : "Needs trainer"}
                      </small>
                    )}
                  </div>
                  <Link to={"?assign=" + s.id}>Manage assignment</Link>
                </div>
              ))}
            </section>
          ) : (
            <>
              <div className="fields">
                <input
                  aria-label="Search trainers"
                  type="search"
                  placeholder="Name, phone, ID or specialization"
                  value={q}
                  onChange={(e) => search(e.target.value)}
                />
                <button
                  className="outlineBtn"
                  disabled={!rows.length}
                  onClick={() =>
                    download(
                      rows.map((t) => ({
                        ID: t.trainerCode,
                        Trainer: t.fullName,
                        Phone: t.phone,
                        Specializations: t.specializations.join(", "),
                        Status: t.status,
                        Current: loadCount(d, t.id),
                        Capacity: t.maximumMembers ?? "Unlimited",
                        Salary: t.monthlySalary,
                      })),
                      "Trainers",
                    )
                  }
                >
                  Export CSV
                </button>
                <select
                  aria-label="Filter trainers"
                  value={status}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">All statuses</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="archived">Archived</option>
                </select>
              </div>
              <section className="card">
                {!rows.length && "No matching trainers."}
                {rows.map((x) => (
                  <div key={x.id} className="line">
                    <div className="identity">
                      <Photo t={x} />
                      <div>
                        <Link to={root + "/" + x.id}>{x.fullName}</Link>
                        <small>
                          {x.trainerCode} · {x.phone}
                        </small>
                      </div>
                    </div>
                    <div className="capitalize">
                      {x.specializations.join(" · ")}
                      <small>
                        {loadCount(d, x.id)} / {x.maximumMembers ?? "∞"}{" "}
                        assigned
                      </small>
                    </div>
                    <span className="badge capitalize">{x.status}</span>
                    <Link to={root + "/" + x.id + "?edit"}>Edit</Link>
                  </div>
                ))}
              </section>
            </>
          )}
        </>
      )}
    </div>
  );
}
