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
}

module.exports = nextConfig
