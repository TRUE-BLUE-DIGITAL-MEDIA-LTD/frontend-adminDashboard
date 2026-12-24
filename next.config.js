/** @type {import('next').NextConfig} */
const nextConfig = {
  // Stops `next dev` from writing AGENTS.md into the repo.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // A lockfile in a parent folder must not change what Turbopack takes as the root.
  turbopack: { root: __dirname },
  reactStrictMode: true,
  // Hostname of a tunnel to the dev server, e.g. abc.trycloudflare.com. Dev only.
  allowedDevOrigins: process.env.DEV_TUNNEL_HOST
    ? [process.env.DEV_TUNNEL_HOST]
    : [],
  images: {
    // Every quality used in the app; Next 16 allows only 75 by default.
    qualities: [10, 50, 65, 75],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "clicklovegrow.com",
      },
      {
        protocol: "https",
        hostname: "oxyclick.com",
      },
      {
        protocol: "https",
        hostname: "smspva.com",
      },
      {
        protocol: "https",
        hostname: "storage.googleapis.com",
      },
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "lirp.cdn-website.com",
      },
      {
        protocol: "https",
        hostname: "upload.wikimedia.org",
      },
      {
        protocol: "https",
        hostname: "img.icons8.com",
      },
      {
        protocol: "https",
        hostname: "randomwordgenerator.com",
      },
      {
        protocol: "https",
        hostname: "tinder.com",
      },
      {
        protocol: "https",
        hostname: "flagicons.lipis.dev",
      },
    ],
  },
};

module.exports = nextConfig;
