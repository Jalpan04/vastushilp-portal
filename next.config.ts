import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["better-sqlite3"],
  images: {
    unoptimized: true,
  },
  experimental: {
    optimizePackageImports: ["lucide-react"],
  },
  async redirects() {
    return [
      // Legacy Work & Submissions routes
      { source: "/forms", destination: "/work", permanent: true },
      { source: "/forms/submissions", destination: "/submissions", permanent: true },
      { source: "/forms/travel", destination: "/work/reimbursement", permanent: true },
      { source: "/forms/travel/:type", destination: "/work/reimbursement/:type", permanent: true },
      { source: "/forms/:path*", destination: "/work/:path*", permanent: true },
      { source: "/rooms", destination: "/meetings", permanent: true },

      // Legacy Library routes
      { source: "/library", destination: "/library/architecture", permanent: false },
      { source: "/documents", destination: "/library/architecture", permanent: true },
      { source: "/documents/architecture/standards", destination: "/library/architecture/archicad-standards", permanent: true },
      { source: "/documents/architecture/standards/:path*", destination: "/library/architecture/archicad-standards/:path*", permanent: true },
      { source: "/documents/architecture/documentation", destination: "/library/architecture/documentation-standards", permanent: true },
      { source: "/documents/architecture/lineweights", destination: "/library/architecture/documentation-standards", permanent: true },
      { source: "/documents/architecture/references", destination: "/library/architecture/documentation-standards", permanent: true },
      { source: "/documents/engineering/quantity", destination: "/library/engineering/boq", permanent: true },
      { source: "/documents/engineering/compliance", destination: "/library/engineering/data-sheets", permanent: true },
      { source: "/documents/engineering/vendors", destination: "/library/engineering/vendor-list", permanent: true },
      { source: "/documents/engineering/terms", destination: "/library/engineering/terms-of-contract", permanent: true },
      { source: "/documents/engineering/graphic-standards", destination: "/library/graphics/standards", permanent: true },
      { source: "/documents/graphics/models-photographs", destination: "/library/graphics/standards", permanent: true },
      { source: "/documents/graphics/outreach", destination: "/library/graphics/standards", permanent: true },
      { source: "/documents/graphics/publications", destination: "/library/graphics/standards", permanent: true },
      { source: "/documents/software-ai/ai", destination: "/library/software-ai", permanent: true },
      { source: "/documents/software-ai/software", destination: "/library/software-ai", permanent: true },
      { source: "/documents/:path*", destination: "/library/:path*", permanent: true },

      // Legacy root shortcuts
      { source: "/standards", destination: "/library/architecture/archicad-standards", permanent: true },
      { source: "/references", destination: "/library/architecture/documentation-standards", permanent: true },
      { source: "/quantity", destination: "/library/engineering/boq", permanent: true },
      { source: "/compliance", destination: "/library/engineering/data-sheets", permanent: true },
      { source: "/software", destination: "/library/software-ai", permanent: true },
      { source: "/ai-resources", destination: "/library/software-ai", permanent: true },
      { source: "/visualization", destination: "/library/graphics", permanent: true },
    ];
  },
};

export default nextConfig;
