"use client";

import { useState } from "react";
import { ErrorText } from "./ui";

// [left %, top px, size, delay s]
const SPARKLES = [[8, 60, 22, 0], [22, 34, 12, 1.1], [84, 44, 26, 0.5], [93, 104, 12, 1.7], [50, 78, 16, 2.2], [66, 128, 11, 1.3]];

type Props = {
  invite: string;
  firstEver: boolean;
  onSubmit: (mode: "login" | "join", payload: Record<string, unknown>) => Promise<string>;
};

export function Login({ invite, firstEver, onSubmit }: Props) {
  const [joining, setJoining] = useState(firstEver || !!invite);
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [code, setCode] = useState(invite);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <main className="wk wk-login">
      {SPARKLES.map(([left, top, size, delay], i) => (
        <svg key={i} className="wk-sparkle" style={{ left: `${left}%`, top, width: size, animationDelay: `${delay}s` }} viewBox="0 0 20 20" aria-hidden="true">
          <path d="M10 0c.6 6.500 3.500 9.400 10 10-6.500.6-9.400 3.500-10 10-.6-6.500-3.500-9.400-10-10C6.500 9.400 9.400 6.500 10 0Z" fill="currentColor" />
        </svg>
      ))}
      <h1>
        Weekend
        <br />
        Club
      </h1>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          setError("");
          // Accept the whole invite link as well as just its code.
          const inviteCode = code.trim().match(/invite=([^&\s]+)/)?.[1] ?? code.trim();
          setError(await onSubmit(joining ? "join" : "login", { name, pin, invite: inviteCode }));
          setBusy(false);
        }}
      >
        <label className="wk-field">
          Your name
          <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="username" autoCapitalize="words" maxLength={24} required />
        </label>
        <label className="wk-field">
          {joining ? "Make up a 4-digit PIN" : "4-digit PIN"}
          <input
            className="wk-pin"
            type="password"
            inputMode="numeric"
            pattern="\d{4}"
            title="4 numbers"
            maxLength={4}
            autoComplete={joining ? "new-password" : "current-password"}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
            required
          />
        </label>
        {joining && !firstEver && !invite && (
          <label className="wk-field">
            Invite link or code
            <input value={code} onChange={(e) => setCode(e.target.value)} autoCapitalize="none" autoCorrect="off" required />
          </label>
        )}
        <ErrorText>{error}</ErrorText>
        <button className="wk-btn" disabled={busy}>{firstEver ? "Start the club" : joining ? "Join the club" : "Log in"}</button>
        {!firstEver && (
          <button type="button" className="wk-text-btn" onClick={() => { setJoining(!joining); setError(""); }}>
            {joining ? "I already have a PIN" : "I'm new here"}
          </button>
        )}
      </form>
    </main>
  );
}
