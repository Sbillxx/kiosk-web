/** @type {import('next').NextConfig} */
const PYTHON_API_BASE = process.env.PYTHON_API_BASE || "http://127.0.0.1:5000";

const nextConfig = {
  reactStrictMode: false,
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
  images: {
    unoptimized: true,
  },
  async rewrites() {
    return [
      // Proxy seluruh perintah hardware ke Python Flask (port 5000) tanpa masalah CORS
      {
        source: "/api/hardware/:path*",
        destination: `${PYTHON_API_BASE}/api/:path*`,
      },
      // Proxy gambar hasil capture, strip, dan QR langsung dari Python Flask
      {
        source: "/captures/:path*",
        destination: `${PYTHON_API_BASE}/captures/:path*`,
      },
    ];
  },
};

export default nextConfig;
