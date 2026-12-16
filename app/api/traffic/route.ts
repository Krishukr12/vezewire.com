import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { readTraffic, recordTraffic } from "@/lib/traffic";

const sessionCookie = "vw_sid";

function isBot(request: Request) {
  const agent = request.headers.get("user-agent") ?? "";
  if (!agent) return true;
  return /bot|crawl|spider|preview|facebookexternalhit|slackbot|whatsapp/i.test(agent);
}

export async function GET() {
  const counts = await readTraffic();
  return NextResponse.json({ ...counts, source: "website" });
}

export async function POST(request: Request) {
  if (isBot(request) || request.headers.get("next-router-prefetch") || request.headers.get("purpose") === "prefetch") {
    const counts = await readTraffic();
    return NextResponse.json(counts);
  }
  const jar = await cookies();
  const existing = jar.get(sessionCookie)?.value;
  const counts = await recordTraffic(!existing);
  const response = NextResponse.json(counts);
  response.cookies.set(sessionCookie, existing || crypto.randomUUID(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 30,
    path: "/",
  });
  return response;
}
