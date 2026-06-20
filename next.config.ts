import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  outputFileTracingRoot: path.join(__dirname),
  serverExternalPackages: ["ffmpeg-static"],
  experimental: {
    devtoolSegmentExplorer: false,
    serverActions: {
      bodySizeLimit: "200mb"
    }
  }
};

export default nextConfig;
