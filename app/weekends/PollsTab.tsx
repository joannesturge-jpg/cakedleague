"use client";

import { useState } from "react";
import type { Poll } from "@/lib/weekends/types";
import { Avatar, ConfirmButton, ErrorText, Flower, Icon, Sheet, Toggle, useClub, useSubmit } from "./ui";

export function PollsTab() {
  const { state } = useClub();
  const [creating, setCreating] = useState(false);
  const open = state.polls.filter((p) => !p.closed);
  const closed = state.polls.filter((p) => p.closed);
  return (
    <>
      <header className="wk-top">
        <h1>Polls</h1>
        <button type="button" className="wk-btn wk-small" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> New poll</button>
      </header>
      {!state.polls.length && <p className="wk-empty">No polls yet. Ask the group something: where to eat, which weekend, what to wear.</p>}
      {open.map((p) => <PollCard key={p.id} poll={p} />)}
      {closed.length > 0 && <div className="wk-section-head"><h2>Closed</h2></div>}
      {closed.map((p) => <PollCard key={p.id} poll={p} />)}
      {creating && <Sheet title="New poll" onClose={() => setCreating(false)}><PollForm onDone={() => setCreating(false)} /></Sheet>}
    </>
  );
}

function rules(p: Poll) {
  const picks = p.maxPicks === 1 ? "Pick one" : p.maxPicks ? `Pick up to ${p.maxPicks}` : "Pick as many as you like";
  const closes = !p.closed && p.closesAt ? `closes ${new Date(p.closesAt).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}` : "";
  return [p.closed ? "Closed" : picks, p.anonymous ? "names hidden" : "", closes].filter(Boolean).join(", ");
}

function PollCard({ poll }: { poll: Poll }) {
  const { me, member } = useClub();
  const { submit, busy, error, setError } = useSubmit();
  const [adding, setAdding] = useState("");
  const mine = poll.options.filter((o) => o.mine).map((o) => o.id);
  const top = Math.max(...poll.options.map((o) => o.count));
  const creator = member(poll.createdById);

  function vote(id: string) {
    let next: string[];
    if (mine.includes(id)) next = mine.filter((v) => v !== id);
    else if (poll.maxPicks === 1) next = [id];
    else if (poll.maxPicks && mine.length >= poll.maxPicks) {
      setError(`You can pick up to ${poll.maxPicks}. Tap one of yours to take it back first.`);
      return;
    } else next = [...mine, id];
    submit("poll.vote", { id: poll.id, optionIds: next });
  }

  return (
    <article className="wk-card wk-poll">
      <h2>{poll.question}</h2>
      {poll.details && <p className="wk-details">{poll.details}</p>}
      <p className="wk-fine">{rules(poll)}</p>
      <div className="wk-options">
        {poll.options.map((o) => {
          const voters = o.voterIds.map(member).filter((m) => !!m);
          return (
            <button key={o.id} type="button" className={`wk-option ${o.count && o.count === top ? "is-top" : ""}`} aria-pressed={o.mine} disabled={busy || poll.closed} onClick={() => vote(o.id)}>
              <span className="wk-bar" style={{ width: `${poll.voterCount ? (o.count / poll.voterCount) * 100 : 0}%` }} />
              <Flower size={26} />
              <span className="wk-option-text">{o.text}</span>
              <span className="wk-faces">{voters.slice(0, 4).map((m) => <Avatar key={m.id} member={m} size={22} />)}</span>
              <b aria-label={`${o.count} votes`}>{o.count}</b>
            </button>
          );
        })}
      </div>
      {poll.allowAdd && !poll.closed && (
        <form
          className="wk-inline"
          onSubmit={async (e) => {
            e.preventDefault();
            if (await submit("poll.addOption", { id: poll.id, text: adding })) setAdding("");
          }}
        >
          <input aria-label="Add an option" placeholder="Add an option" maxLength={200} value={adding} onChange={(e) => setAdding(e.target.value)} />
          <button className="wk-btn wk-small" disabled={busy || !adding.trim()}>Add</button>
        </form>
      )}
      <ErrorText>{error}</ErrorText>
      <footer>
        <span className="wk-fine">{creator ? `${creator.name} asked. ` : ""}{poll.voterCount} {poll.voterCount === 1 ? "person has" : "people have"} voted</span>
        {(poll.createdById === me.id || me.isOwner) && (
          <span className="wk-row">
            <button type="button" className="wk-text-btn" disabled={busy} onClick={() => submit("poll.setClosed", { id: poll.id, closed: !poll.closed })}>{poll.closed ? "Reopen" : "Close poll"}</button>
            <ConfirmButton label="Delete" confirm="Tap again to delete" disabled={busy} onConfirm={() => submit("poll.delete", { id: poll.id })} />
          </span>
        )}
      </footer>
    </article>
  );
}

