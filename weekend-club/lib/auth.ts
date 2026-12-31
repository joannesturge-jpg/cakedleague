import bcrypt from "bcryptjs";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

const COOKIE = "club_session";
const MAX_AGE = 60 * 60 * 24 * 365;
const MAX_TRIES = 5;
const LOCK_MS = 15 * 60 * 1000;

// Made when the club starts, so there is no key to set up by
// hand when putting the app online.
async function secretKey() {
  const group = await prisma.weekendGroup.findUnique({ where: { id: "main" }, select: { sessionSecret: true } });
  return group && new TextEncoder().encode(group.sessionSecret);
}

export async function startSession(memberId: string, tokenVersion: number) {
  const key = await secretKey();
  if (!key) throw new Error("The club hasn't been started yet");
  const token = await new SignJWT({ sub: memberId, v: tokenVersion })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key);
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function endSession() {
  (await cookies()).delete(COOKIE);
}

export async function getMember() {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const key = await secretKey();
  if (!key) return null;
  let memberId: string;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, key);
    if (typeof payload.sub !== "string") return null;
    memberId = payload.sub;
    version = payload.v;
  } catch {
    return null;
  }
  const member = await prisma.weekendMember.findUnique({
    where: { id: memberId },
    select: { id: true, isOwner: true, tokenVersion: true },
  });
  return member && member.tokenVersion === version ? member : null;
}

export const hashPin = (pin: string) => bcrypt.hash(pin, 10);

// Uses up a try *before* checking the PIN, in one atomic update, so firing
// lots of guesses at the same moment can't get around the limit.
export async function checkPin(memberId: string, pin: string): Promise<"ok" | "wrong" | "locked"> {
  const now = new Date();
  await prisma.weekendMember.updateMany({
    where: { id: memberId, lockedUntil: { lte: now } },
    data: { failedPins: 0, lockedUntil: null },
  });
  const allowed = await prisma.weekendMember.updateMany({
    where: { id: memberId, lockedUntil: null, failedPins: { lt: MAX_TRIES } },
    data: { failedPins: { increment: 1 } },
  });
  if (!allowed.count) return "locked";

  const member = await prisma.weekendMember.findUnique({ where: { id: memberId }, select: { pinHash: true } });
  if (member && (await bcrypt.compare(pin, member.pinHash))) {
    await prisma.weekendMember.update({ where: { id: memberId }, data: { failedPins: 0, lockedUntil: null } });
    return "ok";
  }
  await prisma.weekendMember.updateMany({
    where: { id: memberId, failedPins: { gte: MAX_TRIES } },
    data: { lockedUntil: new Date(now.getTime() + LOCK_MS) },
  });
  return "wrong";
}
