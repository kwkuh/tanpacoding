import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const forwarded = req.headers.get("x-forwarded-for");
    const realIp = req.headers.get("x-real-ip");
    const ip = (forwarded || "").split(",")[0].trim() || realIp || "";

    if (!ip || ip === "::1" || ip.startsWith("127.") || ip.startsWith("192.168.")) {
      return NextResponse.json({ country: "US", countryCode: "US", isUSA: true, ip, dev: true });
    }

    const res = await fetch(`http://ip-api.com/json/${ip}?fields=status,country,countryCode`);
    const data = await res.json();
    const countryCode = data.countryCode || "US";
    return NextResponse.json({ country: data.country, countryCode, isUSA: countryCode === "US", ip });
  } catch {
    return NextResponse.json({ country: "US", countryCode: "US", isUSA: true });
  }
}
