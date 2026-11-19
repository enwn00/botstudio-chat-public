import type { NextConfig } from "next";

// 챗봇 페이지는 대화 실행 서비스(botstudio-runtime)의 대화 API(/v1/*)만 부른다.
// 브라우저는 이 앱의 /runtime/v1/* 를 부르고, 여기서 실행 서비스로 넘긴다. 실행 서비스의 내부 API(/internal/*)는 넘기지 않는다.
const runtimeOrigin = process.env.RUNTIME_INTERNAL_URL ?? "http://localhost:8300";

const nextConfig: NextConfig = {
  async rewrites() {
    return [{ source: "/runtime/v1/:path*", destination: `${runtimeOrigin}/v1/:path*` }];
  },
};

export default nextConfig;
