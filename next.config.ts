import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "frame-ancestors 'none'",
  "object-src 'none'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https:",
  "style-src 'self' 'unsafe-inline' https:",
  // challenges.cloudflare.com serves the Turnstile spam check on submissions.
  isProduction
    ? "script-src 'self' 'unsafe-inline' https://challenges.cloudflare.com"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://challenges.cloudflare.com",
  "frame-src 'self' https://challenges.cloudflare.com",
  "connect-src 'self' https:",
  // Checkout forms post here and are then redirected to Paystack; browsers
  // apply form-action to that redirect too, so Paystack must be listed.
  "form-action 'self' https://checkout.paystack.com",
  "media-src 'self' blob: https:",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  "upgrade-insecure-requests",
].join("; ");

const securityHeaders = [
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), browsing-topics=(), payment=(), usb=()",
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=31536000; includeSubDomains; preload",
  },
  {
    key: "Content-Security-Policy",
    value: contentSecurityPolicy,
  },
];

const nextConfig: NextConfig = {
  reactCompiler: true,

  /*
   * Search engines, Google Scholar, academic indexers and link previewers
   * get the page title and citation_* tags in <head> on the first byte.
   * Google Scholar only reads citation tags from <head>, and by default
   * Next.js streams metadata later for crawlers that run JavaScript
   * (including Googlebot). Ordinary visitors keep streaming metadata.
   */
  htmlLimitedBots:
    /Googlebot|Google-InspectionTool|Storebot-Google|AdsBot-Google|Mediapartners-Google|bingbot|BingPreview|Slurp|DuckDuckBot|Baiduspider|YandexBot|Applebot|Yeti|Sogou|Exabot|scholar|CiteSeerX|SemanticScholar|Zotero|Mendeley|crossref|ia_archiver|facebookexternalhit|Facebot|Twitterbot|LinkedInBot|Slackbot|Discordbot|TelegramBot|WhatsApp|Pinterest|redditbot|Embedly|Bytespider|GPTBot|ClaudeBot|PerplexityBot/i,

  poweredByHeader: false,

  /*
   * @sparticuz/chromium ships its Chromium binary as brotli-compressed
   * binary assets, not plain JS. Letting webpack/Turbopack bundle it
   * can silently drop those asset files from the deployed serverless
   * function, which then fails at runtime trying to launch a
   * Chromium executable that was never included. Marking it (and
   * puppeteer-core, which resolves it) external makes Vercel's own
   * file tracing responsible for including every file instead.
   */
  serverExternalPackages: ["@sparticuz/chromium", "puppeteer-core"],

  /*
   * `serverExternalPackages` stops Turbopack from bundling/tree-shaking
   * @sparticuz/chromium, but Vercel's per-route output file tracing still
   * decides independently which files to actually copy into each deployed
   * function. It doesn't reliably discover the brotli-compressed Chromium
   * binary through the package's internal (non-import) file reads, so
   * routes that launch Chromium fail at runtime with "the input directory
   * .../chromium/bin does not exist" unless every such route is told
   * explicitly to include it.
   */
  outputFileTracingIncludes: {
    "/api/**/*": ["./node_modules/@sparticuz/chromium/bin/**"],
    // Server actions on these pages email the invoice PDF.
    "/admin/invoices": ["./node_modules/@sparticuz/chromium/bin/**"],
    "/editor/submissions/*/decisions": [
      "./node_modules/@sparticuz/chromium/bin/**",
    ],
  },

  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "*.public.blob.vercel-storage.com",
      },
    ],
  },

  async redirects() {
    return [
      /*
       * The 2026 issues were renumbered from Volume 10 to Volume 3 in
       * November 2026. Search engines still had the old addresses, which
       * returned 404s; send them, and any old links, to the new ones.
       */
      {
        source: "/issues/ijkri-volume-10-issue-:issue(\\d+)-2026",
        destination: "/issues/ijkri-volume-3-issue-:issue-2026",
        permanent: true,
      },
    ];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  // For all available options, see:
  // https://www.npmjs.com/package/@sentry/webpack-plugin#options

  org: "ijkriorg",

  project: "javascript-nextjs",

  // Only print logs for uploading source maps in CI
  silent: !process.env.CI,

  // For all available options, see:
  // https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/

  // Upload a larger set of source maps for prettier stack traces (increases build time)
  widenClientFileUpload: true,

  // Route browser requests to Sentry through a Next.js rewrite to circumvent ad-blockers.
  // This can increase your server load as well as your hosting bill.
  // Note: Check that the configured route will not match with your Next.js middleware, otherwise reporting of client-
  // side errors will fail.
  tunnelRoute: "/monitoring",

  webpack: {
    // Enables automatic instrumentation of Vercel Cron Monitors. (Does not yet work with App Router route handlers.)
    // See the following for more information:
    // https://docs.sentry.io/product/crons/
    // https://vercel.com/docs/cron-jobs
    automaticVercelMonitors: true,

    // Tree-shaking options for reducing bundle size
    treeshake: {
      // Automatically tree-shake Sentry logger statements to reduce bundle size
      removeDebugLogging: true,
    },
  },
});
