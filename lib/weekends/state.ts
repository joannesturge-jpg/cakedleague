import { prisma } from "@/lib/prisma";
import type { ClubState } from "@/lib/weekends/types";

// Everything the app shows, in one go. A friend group's data is small, and one
// payload keeps every screen in step with the others.
export async function loadState(meId: string): Promise<ClubState> {
  const [group, members, busyDays, events, polls] = await Promise.all([
    prisma.weekendGroup.findUnique({ where: { id: "main" } }),
    prisma.weekendMember.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, photoAt: true, isOwner: true, busySavedAt: true },
    }),
    prisma.weekendBusyDay.findMany({ orderBy: { memberId: "asc" } }),
    prisma.weekendEvent.findMany({
      orderBy: [{ date: "asc" }, { startTime: "asc" }, { createdAt: "asc" }],
      include: {
        items: { orderBy: [{ position: "asc" }, { id: "asc" }] },
        comments: { orderBy: { createdAt: "asc" } },
      },
    }),
    prisma.weekendPoll.findMany({
      orderBy: { createdAt: "desc" },
      include: { options: { orderBy: [{ position: "asc" }, { id: "asc" }], include: { votes: true } } },
    }),
  ]);

  const busy: Record<string, string[]> = {};
  for (const b of busyDays) (busy[b.date] ??= []).push(b.memberId);

  return {
    meId,
    inviteCode: group?.inviteCode ?? "",
    members: members.map((m, i) => ({
      id: m.id,
      name: m.name,
      photo: m.photoAt ? `/api/weekends/photo/${m.id}?v=${m.photoAt.getTime()}` : null,
      color: i % 5,
      isOwner: m.isOwner,
      busySaved: !!m.busySavedAt,
    })),
    busy,
    events: events.map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      endDate: e.endDate,
      startTime: e.startTime,
      endTime: e.endTime,
      location: e.location,
      link: e.link,
      details: e.details,
      color: e.color,
      createdById: e.createdById,
      updatedById: e.updatedById,
      items: e.items.map(({ id, text, done, assigneeIds }) => ({ id, text, done, assigneeIds })),
      comments: e.comments.map((c) => ({
        id: c.id,
        memberId: c.memberId,
        text: c.text,
        createdAt: c.createdAt.toISOString(),
      })),
    })),
    polls: polls.map((p) => ({
      id: p.id,
      question: p.question,
      details: p.details,
      maxPicks: p.maxPicks,
      anonymous: p.anonymous,
      allowAdd: p.allowAdd,
      closesAt: p.closesAt?.toISOString() ?? null,
      closed: isClosed(p),
      createdById: p.createdById,
      voterCount: new Set(p.options.flatMap((o) => o.votes.map((v) => v.memberId))).size,
      options: p.options.map((o) => ({
        id: o.id,
        text: o.text,
        count: o.votes.length,
        mine: o.votes.some((v) => v.memberId === meId),
        voterIds: p.anonymous ? [] : o.votes.map((v) => v.memberId),
      })),
    })),
  };
}

export function isClosed(poll: { closedAt: Date | null; closesAt: Date | null }) {
  return !!poll.closedAt || (!!poll.closesAt && poll.closesAt <= new Date());
}
