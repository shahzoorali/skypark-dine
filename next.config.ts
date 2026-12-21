import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Client cache: pages you've just seen (Back, the next tap on a section)
    // show instantly for 30 s instead of waiting on the server again. Stock
    // and orders refresh on their own polls, so this can't show stale stock
    // for long. Prefetched loading screens are kept for 5 min.
    staleTimes: { dynamic: 30, static: 300 },
  },
};

export default nextConfig;
