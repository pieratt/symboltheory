/** @type {import('next').NextConfig} */
const nextConfig = {
  // Kill Your Darlings is a page of its own, kept whole in public/ (see tools/sync-game.sh).
  async rewrites() {
    return [{ source: "/kill-your-darlings", destination: "/kill-your-darlings/index.html" }];
  },
};

export default nextConfig;
