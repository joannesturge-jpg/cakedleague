"use client";

import { useState } from "react";
import { addMonths, clock, isWeekend, localToday, longDate, monthCells, monthName, shortDate } from "@/lib/weekends/dates";
import type { ClubEvent } from "@/lib/weekends/types";
import { WeekdayRow } from "./BusyPicker";
import { EventForm, EventSheet } from "./EventSheet";
import { Avatar, Flower, Icon, People, Sheet, useClub } from "./ui";

export const eventOn = (e: ClubEvent, date: string) => e.date <= date && date <= (e.endDate ?? e.date);

export function when(e: ClubEvent) {
  const days = e.endDate ? `${shortDate(e.date)} to ${shortDate(e.endDate)}` : shortDate(e.date);
  const time = e.startTime ? `, ${clock(e.startTime)}${e.endTime ? ` to ${clock(e.endTime)}` : ""}` : "";
  return days + time;
}

type Open = { kind: "day"; date: string } | { kind: "event"; id: string } | { kind: "new"; date: string } | null;

export function CalendarTab({ onPickBusy }: { onPickBusy: () => void }) {
  const { state, me, member } = useClub();
  const today = localToday();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [open, setOpen] = useState<Open>(null);

  const cells = monthCells(month);
  const first = `${month}-01`;
  const last = cells.at(-1)!;
  const events = state.events.filter((e) => e.date <= last && (e.endDate ?? e.date) >= first);
  const waiting = state.members.filter((m) => !m.busySaved);
  const openEvent = open?.kind === "event" ? state.events.find((e) => e.id === open.id) : undefined;

  return (
    <>
      <header className="wk-top">
        <h1>
          {monthName(month)}
          <small>{month.slice(0, 4)}</small>
        </h1>
        <div className="wk-top-actions">
          <button type="button" className="wk-round" onClick={() => setMonth(addMonths(month, -1))} aria-label="Previous month"><Icon name="left" size={20} /></button>
          <button type="button" className="wk-round" onClick={() => setMonth(addMonths(month, 1))} aria-label="Next month"><Icon name="right" size={20} /></button>
        </div>
      </header>

      {!me.busySaved && (
        <button type="button" className="wk-nudge" onClick={onPickBusy}>
          <Flower size={34} />
          <span><b>Add your busy dates</b> so everyone knows when you&rsquo;re free</span>
          <Icon name="right" size={18} />
        </button>
      )}

      <section className="wk-card wk-cal">
        <WeekdayRow />
        <div className="wk-grid">
          {cells.map((date, i) => {
            if (!date) return <span key={`pad${i}`} />;
            const dayEvents = state.events.filter((e) => eventOn(e, date));
            const busy = (state.busy[date] ?? []).map(member).filter((m) => !!m);
            const weekend = isWeekend(date);
            const allFree = weekend && date >= today && !busy.length && !waiting.length;
            const label = [
              longDate(date),
              dayEvents.map((e) => e.title).join(", "),
              busy.length ? `busy: ${busy.map((m) => m.name).join(", ")}` : allFree ? "everyone's free" : "",
            ].filter(Boolean).join(". ");
            return (
              <button
                key={date}
                type="button"
                className={`wk-day ${weekend ? "is-weekend" : ""} ${date < today ? "is-past" : ""} ${date === today ? "is-today" : ""} ${allFree ? "is-free" : ""}`}
                aria-label={label}
                onClick={() => setOpen({ kind: "day", date })}
              >
                <span className="wk-day-num">
                  {Number(date.slice(8))}
                  {allFree && <Flower size={15} />}
                </span>
                {weekend
                  ? dayEvents.slice(0, 2).map((e) => <span key={e.id} className={`wk-pill wk-c${e.color}`}>{e.title}</span>)
                  : dayEvents.length > 0 && <Flower size={16} className={`wk-t${dayEvents[0].color}`} />}
                {weekend && dayEvents.length > 2 && <span className="wk-more">+{dayEvents.length - 2} more</span>}
                {weekend && busy.length > 0 && (
                  <span className="wk-faces">
                    {busy.slice(0, busy.length > 4 ? 3 : 4).map((m) => <Avatar key={m.id} member={m} size={20} />)}
                    {busy.length > 4 && <span>+{busy.length - 3}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="wk-key">
          Faces are who&rsquo;s busy.{" "}
          {waiting.length ? (
            <>Still waiting on {waiting.map((m) => (m.id === me.id ? "you" : m.name)).join(", ")}.</>
          ) : (
            <><Flower size={14} /> means everyone&rsquo;s free.</>
          )}
        </p>
      </section>

      <div className="wk-section-head">
        <h2>This month</h2>
        <button type="button" className="wk-btn wk-small" onClick={() => setOpen({ kind: "new", date: month === today.slice(0, 7) ? today : first })}>
          <Icon name="plus" size={16} /> New event
        </button>
      </div>
      {events.length ? (
        <ul className="wk-events">
          {events.map((e) => (
            <li key={e.id}><EventRow event={e} onOpen={() => setOpen({ kind: "event", id: e.id })} /></li>
          ))}
        </ul>
      ) : (
        <p className="wk-empty">Nothing planned in {monthName(month)} yet. Tap a day to start something.</p>
      )}

      {open?.kind === "day" && (
        <DaySheet date={open.date} onClose={() => setOpen(null)} onEvent={(id) => setOpen({ kind: "event", id })} onNew={() => setOpen({ kind: "new", date: open.date })} />
      )}
      {open?.kind === "new" && (
        <Sheet title="New event" onClose={() => setOpen(null)}>
          <EventForm date={open.date} onDone={() => setOpen(null)} />
        </Sheet>
      )}
      {open?.kind === "event" && <EventSheet key={open.id} event={openEvent} onClose={() => setOpen(null)} />}
    </>
  );
}

function EventRow({ event, onOpen }: { event: ClubEvent; onOpen: () => void }) {
  return (
    <button type="button" className="wk-event-row" onClick={onOpen}>
      <Flower size={40} className={`wk-t${event.color}`} />
      <span>
        <b>{event.title}</b>
        <small>{when(event)}</small>
        {event.location && <small>{event.location}</small>}
      </span>
      <Icon name="right" size={18} />
    </button>
  );
}

function DaySheet({ date, onClose, onEvent, onNew }: { date: string; onClose: () => void; onEvent: (id: string) => void; onNew: () => void }) {
  const { state } = useClub();
  const events = state.events.filter((e) => eventOn(e, date));
  const busy = state.busy[date] ?? [];
  const free = state.members.filter((m) => m.busySaved && !busy.includes(m.id)).map((m) => m.id);
  const waiting = state.members.filter((m) => !m.busySaved && !busy.includes(m.id)).map((m) => m.id);
  return (
    <Sheet title={longDate(date)} onClose={onClose}>
      {events.length > 0 && (
        <ul className="wk-events">
          {events.map((e) => <li key={e.id}><EventRow event={e} onOpen={() => onEvent(e.id)} /></li>)}
        </ul>
      )}
      {isWeekend(date) && (
        <>
          {free.length > 0 && <><h3>{busy.length || waiting.length ? "Free" : "Everyone's free"}</h3><People ids={free} /></>}
          {busy.length > 0 && <><h3>Busy</h3><People ids={busy} /></>}
          {waiting.length > 0 && <><h3>Hasn&rsquo;t said yet</h3><People ids={waiting} /></>}
        </>
      )}
      <button type="button" className="wk-btn" onClick={onNew}>Plan something this day</button>
    </Sheet>
  );
}
