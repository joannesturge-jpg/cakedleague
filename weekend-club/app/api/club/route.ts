import { randomBytes, randomInt } from "crypto";
import { Prisma } from "@prisma/client";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/rate-limit";
import { checkPin, endSession, getMember, hashPin, startSession } from "@/lib/auth";
import { isDate, isWeekend } from "@/lib/dates";
import { isClosed, loadState } from "@/lib/state";

export const dynamic = "force-dynamic";

type Body = Record<string, unknown>;
type Me = { id: string; isOwner: boolean };

// Thrown for anything the person can fix; the message is shown to them as is.
class Oops extends Error {
  constructor(message: string, public status = 400) {
    super(message);
  }
}

function text(value: unknown, label: string, max: number, required = false) {
  if (value !== undefined && value !== null && typeof value !== "string") throw new Oops(`${label} isn't valid.`);
  const result = (value ?? "").trim();
  if (required && !result) throw new Oops(`${label} can't be empty.`);
  if (result.length > max) throw new Oops(`${label} is too long (${max} characters max).`);
  return result;
}

const id = (value: unknown) => text(value, "That", 60, true);
const list = (value: unknown, max: number): unknown[] => {
  if (!Array.isArray(value)) return [];
  if (value.length > max) throw new Oops(`That's too many at once (${max} max).`);
  return value;
};

function pinOf(value: unknown) {
  if (typeof value !== "string" || !/^\d{4}$/.test(value)) throw new Oops("Your PIN needs to be 4 numbers.");
  return value;
}

function nameOf(value: unknown) {
  const name = text(value, "Your name", 24, true).replace(/\s+/g, " ");
  return { name, nameKey: name.toLowerCase() };
}

function timeOf(value: unknown) {
  if (!value) return null;
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw new Oops("That time isn't valid.");
  return value;
}

function linkOf(value: unknown) {
  const raw = text(value, "The link", 1000);
  if (!raw) return "";
  const link = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  if (!/^https?:\/\/[^\s]+$/i.test(link)) throw new Oops("That link doesn't look right.");
  return link;
}

async function realMembers(value: unknown) {
  const ids = list(value, 100).filter((v): v is string => typeof v === "string");
  if (!ids.length) return [];
  const found = await prisma.weekendMember.findMany({ where: { id: { in: ids } }, select: { id: true } });
  return found.map((m) => m.id);
}

// The event form always sends the whole form, for both creating and editing.
function eventFields(body: Body) {
  if (!isDate(body.date)) throw new Oops("Pick a date for the event.");
  const endDate = body.endDate ? body.endDate : null;
  if (endDate !== null && !isDate(endDate)) throw new Oops("That end date isn't valid.");
  if (endDate && endDate < body.date) throw new Oops("The last day can't be before the first day.");
  return {
    title: text(body.title, "The event name", 100, true),
    date: body.date,
    endDate: endDate === body.date ? null : endDate,
    startTime: timeOf(body.startTime),
    endTime: timeOf(body.endTime),
    location: text(body.location, "The place", 300),
    link: linkOf(body.link),
    details: text(body.details, "The details", 10000),
    color: [0, 1, 2, 3, 4].includes(body.color as number) ? (body.color as number) : 0,
  };
}

async function itemFields(value: unknown) {
  const items = list(value, 200) as Body[];
  return Promise.all(
    items.map(async (item) => ({
      text: text(item?.text, "Each line", 500, true),
      assigneeIds: await realMembers(item?.assigneeIds),
    }))
  );
}

async function requireEvent(value: unknown) {
  const event = await prisma.weekendEvent.findUnique({ where: { id: id(value) }, select: { id: true } });
  if (!event) throw new Oops("That event was deleted.", 404);
  return event.id;
}

async function requirePoll(value: unknown) {
  const poll = await prisma.weekendPoll.findUnique({ where: { id: id(value) }, include: { options: true } });
  if (!poll) throw new Oops("That poll was deleted.", 404);
  return poll;
}

