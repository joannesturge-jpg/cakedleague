"use client";

import { useState } from "react";
import type { ClubEvent, EventItem } from "@/lib/types";
import { when } from "./CalendarTab";
import { Avatar, ConfirmButton, ErrorText, Flower, Icon, parseLines, People, PersonPicker, Sheet, useClub, useSubmit } from "./ui";

const COLORS = ["Hot pink", "Light pink", "Marigold", "Orange", "Coral"];

export function EventForm({ event, date, onDone }: { event?: ClubEvent; date?: string; onDone: () => void }) {
  const { state } = useClub();
  const { submit, busy, error } = useSubmit();
  const [form, setForm] = useState({
    title: event?.title ?? "",
    date: event?.date ?? date ?? "",
    endDate: event?.endDate ?? "",
    startTime: event?.startTime ?? "",
    endTime: event?.endTime ?? "",
    location: event?.location ?? "",
    link: event?.link ?? "",
    details: event?.details ?? "",
    color: event?.color ?? 0,
  });
  const [lines, setLines] = useState("");
  const field = (key: keyof typeof form) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });

  return (
    <form
      className="wk-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = event
          ? await submit("event.update", { ...form, id: event.id })
          : await submit("event.create", { ...form, items: parseLines(lines, state.members) });
        if (res) onDone();
      }}
    >
      <label className="wk-field">What are we doing?<input {...field("title")} maxLength={100} placeholder="Galentine's brunch" required /></label>
      <div className="wk-pair">
        <label className="wk-field">Day<input type="date" {...field("date")} required /></label>
        <label className="wk-field">Last day, if longer<input type="date" min={form.date} {...field("endDate")} /></label>
      </div>
      <div className="wk-pair">
        <label className="wk-field">Starts<input type="time" {...field("startTime")} /></label>
        <label className="wk-field">Ends<input type="time" {...field("endTime")} /></label>
      </div>
      <label className="wk-field">Where<input {...field("location")} maxLength={300} placeholder="Address or whose place" /></label>
      <label className="wk-field">Link<input {...field("link")} inputMode="url" autoCapitalize="none" autoCorrect="off" maxLength={1000} placeholder="Tickets, menu, Airbnb" /></label>
      <label className="wk-field">Details<textarea {...field("details")} rows={4} maxLength={10000} placeholder="Dress code, parking, the whole plan" /></label>
      {!event && (
        <label className="wk-field">
          List
          <textarea value={lines} onChange={(e) => setLines(e.target.value)} rows={4} placeholder={`Fruit salad @${state.members.at(-1)?.name ?? "Mia"}\nMimosas\nPlates and napkins`} />
          <small>One thing per line. Type @ and a name to give it to someone, or tag people later.</small>
        </label>
      )}
      <fieldset className="wk-colors">
        <legend>Flower</legend>
        {COLORS.map((name, i) => (
          <label key={name} title={name}>
            <input type="radio" name="color" aria-label={name} checked={form.color === i} onChange={() => setForm({ ...form, color: i })} />
            <Flower size={38} className={`wk-t${i}`} />
          </label>
        ))}
      </fieldset>
      <ErrorText>{error}</ErrorText>
      <button className="wk-btn" disabled={busy}>{event ? "Save changes" : "Add to calendar"}</button>
    </form>
  );
}

