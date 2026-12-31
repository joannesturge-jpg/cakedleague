import { prisma } from "@/lib/prisma";
import { getMember } from "@/lib/auth";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getMember())) return new Response(null, { status: 401 });
  const member = await prisma.weekendMember.findUnique({ where: { id: (await params).id }, select: { photo: true } });
  const match = member?.photo?.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
  if (!match) return new Response(null, { status: 404 });
  // The URL carries a version, so a phone can keep its copy until it changes.
  return new Response(new Uint8Array(Buffer.from(match[2], "base64")), {
    headers: { "Content-Type": match[1], "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
