import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  images: {
    // No server-side optimization: the Next image optimizer refuses upstream hosts
    // resolving to private/CGNAT IPs (e.g. i.ytimg.com -> 198.18.x.x on some ISPs).
    // Thumbnails are tiny; loading them directly in the browser is fine.
    unoptimized: true,
    remotePatterns: [{ protocol: "https", hostname: "i.ytimg.com" }],
  },
  // Pin the Turbopack root to THIS frontend/ dir. Without it, Next walks up and
  // treats stray package.json/lockfiles in parent folders (Documents/GitHub,
  // home dir) as the workspace root -> "Can't resolve 'tailwindcss'".
  turbopack: {
    root: path.join(__dirname),
  },
};

export default nextConfig;
