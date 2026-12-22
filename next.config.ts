import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // These MSW dependencies are ESM-only; adding them here makes next/jest transform them in tests
  transpilePackages: ["rettime", "until-async", "@open-draft/deferred-promise"],
  reactCompiler: {
    environment: { enablePreserveExistingMemoizationGuarantees: true },
  },
  async headers() {
    const isDev = process.env.NODE_ENV !== "production";
    const reverbHost = process.env.NEXT_PUBLIC_REVERB_HOST ?? "";
    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "";
    const apiOrigin = apiUrl ? new URL(apiUrl).origin : "";

    const csp = [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
      "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
      "font-src 'self' https://fonts.gstatic.com",
      "img-src 'self' data: blob: https:",
      `connect-src 'self' ${apiOrigin} ws://${reverbHost} wss://${reverbHost}`,
      "frame-ancestors 'none'",
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=()",
          },
          { key: "Content-Security-Policy", value: csp },
        ],
      },
    ];
  },
};

export default nextConfig;
