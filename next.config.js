/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['192.168.18.152', '192.168.18.152:3000', '146.56.48.126', '146.56.48.126:3000'],
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: 'http://127.0.0.1:8002/api/v1/:path*',
      },
    ];
  },
};

module.exports = nextConfig;
