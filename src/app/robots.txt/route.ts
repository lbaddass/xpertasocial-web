const PREVIEW_HOST = "xpertasocial-web-preview.xpertasocial.workers.dev";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  const isPreview = new URL(request.url).hostname === PREVIEW_HOST;
  const body = isPreview ? "User-agent: *\nDisallow: /\n" : "User-agent: *\nAllow: /\n";

  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "no-store",
      ...(isPreview ? { "X-Robots-Tag": "noindex, nofollow, noarchive" } : {}),
    },
  });
}
