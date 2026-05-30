import { NextResponse } from "next/server";

export async function GET() {
  const baseUrl = "https://tanpacoding.com";
  const pages = [
    { url: "/", priority: "1.0", changefreq: "weekly" },
    { url: "/login", priority: "0.8", changefreq: "monthly" },
    { url: "/pricing", priority: "0.9", changefreq: "weekly" },
  ];

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages.map(p => `  <url>
    <loc>${baseUrl}${p.url}</loc>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`).join("\n")}
</urlset>`;

  return new NextResponse(sitemap, {
    headers: { "Content-Type": "application/xml" },
  });
}
