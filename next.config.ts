import type { NextConfig } from "next";
const nextConfig: NextConfig = { 
  poweredByHeader: false,
  webpack: (config, { isServer }) => {
    // Ensure proper build output
    return config;
  },
};
export default nextConfig;
