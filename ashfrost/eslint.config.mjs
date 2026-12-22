import next from "eslint-config-next/core-web-vitals";
import ts from "eslint-config-next/typescript";

const config = [
  { ignores: [".next/**", ".netlify/**", "node_modules/**", "next-env.d.ts", "test-results/**"] },
  ...next,
  ...ts,
  {
    // Three.js scenes mutate object3D/material state every frame by design.
    files: ["src/components/three/**"],
    rules: { "react-hooks/immutability": "off", "react-hooks/purity": "off", "react-hooks/refs": "off" },
  },
];

export default config;