function PollForm({ onDone }: { onDone: () => void }) {
  const { submit, busy, error } = useSubmit();
  const [question, setQuestion] = useState("");
  const [details, setDetails] = useState("");
  const [options, setOptions] = useState(["", "", ""]);
  const [multi, setMulti] = useState(false);
  const [limit, setLimit] = useState("0");
  const [allowAdd, setAllowAdd] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [closes, setCloses] = useState("");
  const filled = options.filter((o) => o.trim()).length;

  return (
    <form
      className="wk-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const res = await submit("poll.create", {
          question, details, options, allowAdd, anonymous,
          maxPicks: multi ? Number(limit) : 1,
          // Open until the end of that day, on this phone's clock.
          closesAt: closes ? new Date(`${closes}T23:59:59`).toISOString() : null,
        });
        if (res) onDone();
      }}
    >
      <label className="wk-field">Question<input value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={200} placeholder="Beach or mountains?" required /></label>
      <label className="wk-field">Details<textarea value={details} onChange={(e) => setDetails(e.target.value)} rows={2} maxLength={2000} placeholder="Optional" /></label>
      <fieldset className="wk-field">
        <legend>Options</legend>
        {options.map((o, i) => (
          <div key={i} className="wk-option-edit">
            <Flower size={22} />
            <input aria-label={`Option ${i + 1}`} value={o} maxLength={200} onChange={(e) => setOptions(options.map((v, j) => (j === i ? e.target.value : v)))} />
            {options.length > 2 && <button type="button" className="wk-round" aria-label={`Remove option ${i + 1}`} onClick={() => setOptions(options.filter((_, j) => j !== i))}><Icon name="close" size={16} /></button>}
          </div>
        ))}
        {options.length < 30 && <button type="button" className="wk-text-btn" onClick={() => setOptions([...options, ""])}>Add another option</button>}
      </fieldset>
      <fieldset className="wk-rules">
        <legend>Rules</legend>
        <Toggle label="Pick more than one" checked={multi} onChange={setMulti} />
        {multi && (
          <label className="wk-field">
            How many can each person pick?
            <select value={limit} onChange={(e) => setLimit(e.target.value)}>
              <option value="0">As many as they like</option>
              {Array.from({ length: Math.max(1, Math.min(filled, 30) - 1) }, (_, i) => <option key={i} value={i + 2}>Up to {i + 2}</option>)}
            </select>
          </label>
        )}
        <Toggle label="Friends can add options" checked={allowAdd} onChange={setAllowAdd} />
        <Toggle label="Hide who voted for what" hint="Everyone still sees the totals" checked={anonymous} onChange={setAnonymous} />
        <label className="wk-field">Closes at the end of<input type="date" value={closes} onChange={(e) => setCloses(e.target.value)} /><small>Leave blank to keep it open.</small></label>
      </fieldset>
      <ErrorText>{error}</ErrorText>
      <button className="wk-btn" disabled={busy}>Post poll</button>
    </form>
  );
}
