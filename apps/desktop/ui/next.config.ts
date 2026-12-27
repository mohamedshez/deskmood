import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'export',
  trailingSlash: true,
  transpilePackages: ['@deskmood/core'],
  devIndicators: false,
  // Without these two, "next dev" writes its own sections into AGENTS.md.
  agentRules: false,
  experimental: { agentUpgrade: false },
};

export default config;
