import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // 대화 상태(Session)는 엔진이 직접 고치는 객체라, 고친 뒤 bump() 로 다시 그린다. React Compiler 는 켜지 않았다.
    // 대화 엔진을 서버로 옮기면 이 화면은 받은 메시지만 그리게 되므로 이 줄을 지운다.
    rules: { "react-hooks/immutability": "off" },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;