function requireOwner(me: Me) {
  if (!me.isOwner) throw new Oops("Only the person who started the club can do that.", 403);
}

const actions: Record<string, (body: Body, me: Me) => Promise<unknown>> = {
  async "busy.save"(body, me) {
    if (!isDate(body.from) || !isDate(body.to)) throw new Oops("Those dates aren't valid.");
    const { from, to } = body as { from: string; to: string };
    const dates = [...new Set(list(body.dates, 400))];
    if (!dates.every((d): d is string => isDate(d) && isWeekend(d) && d >= from && d <= to)) {
      throw new Oops("Busy dates can only be Fridays, Saturdays and Sundays.");
    }
    await prisma.$transaction([
      prisma.weekendBusyDay.deleteMany({ where: { memberId: me.id, date: { gte: from, lte: to } } }),
      prisma.weekendBusyDay.createMany({
        data: (dates as string[]).map((date) => ({ memberId: me.id, date })),
        skipDuplicates: true,
      }),
      prisma.weekendMember.update({ where: { id: me.id }, data: { busySavedAt: new Date() } }),
    ]);
  },

  async "event.create"(body, me) {
    const items = await itemFields(body.items);
    await prisma.weekendEvent.create({
      data: {
        ...eventFields(body),
        createdById: me.id,
        items: { create: items.map((item, position) => ({ ...item, position })) },
      },
    });
  },
  async "event.update"(body, me) {
    const eventId = await requireEvent(body.id);
    await prisma.weekendEvent.update({
      where: { id: eventId },
      data: { ...eventFields(body), updatedById: me.id },
    });
  },
  async "event.delete"(body) {
    await prisma.weekendEvent.deleteMany({ where: { id: id(body.id) } });
  },

  async "item.add"(body) {
    const eventId = await requireEvent(body.eventId);
    const items = await itemFields(body.items);
    const last = await prisma.weekendEventItem.aggregate({ where: { eventId }, _max: { position: true } });
    const start = (last._max.position ?? -1) + 1;
    await prisma.weekendEventItem.createMany({
      data: items.map((item, i) => ({ ...item, eventId, position: start + i })),
    });
  },
  async "item.update"(body) {
    const data: Prisma.WeekendEventItemUpdateInput = {};
    if (body.text !== undefined) data.text = text(body.text, "The line", 500, true);
    if (typeof body.done === "boolean") data.done = body.done;
    if (body.assigneeIds !== undefined) data.assigneeIds = await realMembers(body.assigneeIds);
    const { count } = await prisma.weekendEventItem.updateMany({ where: { id: id(body.id) }, data });
    if (!count) throw new Oops("That line was deleted.", 404);
  },
  async "item.delete"(body) {
    await prisma.weekendEventItem.deleteMany({ where: { id: id(body.id) } });
  },

  async "comment.add"(body, me) {
    const eventId = await requireEvent(body.eventId);
    await prisma.weekendComment.create({
      data: { eventId, memberId: me.id, text: text(body.text, "Your comment", 2000, true) },
    });
  },
  async "comment.delete"(body, me) {
    await prisma.weekendComment.deleteMany({ where: { id: id(body.id), memberId: me.id } });
  },

  async "poll.create"(body, me) {
    const options = list(body.options, 30).map((o) => text(o, "An option", 200)).filter(Boolean);
    if (new Set(options.map((o) => o.toLowerCase())).size !== options.length) {
      throw new Oops("Two of your options are the same.");
    }
    if (options.length < 2) throw new Oops("Add at least two options.");
    const maxPicks = Number.isInteger(body.maxPicks) ? (body.maxPicks as number) : 1;
    if (maxPicks < 0 || maxPicks > 30) throw new Oops("That pick limit isn't valid.");
    const closesAt = body.closesAt ? new Date(String(body.closesAt)) : null;
    if (closesAt && !(closesAt.getTime() > Date.now())) throw new Oops("Pick a closing day that hasn't passed.");
    await prisma.weekendPoll.create({
      data: {
        question: text(body.question, "Your question", 200, true),
        details: text(body.details, "The details", 2000),
        maxPicks,
        anonymous: body.anonymous === true,
        allowAdd: body.allowAdd === true,
        closesAt,
        createdById: me.id,
        options: { create: options.map((o, position) => ({ text: o, position })) },
      },
    });
  },
  async "poll.vote"(body, me) {
    const poll = await requirePoll(body.id);
    if (isClosed(poll)) throw new Oops("This poll is closed.");
    const picks = [...new Set(list(body.optionIds, 100))] as string[];
    if (!picks.every((p) => poll.options.some((o) => o.id === p))) throw new Oops("That option is gone.");
    if (poll.maxPicks && picks.length > poll.maxPicks) {
      throw new Oops(`You can pick up to ${poll.maxPicks} in this poll.`);
    }
    await prisma.$transaction([
      prisma.weekendPollVote.deleteMany({ where: { pollId: poll.id, memberId: me.id } }),
      prisma.weekendPollVote.createMany({
        data: picks.map((optionId) => ({ optionId, pollId: poll.id, memberId: me.id })),
        skipDuplicates: true,
      }),
    ]);
  },
  async "poll.addOption"(body) {
    const poll = await requirePoll(body.id);
    if (!poll.allowAdd || isClosed(poll)) throw new Oops("You can't add options to this poll.", 403);
    const option = text(body.text, "Your option", 200, true);
    if (poll.options.length >= 30) throw new Oops("This poll is full (30 options max).");
    if (poll.options.some((o) => o.text.toLowerCase() === option.toLowerCase())) {
      throw new Oops("That option is already there.");
    }
    await prisma.weekendPollOption.create({
      data: { pollId: poll.id, text: option, position: poll.options.length },
    });
  },
  async "poll.setClosed"(body, me) {
    const poll = await requirePoll(body.id);
    if (poll.createdById !== me.id) requireOwner(me);
    await prisma.weekendPoll.update({
      where: { id: poll.id },
      // Reopening also drops a closing day that has already passed.
      data: body.closed === true ? { closedAt: new Date() } : { closedAt: null, closesAt: null },
    });
  },
  async "poll.delete"(body, me) {
    const poll = await requirePoll(body.id);
    if (poll.createdById !== me.id) requireOwner(me);
    await prisma.weekendPoll.delete({ where: { id: poll.id } });
  },

  async "profile.name"(body, me) {
    await prisma.weekendMember.update({ where: { id: me.id }, data: nameOf(body.name) });
  },
  async "profile.photo"(body, me) {
    const photo = body.photo;
    if (photo === null) {
      await prisma.weekendMember.update({ where: { id: me.id }, data: { photo: null, photoAt: null } });
      return;
    }
    if (typeof photo !== "string" || !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/.test(photo)) {
      throw new Oops("That picture didn't work. Try another one.");
    }
    if (photo.length > 400_000) throw new Oops("That picture is too big.");
    await prisma.weekendMember.update({ where: { id: me.id }, data: { photo, photoAt: new Date() } });
  },
  async "profile.pin"(body, me) {
    const next = pinOf(body.next);
    const result = await checkPin(me.id, pinOf(body.current));
    if (result === "locked") throw new Oops("Too many tries. Wait 15 minutes and try again.", 429);
    if (result === "wrong") throw new Oops("Your current PIN isn't right.");
    // Signs out any other phone still using the old PIN, but not this one.
    const updated = await prisma.weekendMember.update({
      where: { id: me.id },
      data: { pinHash: await hashPin(next), tokenVersion: { increment: 1 } },
    });
    await startSession(updated.id, updated.tokenVersion);
  },

  async "member.resetPin"(body, me) {
    requireOwner(me);
    const memberId = id(body.id);
    if (memberId === me.id) throw new Oops("Change your own PIN from your profile.");
    const pin = String(randomInt(0, 10000)).padStart(4, "0");
    const { count } = await prisma.weekendMember.updateMany({
      where: { id: memberId },
      data: { pinHash: await hashPin(pin), tokenVersion: { increment: 1 }, failedPins: 0, lockedUntil: null },
    });
    if (!count) throw new Oops("That person isn't in the club any more.", 404);
    return { pin };
  },
  async "member.remove"(body, me) {
    requireOwner(me);
    const memberId = id(body.id);
    if (memberId === me.id) throw new Oops("You can't remove yourself.");
    await prisma.weekendMember.deleteMany({ where: { id: memberId } });
  },
};

