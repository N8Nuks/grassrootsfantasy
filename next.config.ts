import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* NFC pictures: kept on the phone for a day and refreshed in the background,
     instead of being checked again on every page. Give a changed picture a new name. */
  async headers() {
    return [{ source: '/nfc/:path*.webp', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] }]
  },
};

export default nextConfig;
