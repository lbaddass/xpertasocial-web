import leadsApi from "../../leads-api/src/index";

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> };
  CORS_ORIGINS?: string;
  TURNSTILE_MODE?: string;
  TURNSTILE_SECRET_KEY?: string;
  RESEND_MODE?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM?: string;
};

const worker = {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/api/")) return leadsApi.fetch(request, env);
    return env.ASSETS.fetch(request);
  },
};

export default worker;
