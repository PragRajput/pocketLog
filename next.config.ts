import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Self-contained server bundle, packaged for AWS Lambda by scripts/deploy.sh.
  output: "standalone",
  // next/image isn't used; this turns off the public image-optimizer endpoint.
  images: { unoptimized: true },
};

export default nextConfig;
