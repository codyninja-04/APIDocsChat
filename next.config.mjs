/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  experimental: {
    // Chats change on the server while you are away from the page. Without this
    // the client router can show a copy that is missing the last few answers.
    staleTimes: { dynamic: 0 },
  },
  async redirects() {
    return [{ source: '/docs', destination: '/history', permanent: false }]
  },
}

export default nextConfig
