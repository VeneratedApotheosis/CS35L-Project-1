import type { NextConfig } from "next"

// Local dev and `next start` serve the app from the root.
// For GitHub Pages, set NEXT_PUBLIC_BASE_PATH (for example "/CS35L-Project-1"),
// which turns on a static export under that path. See docs/dev/DEPLOY.md.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? ""

// Agent docs must never be in this repo, so stop `next dev` from generating AGENTS.md.
const baseConfig: NextConfig = { agentRules: false }

const nextConfig: NextConfig = basePath
  ? {
      ...baseConfig,
      output: "export",
      basePath,
      trailingSlash: true,
      images: { unoptimized: true },
    }
  : baseConfig

export default nextConfig
