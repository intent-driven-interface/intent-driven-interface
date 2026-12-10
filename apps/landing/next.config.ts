import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  async rewrites() {
    const demoPort = process.env.DEMO_PORT;
    if (process.env.NODE_ENV !== 'development' || !demoPort) return [];

    const demoRoute = '/demo/:path*';
    return [
      {
        source: demoRoute,
        destination: `http://127.0.0.1:${demoPort}${demoRoute}`,
      },
    ];
  },
};

export default nextConfig;