async function join(body: Body) {
  const { name, nameKey } = nameOf(body.name);
  const pinHash = await hashPin(pinOf(body.pin));
  const group = await prisma.weekendGroup.findUnique({ where: { id: "main" } });

  if (!group) {
    // Very first person: starts the club and gets the invite link to share.
    const [, member] = await prisma.$transaction([
      prisma.weekendGroup.create({ data: {
          inviteCode: randomBytes(9).toString("base64url"),
          sessionSecret: randomBytes(32).toString("base64url"),
        },
      }),
      prisma.weekendMember.create({ data: { name, nameKey, pinHash, isOwner: true } }),
    ]);
    return member;
  }
  if (body.invite !== group.inviteCode) {
    throw new Oops("You need the invite link to join. Ask a friend who's already in to send it.", 403);
  }
  if (await prisma.weekendMember.findUnique({ where: { nameKey }, select: { id: true } })) {
    throw new Oops("Someone already has that name. Log in if it's you, or add a last initial.");
  }
  return prisma.weekendMember.create({ data: { name, nameKey, pinHash } });
}

async function login(body: Body) {
  const { nameKey } = nameOf(body.name);
  const pin = pinOf(body.pin);
  const member = await prisma.weekendMember.findUnique({ where: { nameKey } });
  if (!member) throw new Oops("That name and PIN don't match.", 401);
  const result = await checkPin(member.id, pin);
  if (result === "locked") throw new Oops("Too many tries. Wait 15 minutes and try again.", 429);
  if (result === "wrong") throw new Oops("That name and PIN don't match.", 401);
  return member;
}

