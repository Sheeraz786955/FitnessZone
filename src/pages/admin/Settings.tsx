import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import {
  Building2,
  Phone,
  Clock,
  Layers,
  Wallet,
  Dumbbell,
  Bell,
  Receipt,
  Globe,
  DatabaseBackup,
} from "lucide-react";
import { useApp } from "../../stores/app";
import { GymSettings as model } from "../../schemas/models";
import type { GymSettings } from "../../types";
import { international } from "../../services/reminders";
import { saved } from "../../features/SettingsGuard";
import { compressLogo } from "../../utils/photo";
import { Fees, Waivers } from "./Pricing";
import { publicContent } from "../../utils/content";
import "./settings.css";
const sections = [
  ["General settings", Building2],
  ["Contact information", Phone],
  ["Opening hours", Clock],
  ["Membership plans", Layers],
  ["Admission fee", Wallet],
  ["Personal training", Dumbbell],
  ["Notifications", Bell],
  ["Receipt settings", Receipt],
  ["Public website", Globe],
  ["Data management", DatabaseBackup],
] as const;
const get = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
function Section({
  index,
  children,
  changes,
  busy = false,
}: {
  index: number;
  children: ReactNode;
  changes: (f: FormData) => Partial<GymSettings>;
  busy?: boolean;
}) {
  const [error, set] = useState("");
  const [label, Icon] = sections[index];
  return (
    <form
      id={"config-" + index}
      className="card stack"
      aria-label={label}
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        try {
          const updates = changes(new FormData(e.currentTarget));
          useApp.getState().commit((d) => {
            const candidate = {
              ...d.settings,
              ...updates,
              updatedAt: new Date().toISOString(),
            };
            if (
              index === 0 &&
              (!candidate.gymName ||
                !candidate.tagline ||
                !candidate.description)
            )
              throw Error("Enter a gym name, tagline and description.");
            if (candidate.openingTime >= candidate.closingTime)
              throw Error("Closing time must be after opening time.");
            const result = model.safeParse(candidate);
            if (!result.success)
              throw Error(
                "Check " +
                  result.error.issues[0].path.join(" ") +
                  ". Enter a valid value.",
              );
            d.settings = result.data;
          });
          saved(e.currentTarget);
          set("");
          toast.success(label + " saved");
        } catch (err) {
          set((err as Error).message);
        }
      }}
    >
      <h2 className="identity">
        <Icon size={21} className="text-blue-400" />
        {label}
      </h2>
      {children}
      {error && <div role="alert">{error}</div>}
      <button className="btn justify-self-start" disabled={busy}>
        {busy ? "Compressing…" : "Save " + label.toLowerCase()}
      </button>
    </form>
  );
}
function General({ s }: { s: GymSettings }) {
  const [logo, change] = useState(s.logo),
    [busy, load] = useState(false),
    [error, set] = useState("");
  return (
    <Section
      index={0}
      busy={busy}
      changes={(f) => ({
        gymName: get(f, "gymName"),
        description: get(f, "description"),
        tagline: get(f, "tagline"),
        logo: f.has("remove") ? undefined : logo,
      })}
    >
      <div className="identity">
        {logo && (
          <img
            className="size-16 object-contain rounded-xl"
            alt="Logo preview"
            src={logo}
          />
        )}
        <label className="min-w-0 flex-1">
          Gym logo
          <input
            type="file"
            disabled={busy}
            accept="image/jpeg,image/png,image/webp"
            onChange={async (e) => {
              const input = e.currentTarget,
                file = input.files?.[0];
              if (!file) return;
              load(true);
              set("");
              try {
                change(await compressLogo(file));
                const remove =
                  input.form?.querySelector<HTMLInputElement>("[name=remove]");
                if (remove) remove.checked = false;
              } catch (err) {
                set((err as Error).message);
                input.value = "";
              } finally {
                load(false);
              }
            }}
          />
        </label>
      </div>
      {error && <div role="alert">{error}</div>}
      {logo && (
        <label>
          <input type="checkbox" name="remove" /> Remove logo on save
        </label>
      )}
      <div className="fields">
        <label>
          Gym name
          <input
            name="gymName"
            defaultValue={s.gymName}
            required
            maxLength={60}
          />
        </label>
        <label>
          Tagline
          <input
            name="tagline"
            defaultValue={s.tagline}
            required
            maxLength={100}
          />
        </label>
      </div>
      <label>
        Gym description
        <textarea name="description" defaultValue={s.description} required />
      </label>
      <small>PKR · English · Asia/Karachi · Black and electric blue</small>
    </Section>
  );
}
function Website({ s }: { s: GymSettings }) {
  const content = publicContent(s);
  const [draft, set] = useState<
    ((typeof content.faqs)[number] & { key: string })[] | null
  >(null);
  const pairs = draft ?? content.faqs.map((x, i) => ({ ...x, key: String(i) }));
  const edit = (key: string, field: "question" | "answer", value: string) =>
    set(pairs.map((x) => (x.key === key ? { ...x, [field]: value } : x)));
  const lines = (f: FormData, k: string) =>
    get(f, k)
      .split("\n")
      .map((v) => v.trim())
      .filter(Boolean);
  return (
    <Section
      index={8}
      changes={(f) => {
        const faqs = pairs.map((x) => ({
          question: get(f, "q" + x.key),
          answer: get(f, "a" + x.key),
        }));
        if (faqs.some((x) => !x.question || !x.answer))
          throw Error("Complete each question and answer.");
        const list = (key: "facilities" | "benefits") =>
          JSON.stringify(lines(f, key)) === JSON.stringify(content[key])
            ? s[key]
            : lines(f, key);
        return {
          publicSubscriptionsEnabled: f.has("enabled"),
          facilities: list("facilities"),
          benefits: list("benefits"),
          faqs:
            JSON.stringify(faqs) === JSON.stringify(content.faqs)
              ? s.faqs
              : faqs,
        };
      }}
    >
      <label>
        <input
          type="checkbox"
          name="enabled"
          defaultChecked={s.publicSubscriptionsEnabled}
        />{" "}
        Accept public membership applications
      </label>
      <div className="fields">
        <label>
          Gym facilities
          <textarea
            name="facilities"
            defaultValue={content.facilities.join("\n")}
          />
        </label>
        <label>
          Gym benefits
          <textarea
            name="benefits"
            defaultValue={content.benefits.join("\n")}
          />
        </label>
      </div>
      <small>
        One item per line. Empty lists use the default content. Default FAQs
        follow current fees and hours. Editing FAQs saves custom text.
      </small>
      <h3>Frequently asked questions</h3>
      {pairs.map((x, i) => (
        <div key={x.key} className="stack border-t border-zinc-700 pt-4">
          <label>
            Question {i + 1}
            <input
              name={"q" + x.key}
              required
              value={x.question}
              onChange={(e) => edit(x.key, "question", e.target.value)}
            />
          </label>
          <label>
            Answer {i + 1}
            <textarea
              name={"a" + x.key}
              required
              aria-label={"Answer " + (i + 1)}
              value={x.answer}
              onChange={(e) => edit(x.key, "answer", e.target.value)}
            />
          </label>
          <button
            className="link"
            type="button"
            onClick={(e) => {
              e.currentTarget.form!.dispatchEvent(
                new Event("draft-change", { bubbles: true }),
              );
              set(pairs.filter((p) => p !== x));
            }}
          >
            Remove question {i + 1}
          </button>
        </div>
      ))}
      <button
        type="button"
        className="outlineBtn"
        onClick={(e) => {
          e.currentTarget.form!.dispatchEvent(
            new Event("draft-change", { bubbles: true }),
          );
          set([
            ...pairs,
            { key: crypto.randomUUID(), question: "", answer: "" },
          ]);
        }}
      >
        Add question
      </button>
      <Link to="/admin/trainers">Manage trainer profiles and visibility →</Link>
    </Section>
  );
}
export default function Settings() {
  useEffect(() => {
    if (location.hash.endsWith("?section=6"))
      document.getElementById("config-6")?.scrollIntoView();
  }, []);
  const d = useApp((x) => x.data!),
    s = d.settings;
  return (
    <div className="members stack config">
      <div>
        <div className="eyebrow">Administration</div>
        <h1>Settings</h1>
        <small>
          Save each section separately. Changes apply to this browser.
        </small>
      </div>
      <div className="config-layout">
        <section className="config-nav card">
          {sections.map(([label, Icon], i) => (
            <button
              key={label}
              onClick={() =>
                document
                  .getElementById("config-" + i)
                  ?.scrollIntoView({ block: "start" })
              }
            >
              <Icon size={17} />
              {label}
            </button>
          ))}
        </section>
        <div className="stack">
          <General key={s.logo} s={s} />
          <Section
            index={1}
            changes={(f) => {
              const phone = get(f, "phone"),
                whatsappNumber = get(f, "whatsapp"),
                address = get(f, "address");
              if (!address) throw Error("Enter the gym address.");
              if (!international(whatsappNumber))
                throw Error(
                  "Enter a valid WhatsApp number including the country code or a Pakistani mobile number.",
                );
              if (
                !/^[+]?[0-9 -]+$/.test(phone) ||
                !/^\d{10,15}$/.test(phone.replace(/\D/g, ""))
              )
                throw Error("Enter a phone number with 10–15 digits.");
              return { phone, whatsappNumber, address, email: get(f, "email") };
            }}
          >
            <div className="fields">
              <label>
                Gym phone
                <input
                  name="phone"
                  type="tel"
                  required
                  defaultValue={s.phone}
                />
              </label>
              <label>
                WhatsApp number
                <input
                  name="whatsapp"
                  type="tel"
                  required
                  defaultValue={s.whatsappNumber}
                />
              </label>
            </div>
            <label>
              Email address
              <input
                type="email"
                name="email"
                required
                defaultValue={s.email}
              />
            </label>
            <label>
              Gym address
              <input
                name="address"
                required
                defaultValue={s.address}
                maxLength={180}
              />
            </label>
          </Section>
          <Section
            index={2}
            changes={(f) => ({
              openingTime: get(f, "open"),
              closingTime: get(f, "close"),
            })}
          >
            <small>Monday through Sunday · Karachi time</small>
            <div className="fields">
              <label>
                Opening time
                <input
                  type="time"
                  name="open"
                  required
                  defaultValue={s.openingTime}
                />
              </label>
              <label>
                Closing time
                <input
                  type="time"
                  name="close"
                  required
                  defaultValue={s.closingTime}
                />
              </label>
            </div>
          </Section>
          <section className="card stack" id="config-3">
            <h2>Membership plans</h2>
            <small>
              Four fixed terms. Edit prices, availability, featured status and
              benefits in the plan editor.
            </small>
            <Link to="/admin/plans">Manage membership plans →</Link>
          </section>
          <div id="config-4" className="pricing">
            <div className="editgrid">
              <Fees />
              <Waivers
                key={d.admissionObligations
                  .map((a) => a.waivedAmount)
                  .join(",")}
              />
            </div>
          </div>
          <Section
            index={6}
            changes={(f) => ({
              expiryReminderDays: Number(f.get("expiry")),
              backupReminderDays: Number(f.get("backup")),
            })}
          >
            <div className="fields">
              <label>
                Days before expiry
                <input
                  type="number"
                  name="expiry"
                  min="0"
                  max="36500"
                  required
                  defaultValue={s.expiryReminderDays}
                />
              </label>
              <label>
                Days between backup reminders
                <input
                  type="number"
                  name="backup"
                  min="0"
                  max="36500"
                  required
                  defaultValue={s.backupReminderDays}
                />
              </label>
            </div>
          </Section>
          <Section
            index={7}
            changes={(f) => ({ receiptFooter: get(f, "footer") })}
          >
            <small>
              New receipts use the current gym identity and contact information.
              Previous receipts keep their original details.
            </small>
            <label>
              Receipt footer
              <textarea
                name="footer"
                maxLength={240}
                defaultValue={s.receiptFooter}
              />
            </label>
          </Section>
          <Website
            key={JSON.stringify([s.facilities, s.benefits, s.faqs])}
            s={s}
          />
          <section id="config-9" className="card stack">
            <h2>Data management</h2>
            <Link to="/admin/backup">Storage, backup, restore and reset →</Link>
          </section>
        </div>
      </div>
    </div>
  );
}
