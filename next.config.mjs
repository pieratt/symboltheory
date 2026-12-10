/** @type {import('next').NextConfig} */
const nextConfig = {
  // Scalewars is a page of its own, kept whole in public/ (see tools/sync-game.sh).
  async rewrites() {
    return [{ source: "/scalewars", destination: "/scalewars/index.html" }];
  },
  // The game's first name. Links that went out under it still arrive.
  async redirects() {
    return [
      { source: "/kill-your-darlings", destination: "/scalewars", permanent: true },
      { source: "/sketches/kill-your-darlings/:file", destination: "/sketches/scalewars/:file", permanent: true },
    ];
  },
};

export default nextConfig;