export async function GET() {
  const me = await getMember();
  if (!me) return NextResponse.json({ error: "Please log in again." }, { status: 401 });
  return NextResponse.json({ state: await loadState(me.id) });
}

export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => null)) as Body | null;
    if (!body || typeof body !== "object") throw new Oops("Something went wrong. Try again.");
    const { action } = body;

    if (action === "logout") {
      await endSession();
      return NextResponse.json({ ok: true });
    }
    if (action === "login" || action === "join") {
      if (!rateLimit(`login:ip:${clientIp(request)}`, 30, 10 * 60 * 1000)) return tooManyRequests();
      const member = action === "login" ? await login(body) : await join(body);
      await startSession(member.id, member.tokenVersion);
      return NextResponse.json({ state: await loadState(member.id) });
    }

    const me = await getMember();
    if (!me) throw new Oops("Please log in again.", 401);
    if (typeof action !== "string" || !Object.hasOwn(actions, action)) throw new Oops("Something went wrong. Try again.");
    const result = await actions[action](body, me);
    return NextResponse.json({ state: await loadState(me.id), result: result ?? null });
  } catch (error) {
    if (error instanceof Oops) return NextResponse.json({ error: error.message }, { status: error.status });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return NextResponse.json({ error: "Someone just took that. Try again." }, { status: 409 });
    }
    console.error("action failed", error);
    return NextResponse.json({ error: "Something went wrong. Try again." }, { status: 500 });
  }
}
