"use client";

import { useEffect, useState } from "react";
import { localToday } from "@/lib/weekends/dates";
import type { Member } from "@/lib/weekends/types";
import { Avatar, ConfirmButton, ErrorText, Flower, useClub, useSubmit } from "./ui";

// Crops to a square and shrinks on the phone, so a 12-megapixel photo becomes
// a few kilobytes before it is sent.
async function squarePhoto(file: File) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 320;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 320, 320);
    ctx.drawImage(img, (img.naturalWidth - side) / 2, (img.naturalHeight - side) / 2, side, side, 0, 0, 320, 320);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfileTab({ onPickBusy }: { onPickBusy: () => void }) {
  const { state, me, act } = useClub();
  const photo = useSubmit();
  const nameForm = useSubmit();
  const [name, setName] = useState(me.name);
  const today = localToday();
  const busyCount = Object.entries(state.busy).filter(([d, ids]) => d >= today && ids.includes(me.id)).length;

  return (
    <>
      <header className="wk-profile-head">
        <label className="wk-photo">
          <Avatar member={me} size={132} />
          <span>{me.photo ? "Change picture" : "Add a picture"}</span>
          <input
            type="file"
            accept="image/*"
            disabled={photo.busy}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                await photo.submit("profile.photo", { photo: await squarePhoto(file) });
              } catch {
                photo.setError("That picture didn't work. Try another one.");
              }
            }}
          />
        </label>
        <h1>{me.name}</h1>
        {me.photo && <button type="button" className="wk-text-btn" disabled={photo.busy} onClick={() => photo.submit("profile.photo", { photo: null })}>Remove picture</button>}
        <ErrorText>{photo.error}</ErrorText>
      </header>

      <section className="wk-card">
        <h2>My busy dates</h2>
        <p>{me.busySaved ? (busyCount ? `You're busy on ${busyCount} weekend ${busyCount === 1 ? "day" : "days"} coming up.` : "You're free every weekend coming up.") : "You haven't added yours yet."}</p>
        <button type="button" className="wk-btn" onClick={onPickBusy}>{me.busySaved ? "Change my dates" : "Add my busy dates"}</button>
      </section>

      <section className="wk-card">
        <h2>Name</h2>
        <form className="wk-inline" onSubmit={(e) => { e.preventDefault(); nameForm.submit("profile.name", { name }); }}>
          <input aria-label="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={24} required />
          <button className="wk-btn wk-small" disabled={nameForm.busy || !name.trim() || name.trim() === me.name}>Save</button>
        </form>
        <p className="wk-fine">This is also the name you log in with.</p>
        <ErrorText>{nameForm.error}</ErrorText>
      </section>

      <PinForm />

      <section className="wk-card">
        <h2>The club</h2>
        <InviteButton />
        <ul className="wk-members">
          {state.members.map((m) => <MemberRow key={m.id} m={m} />)}
        </ul>
      </section>

      <HomeScreenHelp />

      <button type="button" className="wk-text-btn wk-logout" onClick={async () => { if ((await act("logout")).ok) window.location.reload(); }}>Log out</button>
    </>
  );
}

function PinForm() {
  const { submit, busy, error } = useSubmit();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [saved, setSaved] = useState(false);
  const pinInput = (value: string, set: (v: string) => void, autoComplete: string) => (
    <input
      className="wk-pin" type="password" inputMode="numeric" pattern="\d{4}" title="4 numbers" maxLength={4} required
      autoComplete={autoComplete} value={value}
      onChange={(e) => { setSaved(false); set(e.target.value.replace(/\D/g, "")); }}
    />
  );
  return (
    <section className="wk-card">
      <h2>PIN</h2>
      <form
        className="wk-form"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await submit("profile.pin", { current, next })) {
            setCurrent("");
            setNext("");
            setSaved(true);
          }
        }}
      >
        <div className="wk-pair">
          <label className="wk-field">Current PIN{pinInput(current, setCurrent, "current-password")}</label>
          <label className="wk-field">New PIN{pinInput(next, setNext, "new-password")}</label>
        </div>
        <ErrorText>{error}</ErrorText>
        {saved && <p role="status">Your PIN is changed.</p>}
        <button className="wk-btn" disabled={busy}>Change PIN</button>
      </form>
    </section>
  );
}

function InviteButton() {
  const { state } = useClub();
  const [note, setNote] = useState("");
  async function share() {
    const url = `${window.location.origin}/weekends?invite=${state.inviteCode}`;
    try {
      if (navigator.share) await navigator.share({ title: "Weekend Club", text: "Join our weekend calendar", url });
      else {
        await navigator.clipboard.writeText(url);
        setNote("Invite link copied.");
      }
    } catch (error) {
      // Closing the share menu isn't a problem; anything else, show the link.
      if ((error as Error).name !== "AbortError") setNote(url);
    }
  }
  return (
    <>
      <p>Friends join with this link, then pick a name and PIN. Only send it to people you want in.</p>
      <button type="button" className="wk-btn" onClick={share}>Send invite link</button>
      {note && <p className="wk-break" role="status">{note}</p>}
    </>
  );
}

function MemberRow({ m }: { m: Member }) {
  const { me } = useClub();
  const { submit, busy, error } = useSubmit();
  const [newPin, setNewPin] = useState("");
  return (
    <li>
      <Avatar member={m} size={40} />
      <div>
        <b>{m.name}</b>
        <small>{m.busySaved ? "Dates are in" : "Hasn't added dates yet"}</small>
        {me.isOwner && m.id !== me.id && (
          <span className="wk-row">
            <ConfirmButton label="Reset PIN" confirm="Tap again to reset PIN" disabled={busy} onConfirm={async () => { const res = await submit("member.resetPin", { id: m.id }); if (res) setNewPin(res.result.pin); }} />
            <ConfirmButton label="Remove" confirm={`Tap again to remove ${m.name}`} disabled={busy} onConfirm={() => submit("member.remove", { id: m.id })} />
          </span>
        )}
        {newPin && <p role="status">{m.name}&rsquo;s new PIN is <b>{newPin}</b>. Send it to them now, it won&rsquo;t be shown again.</p>}
        <ErrorText>{error}</ErrorText>
      </div>
    </li>
  );
}

function HomeScreenHelp() {
  const [installed, setInstalled] = useState(true);
  useEffect(() => setInstalled(window.matchMedia("(display-mode: standalone)").matches), []);
  if (installed) return null;
  return (
    <section className="wk-card">
      <h2>Put it on your Home Screen</h2>
      <ul className="wk-steps">
        <li><Flower size={22} /> iPhone: open this page in Safari, tap Share, then Add to Home Screen.</li>
        <li><Flower size={22} /> Android: open it in Chrome, tap the three dots, then Add to Home screen.</li>
      </ul>
    </section>
  );
}
