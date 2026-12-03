import type { NextConfig } from "next";

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://example.supabase.co";

const nextConfig: NextConfig = {
  async rewrites() {
    // Proxy ke Supabase: domain supabase.co diblokir sebagian provider di Indonesia
    return [{ source: "/sb/:path*", destination: `${SB.replace(/\/+$/, "")}/:path*` }];
  },
};

export default nextConfig;