export function EventSheet({ event, onClose }: { event?: ClubEvent; onClose: () => void }) {
  const { state, me, member } = useClub();
  const { submit, busy, error } = useSubmit();
  const [editing, setEditing] = useState(false);
  const [comment, setComment] = useState("");

  if (!event) {
    return <Sheet title="Event deleted" onClose={onClose}><p>Someone took this one off the calendar.</p></Sheet>;
  }
  if (editing) {
    return (
      <Sheet title="Edit event" onClose={() => setEditing(false)}>
        <EventForm event={event} onDone={() => setEditing(false)} />
        <ConfirmButton label="Delete event" confirm="Tap again to delete for everyone" disabled={busy} onConfirm={async () => { if (await submit("event.delete", { id: event.id })) onClose(); }} />
        <ErrorText>{error}</ErrorText>
      </Sheet>
    );
  }

  const last = event.endDate ?? event.date;
  const busyIds = state.members.filter((m) => Object.entries(state.busy).some(([d, ids]) => d >= event.date && d <= last && ids.includes(m.id))).map((m) => m.id);
  const creator = member(event.createdById);
  const editor = member(event.updatedById);

  return (
    <Sheet title={event.title} onClose={onClose}>
      <div className={`wk-event-facts wk-c${event.color}`}>
        <Flower size={120} center="transparent" />
        <p><b>{when(event)}</b></p>
        {event.location && <p><a href={`https://maps.apple.com/?q=${encodeURIComponent(event.location)}`} target="_blank" rel="noopener noreferrer">{event.location}</a></p>}
        {event.link && <p><a href={event.link} target="_blank" rel="noopener noreferrer">{event.link.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")}</a></p>}
      </div>
      {event.details && <p className="wk-details">{event.details}</p>}
      <button type="button" className="wk-btn wk-soft" onClick={() => setEditing(true)}>Edit event</button>

      {busyIds.length > 0 && <><h3>Busy that day</h3><People ids={busyIds} /></>}

      <h3>The list</h3>
      <ul className="wk-list">
        {event.items.map((item) => <ListItem key={item.id} item={item} />)}
      </ul>
      <AddLines eventId={event.id} />

      <h3>Comments</h3>
      <ul className="wk-comments">
        {event.comments.map((c) => {
          const author = member(c.memberId);
          return author ? (
            <li key={c.id}>
              <Avatar member={author} size={34} />
              <div>
                <p className="wk-comment-by"><b>{author.name}</b> {new Date(c.createdAt).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
                <p>{c.text}</p>
                {c.memberId === me.id && <ConfirmButton label="Delete" confirm="Tap again to delete" disabled={busy} onConfirm={() => submit("comment.delete", { id: c.id })} />}
              </div>
            </li>
          ) : null;
        })}
      </ul>
      <form
        className="wk-inline"
        onSubmit={async (e) => {
          e.preventDefault();
          if (await submit("comment.add", { eventId: event.id, text: comment })) setComment("");
        }}
      >
        <textarea aria-label="Write a comment" placeholder="Say something" rows={1} maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)} required />
        <button className="wk-btn wk-small" disabled={busy || !comment.trim()}>Post</button>
      </form>
      <ErrorText>{error}</ErrorText>
      <p className="wk-fine">
        {creator ? `Added by ${creator.name}.` : ""} {editor ? `Last changed by ${editor.name}.` : ""}
      </p>
    </Sheet>
  );
}

function AddLines({ eventId }: { eventId: string }) {
  const { state } = useClub();
  const { submit, busy, error } = useSubmit();
  const [text, setText] = useState("");
  return (
    <>
      <form
        className="wk-inline"
        onSubmit={async (e) => {
          e.preventDefault();
          const items = parseLines(text, state.members);
          if (items.length && (await submit("item.add", { eventId, items }))) setText("");
        }}
      >
        <textarea aria-label="Add to the list, one thing per line" placeholder="Add things, one per line" rows={Math.min(8, text.split("\n").length)} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="wk-btn wk-small" disabled={busy || !text.trim()}>Add</button>
      </form>
      <ErrorText>{error}</ErrorText>
    </>
  );
}

function ListItem({ item }: { item: EventItem }) {
  const { member } = useClub();
  const { submit, busy, error } = useSubmit();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.text);
  const [who, setWho] = useState(item.assigneeIds);
  const people = item.assigneeIds.map(member).filter((m) => !!m);

  if (editing) {
    return (
      <li className="is-editing">
        <form
          className="wk-form"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await submit("item.update", { id: item.id, text, assigneeIds: who })) setEditing(false);
          }}
        >
          <label className="wk-field">On the list<input value={text} onChange={(e) => setText(e.target.value)} maxLength={500} required /></label>
          <div className="wk-field">Who&rsquo;s on it?<PersonPicker value={who} onChange={setWho} /></div>
          <ErrorText>{error}</ErrorText>
          <div className="wk-row">
            <button className="wk-btn wk-small" disabled={busy}>Save</button>
            <button type="button" className="wk-text-btn" onClick={() => setEditing(false)}>Cancel</button>
            <ConfirmButton label="Remove" confirm="Tap again to remove" disabled={busy} onConfirm={() => submit("item.delete", { id: item.id })} />
          </div>
        </form>
      </li>
    );
  }
  return (
    <li className={item.done ? "is-done" : ""}>
      <button type="button" className="wk-bullet" aria-pressed={item.done} aria-label={`Done: ${item.text}`} disabled={busy} onClick={() => submit("item.update", { id: item.id, done: !item.done })}>
        <Flower size={24} />
      </button>
      <button type="button" className="wk-list-text" aria-label={`Edit ${item.text}`} onClick={() => { setText(item.text); setWho(item.assigneeIds); setEditing(true); }}>
        <span>{item.text}</span>
        {people.length ? (
          <span className="wk-tags">{people.map((m) => <span key={m.id} className="wk-tag"><Avatar member={m} size={20} /> {m.name}</span>)}</span>
        ) : (
          <span className="wk-tag is-empty"><Icon name="tag" size={18} /> Tag</span>
        )}
      </button>
      <ErrorText>{error}</ErrorText>
    </li>
  );
}
