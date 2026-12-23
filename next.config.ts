import type { NextConfig } from "next";

const SB = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://example.supabase.co";
const SB_ASAL = (() => { try { return new URL(SB).origin; } catch { return ""; } })();

// Kebijakan keamanan konten: hanya memuat skrip/gaya/koneksi dari situs sendiri (+ Supabase).
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' https://cdn.jsdelivr.net",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' data: blob: https://cdn.jsdelivr.net https://storage.googleapis.com https://huggingface.co https://us.aws.cdn.hf.co ${SB_ASAL}`.trim(),
  "media-src 'self' blob:",
  "worker-src 'self' blob:",
  "frame-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "manifest-src 'self'",
  process.env.VERCEL ? "upgrade-insecure-requests" : "",
].filter(Boolean).join("; ");

// Only the public Drive importer needs GIS, and only after OAuth is configured.
const DRIVE_CSP = CSP.split("; ").map(rule => {
  if (rule.startsWith("script-src ")) return rule + " https://accounts.google.com/gsi/client";
  if (rule.startsWith("frame-src ")) return rule + " https://accounts.google.com/gsi/";
  if (rule.startsWith("connect-src ")) return rule + " https://accounts.google.com/gsi/ https://www.googleapis.com/drive/v3/";
  if (rule.startsWith("style-src ")) return rule + " https://accounts.google.com/gsi/style";
  return rule;
}).join("; ");

const HEADER_AMAN = [
  { key: "Content-Security-Policy", value: CSP },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=(self), payment=(), usb=(), browsing-topics=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
];

// Public browser identifier only. Configure other origins explicitly, or set an empty value to disable.
const driveClientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ??
  (process.env.VERCEL_ENV === "production" ? "291564827196-q5453fm53nvadh02ee9udq9jvohnmilu.apps.googleusercontent.com" : "")).trim();

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_GOOGLE_CLIENT_ID: driveClientId },
  poweredByHeader: false,
  async redirects() {
    // Alihkan alamat lama sbtp.vercel.app ke domain resmi, agar alamat & link berbagi selalu fsbimadiun.or.id
    return [{
      source: "/:path*",
      has: [{ type: "host", value: "sbtp.vercel.app" }],
      destination: "https://fsbimadiun.or.id/:path*",
      permanent: true,
    }];
  },
  async rewrites() {
    // Proxy ke Supabase: domain supabase.co diblokir sebagian provider di Indonesia
    return [{ source: "/sb/:path*", destination: `${SB.replace(/\/+$/, "")}/:path*` }];
  },
  async headers() {
    // Semua halaman kecuali /sb/* (file PDF dari penyimpanan harus tetap bisa dibuka penampil PDF browser)
    const rules = [{ source: "/:path((?!sb/).*)", headers: HEADER_AMAN }];
    if (driveClientId) {
      rules.push({ source: "/tools/link-pdf", headers: [{ key: "Content-Security-Policy", value: DRIVE_CSP }] });
    }
    return rules;
  },
};

export default nextConfig;
