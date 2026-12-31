"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import type { ClubState, Member } from "@/lib/weekends/types";

export type ActResult = { ok: true; result: any } | { ok: false; error: string };
export type Act = (action: string, payload?: Record<string, unknown>) => Promise<ActResult>;

type Club = { state: ClubState; act: Act; me: Member; member: (id: string | null) => Member | undefined };
export const ClubContext = createContext<Club | null>(null);
export function useClub() {
  const club = useContext(ClubContext);
  if (!club) throw new Error("useClub used outside the club");
  return club;
}

// Runs an action with a busy flag and an error message for one form.
export function useSubmit() {
  const { act } = useClub();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(action: string, payload?: Record<string, unknown>) {
    if (busy) return null;
    setBusy(true);
    setError("");
    const res = await act(action, payload);
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return null;
    }
    return res;
  }
  return { submit, busy, error, setError };
}

export function Flower({ size = 20, className = "", center = "var(--center, #fff3e4)" }: { size?: number; className?: string; center?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <g fill="currentColor">
        {[0, 72, 144, 216, 288].map((a) => (
          <circle key={a} cx="12" cy="6.2" r="5.1" transform={`rotate(${a} 12 12)`} />
        ))}
        <circle cx="12" cy="12" r="5" />
      </g>
      <circle cx="12" cy="12" r="2.9" fill={center} />
    </svg>
  );
}

const ICONS = {
  person: "M12 11.5a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.6-4 3.700-6 7.500-6s6.900 2 7.500 6",
  calendar: "M5 5.500h14a1.500 1.500 0 0 1 1.500 1.500v12a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 19V7A1.500 1.500 0 0 1 5 5.500ZM3.500 10.500h17M8 3v4M16 3v4",
  poll: "M5 20V11M12 20V4M19 20v-6",
  left: "M14.500 5 8 12l6.500 7",
  right: "M9.500 5 16 12l-6.500 7",
  plus: "M12 4.500v15M4.500 12h15",
  close: "M6 6l12 12M18 6 6 18",
  tag: "M12 11a3.500 3.500 0 1 0 0-7 3.500 3.500 0 0 0 0 7ZM4.500 20c.5-3.500 3-5.500 6.500-5.500M17.500 14v7M14 17.500h7",
};

export function Icon({ name, size = 24 }: { name: keyof typeof ICONS; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

export function Avatar({ member, size = 32 }: { member: Member; size?: number }) {
  return (
    <span className={`wk-avatar wk-c${member.color}`} style={{ width: size, height: size, fontSize: size * 0.48 }} title={member.name}>
      {member.photo ? <img src={member.photo} alt="" /> : <span aria-hidden="true">{[...member.name][0]?.toUpperCase()}</span>}
    </span>
  );
}

export function People({ ids }: { ids: string[] }) {
  const { member } = useClub();
  return (
    <ul className="wk-people">
      {ids.map((id) => {
        const m = member(id);
        return m ? (
          <li key={id}>
            <Avatar member={m} size={30} /> {m.name}
          </li>
        ) : null;
      })}
    </ul>
  );
}

// A panel that slides up over the page. Built on <dialog>, so focus stays
// inside it and Escape closes it.
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog ref={ref} className="wk-sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => e.target === ref.current && onClose()}>
      <div className="wk-sheet-body">
        <header className="wk-sheet-head">
          <h2>{title}</h2>
          <button type="button" className="wk-round" onClick={onClose} aria-label="Close">
            <Icon name="close" size={20} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

// Asks for a second tap before doing something that can't be undone.
export function ConfirmButton({ label, confirm, onConfirm, disabled }: { label: string; confirm: string; onConfirm: () => void; disabled?: boolean }) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button type="button" className={`wk-text-btn wk-danger ${armed ? "is-armed" : ""}`} disabled={disabled} onClick={() => (armed ? onConfirm() : setArmed(true))}>
      {armed ? confirm : label}
    </button>
  );
}

export function PersonPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const { state } = useClub();
  return (
    <div className="wk-chips" role="group" aria-label="Who's on it">
      {state.members.map((m) => {
        const on = value.includes(m.id);
        return (
          <button key={m.id} type="button" className="wk-chip" aria-pressed={on} onClick={() => onChange(on ? value.filter((v) => v !== m.id) : [...value, m.id])}>
            <Avatar member={m} size={24} /> {m.name}
          </button>
        );
      })}
    </div>
  );
}

export function ErrorText({ children }: { children: string }) {
  return children ? <p className="wk-error" role="alert">{children}</p> : null;
}

export function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="wk-toggle">
      <span>
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <Flower size={34} />
    </label>
  );
}

// Splits pasted or typed text into list lines. Old bullets are dropped, and
// "@Mia" tags Mia.
export function parseLines(text: string, members: Member[]) {
  const byLength = [...members].sort((a, b) => b.name.length - a.name.length);
  return text
    .split("\n")
    .map((raw) => {
      let line = raw.replace(/^\s*(?:[-*•–✿❀🌸]|\d+[.)])\s+/u, "").trim();
      const assigneeIds: string[] = [];
      for (const m of byLength) {
        const escaped = m.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const tag = new RegExp(`(^|\\s)@${escaped}(?![\\p{L}\\p{N}])`, "giu");
        if (tag.test(line)) {
          assigneeIds.push(m.id);
          tag.lastIndex = 0;
          line = line.replace(tag, "$1").replace(/\s{2,}/g, " ").trim();
        }
      }
      // A line that is only a tag keeps the name as its words.
      return { text: line || raw.trim(), assigneeIds };
    })
    .filter((l) => l.text);
}
