import type { NextConfig } from "next";

// 챗봇 페이지는 서버의 챗봇 전용 API(/api/chat/v1)만 부른다. 도커 안에서는 nginx(api-web) → Laravel 로 넘긴다.
const apiOrigin = process.env.API_INTERNAL_URL ?? "http://localhost:8200";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/api/chat/:path*", destination: `${apiOrigin}/api/chat/:path*` }];
  },
};

export default nextConfig;
