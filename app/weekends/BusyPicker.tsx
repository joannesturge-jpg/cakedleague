"use client";

import { useState } from "react";
import { addMonths, isWeekend, localToday, longDate, monthCells, monthName } from "@/lib/weekends/dates";
import { ErrorText, Flower, useClub, useSubmit } from "./ui";

const MONTHS = 12;

export function WeekdayRow() {
  return (
    <div className="wk-grid wk-dow" aria-hidden="true">
      {["M", "T", "W", "T", "Fri", "Sat", "Sun"].map((d, i) => <span key={i}>{d}</span>)}
    </div>
  );
}

// Leaves out weeks that are already over.
function weeksFrom(month: string, today: string) {
  const cells = monthCells(month);
  const next = cells.findIndex((d) => d && d >= today);
  return cells.slice(next - (next % 7));
}

export function BusyPicker({ onDone }: { onDone: () => void }) {
  const { state, me } = useClub();
  const { submit, busy, error } = useSubmit();
  const [today] = useState(localToday);
  const months = Array.from({ length: MONTHS }, (_, i) => addMonths(today, i));
  const last = `${months[MONTHS - 1]}-31`;
  const to = monthCells(months[MONTHS - 1]).at(-1)!;
  const [picked, setPicked] = useState(
    () => new Set(Object.keys(state.busy).filter((d) => d >= today && d <= last && state.busy[d].includes(me.id)))
  );

  function toggle(date: string) {
    const next = new Set(picked);
    if (!next.delete(date)) next.add(date);
    setPicked(next);
  }

  return (
    <div className="wk wk-picker">
      <header className="wk-picker-head">
        <h1>When are you busy?</h1>
        <p>Tap every Friday, Saturday or Sunday you can&rsquo;t make it. Leave the free ones blank.</p>
      </header>
      <div className="wk-picker-dow"><WeekdayRow /></div>
      <main>
        {months.filter((m) => monthCells(m).some((d) => d && d >= today && isWeekend(d))).map((month) => (
          <section key={month}>
            <h2>{monthName(month)} <small>{month.slice(0, 4)}</small></h2>
            <div className="wk-grid">
              {weeksFrom(month, today).map((date, i) => {
                if (!date) return <span key={`pad${i}`} />;
                const day = Number(date.slice(8));
                if (!isWeekend(date)) return <span key={date} className="wk-weekday">{day}</span>;
                const on = picked.has(date);
                return (
                  <button key={date} type="button" className="wk-pick" aria-pressed={on} aria-label={`${longDate(date)}, busy`} disabled={date < today} onClick={() => toggle(date)}>
                    {on && <Flower size={56} center="transparent" />}
                    <span>{day}</span>
                  </button>
                );
              })}
            </div>
          </section>
        ))}
      </main>
      <footer className="wk-picker-foot">
        <ErrorText>{error}</ErrorText>
        <button
          type="button"
          className="wk-btn"
          disabled={busy}
          onClick={async () => {
            if (await submit("busy.save", { from: today, to, dates: [...picked] })) onDone();
          }}
        >
          {picked.size ? `Submit ${picked.size} busy ${picked.size === 1 ? "date" : "dates"}` : "Submit, I'm totally free"}
        </button>
        <button type="button" className="wk-text-btn" onClick={onDone}>{me.busySaved ? "Cancel" : "Skip for now"}</button>
      </footer>
    </div>
  );
}
