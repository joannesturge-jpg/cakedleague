"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ClubState } from "@/lib/weekends/types";
import { BusyPicker } from "./BusyPicker";
import { CalendarTab } from "./CalendarTab";
import { Login } from "./Login";
import { PollsTab } from "./PollsTab";
import { ProfileTab } from "./ProfileTab";
import { ClubContext, Icon, type Act } from "./ui";

const REFRESH_MS = 15_000;
const TABS = [
  { id: "profile", label: "Profile", icon: "person" },
  { id: "calendar", label: "Calendar", icon: "calendar" },
  { id: "polls", label: "Polls", icon: "poll" },
] as const;

export function App({ initial, invite, firstEver }: { initial: ClubState | null; invite: string; firstEver: boolean }) {
  const [state, setState] = useState(initial);
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("calendar");
  const [picking, setPicking] = useState(false);
  // Counts actions, so a background refresh that started before an action
  // can't bring back the old data after it.
  const actionCount = useRef(0);

  const apply = useCallback((next: ClubState | null) => {
    setState((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
  }, []);

  const act: Act = useCallback(
    async (action, payload) => {
      const mine = ++actionCount.current;
      try {
        const res = await fetch("/api/weekends", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, action }),
        });
        const data = await res.json();
        if (res.status === 401 && action !== "login") apply(null);
        if (!res.ok) return { ok: false, error: data.error || "Something went wrong. Try again." };
        if (data.state && mine === actionCount.current) apply(data.state);
        return { ok: true, result: action === "login" ? data.state : data.result };
      } catch {
        return { ok: false, error: "Couldn't connect. Check your signal and try again." };
      }
    },
    [apply]
  );

  const loggedIn = !!state;
  useEffect(() => {
    if (!loggedIn) return;
    async function refresh() {
      if (document.hidden) return;
      const seen = actionCount.current;
      try {
        const res = await fetch("/api/weekends", { cache: "no-store" });
        if (seen !== actionCount.current) return;
        if (res.status === 401) return apply(null);
        if (res.ok) apply((await res.json()).state);
      } catch {
        // Offline for a moment; the next refresh catches up.
      }
    }
    const timer = setInterval(refresh, REFRESH_MS);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [loggedIn, apply]);

  const club = useMemo(() => {
    if (!state) return null;
    const byId = new Map(state.members.map((m) => [m.id, m]));
    return { state, act, me: byId.get(state.meId)!, member: (id: string | null) => (id ? byId.get(id) : undefined) };
  }, [state, act]);

  if (!state || !club) {
    return (
      <Login
        invite={invite}
        firstEver={firstEver}
        onSubmit={async (mode, payload) => {
          const res = await act(mode, payload);
          if (!res.ok) return res.error;
          // Drops the invite code, so a Home Screen icon opens the plain app.
          window.history.replaceState(null, "", "/weekends");
          setTab("calendar");
          const mine = (res.result as ClubState | null)?.members.find((m) => m.id === res.result.meId);
          setPicking(!mine?.busySaved);
          return "";
        }}
      />
    );
  }

  return (
    <ClubContext.Provider value={club}>
      {picking ? (
        <BusyPicker onDone={() => { setPicking(false); setTab("calendar"); }} />
      ) : (
        <div className={`wk wk-tab-${tab}`}>
          <main className="wk-main">
            {tab === "profile" && <ProfileTab onPickBusy={() => setPicking(true)} />}
            {tab === "calendar" && <CalendarTab onPickBusy={() => setPicking(true)} />}
            {tab === "polls" && <PollsTab />}
          </main>
          <nav className="wk-tabs" aria-label="Main">
            {TABS.map((t) => (
              <button key={t.id} type="button" aria-current={tab === t.id ? "page" : undefined} onClick={() => { setTab(t.id); window.scrollTo(0, 0); }}>
                <Icon name={t.icon} />
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      )}
    </ClubContext.Provider>
  );
}
