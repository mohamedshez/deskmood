import path from 'node:path';
import type { NextConfig } from 'next';

const config: NextConfig = {
  agentRules: false,
  trailingSlash: true,
  transpilePackages: ['@deskmood/core'],
  turbopack: { root: path.join(import.meta.dirname, '../..') },
};

export default config;
