import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

const COOKIE = "weekends_session";
const MAX_AGE = 60 * 60 * 24 * 365;
const MAX_TRIES = 5;
const LOCK_MS = 15 * 60 * 1000;

function secretKey() {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return new TextEncoder().encode(secret);
}

// The version claim is "wv", not "tv", so this token can never pass for a
// Caked Leagues session even though both are signed with JWT_SECRET.
export async function startSession(memberId: string, tokenVersion: number) {
  const token = await new SignJWT({ sub: memberId, wv: tokenVersion, purpose: "weekends" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secretKey());
  cookies().set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export function endSession() {
  cookies().delete(COOKIE);
}

export async function getMember() {
  const token = cookies().get(COOKIE)?.value;
  if (!token) return null;
  let memberId: string;
  let version: unknown;
  try {
    const { payload } = await jwtVerify(token, secretKey());
    if (payload.purpose !== "weekends" || typeof payload.sub !== "string") return null;
    memberId = payload.sub;
    version = payload.wv;
  } catch {
    return null;
  }
  const member = await prisma.weekendMember.findUnique({
    where: { id: memberId },
    select: { id: true, isOwner: true, tokenVersion: true },
  });
  return member && member.tokenVersion === version ? member : null;
}

export const hashPin = hashPassword;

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
  if (member && (await verifyPassword(pin, member.pinHash))) {
    await prisma.weekendMember.update({ where: { id: memberId }, data: { failedPins: 0, lockedUntil: null } });
    return "ok";
  }
  await prisma.weekendMember.updateMany({
    where: { id: memberId, failedPins: { gte: MAX_TRIES } },
    data: { lockedUntil: new Date(now.getTime() + LOCK_MS) },
  });
  return "wrong";
}
