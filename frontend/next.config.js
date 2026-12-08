/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  /**
   * /app/results — canonical sub-route for the results detail panel.
   *
   * The workspace keeps the analysis in memory, so a hard navigation cannot
   * carry a finished analysis with it: the panel would come back empty and the
   * judge would have to analyse twice. The sub-route therefore redirects to the
   * URL-driven panel (`/app?view=review`), which is what the sidebar's Results
   * item switches to in place.
   */
  async redirects() {
    return [
      {
        source: "/app/results",
        destination: "/app?view=review",
        permanent: false,
      },
    ];
  },
  async rewrites() {
    const apiOrigin = (process.env.API_ORIGIN || "").replace(/\/$/, "");
    if (!apiOrigin) return [];
    return [
      { source: "/analyse", destination: `${apiOrigin}/analyse` },
      { source: "/health", destination: `${apiOrigin}/health` },
      { source: "/auth/:path*", destination: `${apiOrigin}/auth/:path*` },
      { source: "/projects/:path*", destination: `${apiOrigin}/projects/:path*` },
    ];
  },
}

module.exports = nextConfig
