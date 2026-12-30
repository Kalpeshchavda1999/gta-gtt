import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = [
  {
    ignores: [
      "node_modules/**",
      ".next/**",
      "out/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "graphify-out/**",
      ".agents/**",
      "docs/**",
      "next-env.d.ts",
    ],
  },
  ...nextVitals,
  ...nextTs,
  // Allow intentionally unused parameters/variables prefixed with _
  {
    files: ["**/*.{ts,tsx}"],
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "warn",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
    },
  },
  // src/types/ and src/lib/ are leaf modules (docs/04_PROJECT_STRUCTURE.md)
  {
    files: ["src/types/**/*.{ts,tsx}", "src/lib/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/engine/*",
                "@/systems/*",
                "@/components/*",
                "@/stores/*",
                "@/storage/*",
                "@/network/*",
                "@/app/*",
                "**/engine/*",
                "**/systems/*",
                "**/components/*",
                "**/stores/*",
                "**/storage/*",
                "**/network/*",
                "**/app/*",
              ],
              message:
                "src/types and src/lib are leaf modules and must not import higher layers.",
            },
            {
              group: [
                "react",
                "react/*",
                "react-dom",
                "react-dom/*",
                "next",
                "next/*",
                "three",
                "three/*",
                "@react-three/*",
                "@dimforge/*",
              ],
              message:
                "src/types and src/lib must remain pure TypeScript with zero framework/engine runtime imports.",
            },
          ],
        },
      ],
    },
  },
  // src/storage/ may import only types/ and lib/
  {
    files: ["src/storage/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/engine/*",
                "@/systems/*",
                "@/components/*",
                "@/stores/*",
                "@/network/*",
                "@/app/*",
                "**/engine/*",
                "**/systems/*",
                "**/components/*",
                "**/stores/*",
                "**/network/*",
                "**/app/*",
              ],
              message:
                "src/storage may only import from src/types and src/lib.",
            },
            {
              group: ["react", "react/*", "react-dom", "react-dom/*", "next", "next/*"],
              message: "src/storage must not import React or Next.js.",
            },
          ],
        },
      ],
    },
  },
  // src/network/ may import only types/ and lib/ (no Colyseus/WebSockets in Phases 1-12)
  {
    files: ["src/network/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/engine/*",
                "@/systems/*",
                "@/components/*",
                "@/stores/*",
                "@/storage/*",
                "@/app/*",
                "**/engine/*",
                "**/systems/*",
                "**/components/*",
                "**/stores/*",
                "**/storage/*",
                "**/app/*",
              ],
              message:
                "src/network may only import from src/types and src/lib.",
            },
            {
              group: [
                "react",
                "react/*",
                "react-dom",
                "react-dom/*",
                "next",
                "next/*",
                "colyseus",
                "colyseus.js",
                "ws",
                "socket.io",
                "socket.io-client",
              ],
              message:
                "src/network must stay headless and free of live networking SDKs during Phases 1-12.",
            },
          ],
        },
      ],
    },
  },
  // src/engine/ and src/systems/ are headless (NO React, Next, R3F, components, app)
  {
    files: ["src/engine/**/*.{ts,tsx}", "src/systems/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "react",
                "react/*",
                "react-dom",
                "react-dom/*",
                "next",
                "next/*",
                "@react-three/*",
              ],
              message:
                "Headless engine/systems modules must not import React, Next.js, or React Three Fiber.",
            },
            {
              group: [
                "@/components/*",
                "@/app/*",
                "**/components/*",
                "**/app/*",
              ],
              message:
                "Headless engine/systems modules must not import from src/components or src/app.",
            },
          ],
        },
      ],
    },
  },
  // src/stores/ must not import components/ or app/
  {
    files: ["src/stores/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@/components/*",
                "@/app/*",
                "**/components/*",
                "**/app/*",
              ],
              message: "src/stores must not import from src/components or src/app.",
            },
          ],
        },
      ],
    },
  },
  // src/components/hud/ and src/components/screens/ must not import physics/scene internals
  {
    files: [
      "src/components/hud/**/*.{ts,tsx}",
      "src/components/screens/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: [
                "@dimforge/*",
                "@/engine/PhysicsEngine",
                "@/engine/SceneManager",
                "**/PhysicsEngine",
                "**/SceneManager",
              ],
              message:
                "HUD and screen components must not import Rapier, PhysicsEngine, or SceneManager directly.",
            },
          ],
        },
      ],
    },
  },
  // src/app/ must not import Rapier directly
  {
    files: ["src/app/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@dimforge/*"],
              message: "src/app must not import Rapier directly.",
            },
          ],
        },
      ],
    },
  },
];

export default eslintConfig;
