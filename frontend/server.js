/**
 * Next.js server with a runtime API proxy.
 *
 * The browser calls the API on its own origin (`/analyse`, `/health`,
 * `/auth/...`, `/projects/...`). This server forwards those paths to
 * `API_ORIGIN`, which is a *runtime* variable: the API's address is never
 * baked into the client bundle at build time, one image can be pointed at
 * another API, and the browser never needs a CORS preflight.
 *
 * Local development is unchanged: `npm run dev` starts `next dev` and
 * `.env.local` points `NEXT_PUBLIC_API_URL` straight at the API on port
 * 8000. `npm start` is what a deployed container runs.
 */

const http = require("node:http");
const https = require("node:https");
const { parse } = require("node:url");
const next = require("next");

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT || 3000);
const hostname = process.env.HOST || "0.0.0.0";
const API_ORIGIN = (process.env.API_ORIGIN || "").replace(/\/+$/, "");

/**
 * Paths the browser expects the API to answer. Everything else - including
 * Next's own `/api/export/pdf` route - is served by Next.
 */
const API_PATHS = ["/analyse", "/health", "/auth", "/projects"];

function isApiPath(pathname) {
  if (pathname === "/auth/callback") {
    return false;
  }
  return API_PATHS.some((path) => pathname === path || pathname.startsWith(`${path}/`));
}

function proxyToApi(req, res) {
  const target = new URL(req.url, API_ORIGIN);
  const client = target.protocol === "https:" ? https : http;
  const headers = { ...req.headers };
  delete headers.host;
  delete headers.connection;
  headers["x-forwarded-host"] = req.headers.host || "";
  headers["x-forwarded-proto"] = target.protocol.replace(":", "");

  const upstream = client.request(
    target,
    { method: req.method, headers },
    (upstreamRes) => {
      res.writeHead(upstreamRes.statusCode || 502, upstreamRes.headers);
      upstreamRes.pipe(res);
    },
  );

  upstream.on("error", (error) => {
    console.error("API proxy error:", error.message);
    if (!res.headersSent) {
      res.writeHead(502, { "Content-Type": "application/json" });
    }
    res.end(JSON.stringify({ detail: "The API is unreachable right now." }));
  });

  req.pipe(upstream);
}

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    http
      .createServer((req, res) => {
        const parsed = parse(req.url, true);
        if (API_ORIGIN && isApiPath(parsed.pathname || "/")) {
          proxyToApi(req, res);
          return;
        }
        handle(req, res, parsed);
      })
      .listen(port, hostname, () => {
        console.log(`> ScopeLens ready on http://${hostname}:${port}`);
        console.log(`> API origin: ${API_ORIGIN || "(unset - API calls are not proxied)"}`);
      });
  })
  .catch((error) => {
    console.error("Could not start ScopeLens:", error);
    process.exit(1);
  });
