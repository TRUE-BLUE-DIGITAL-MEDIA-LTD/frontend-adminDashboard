function generateSiteMap() {
  return `<?xml version="1.0" encoding="UTF-8"?>
  <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
    <!--We manually set the two URLs we know already-->
    <url>
    <loc>https://oxyclick.com</loc>
      <lastmod>2024-05-26</lastmod>
    </url>
    <url>
     <loc>https://home.oxyclick.com</loc>
      <lastmod>2024-05-26</lastmod>
    </url>
    <url>
    <loc>https://www.oxyclick.com</loc>
    <lastmod>2024-05-26</lastmod>
    </url>
    <url>
    <loc>https://oxyclick.com/auth/sign-in</loc>
    <lastmod>2024-05-26</lastmod>
    </url>
    <url>
    <loc>https://oxyclick.com/auth/sign-up</loc>
    <lastmod>2024-05-26</lastmod>
    </url>
  </urlset>
 `;
}

export function GET() {
  return new Response(generateSiteMap(), {
    headers: { "Content-Type": "text/xml" },
  });
}
