import { useState } from "react";
import { MessageCircle } from "lucide-react";
import { Dialog } from "../components/ui";
import { useApp } from "../stores/app";
import type { Member, Subscription } from "../types";
import { templates, waLink, international } from "../services/reminders";
type Kind = keyof ReturnType<typeof templates>;
export function WhatsApp({
  member,
  subscription,
  initial = "Payment due",
}: {
  member: Member;
  subscription?: Subscription;
  initial?: Kind;
}) {
  const [open, set] = useState(false),
    [kind, choose] = useState<Kind>(initial),
    [text, edit] = useState("");
  const data = useApp((x) => x.data!);
  const url = waLink(member.phone, text);
  return (
    <>
      <button
        className="waButton"
        type="button"
        onClick={() => {
          choose(initial);
          edit(templates(data, member, subscription)[initial]);
          set(true);
        }}
      >
        <MessageCircle size={16} /> WhatsApp
      </button>
      {open && (
        <Dialog label="WhatsApp preview" close={() => set(false)}>
          <div className="members card stack">
            <h2>WhatsApp preview</h2>
            <strong>
              {member.fullName} ·{" "}
              {international(member.phone) || "Invalid number"}
            </strong>
            <label>
              Message template
              <select
                value={kind}
                onChange={(e) => {
                  const k = e.target.value as Kind;
                  choose(k);
                  edit(templates(data, member, subscription)[k]);
                }}
              >
                {Object.keys(templates(data, member, subscription)).map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </label>
            <label>
              Message preview
              <textarea
                rows={6}
                value={text}
                onChange={(e) => edit(e.target.value)}
              />
            </label>
            <small>Verify the details. You must press Send in WhatsApp.</small>
            {url ? (
              <a
                className="btn"
                target="_blank"
                rel="noopener noreferrer"
                href={url}
              >
                Open WhatsApp
              </a>
            ) : (
              <div role="alert">Check the member phone number and message.</div>
            )}
            <button onClick={() => set(false)}>Close</button>
          </div>
        </Dialog>
      )}
    </>
  );
}
