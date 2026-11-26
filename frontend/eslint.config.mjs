import path from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

/** ESLint 9 flat config — aligné sur `eslint-config-next` (core-web-vitals + TypeScript). */
const eslintConfig = [
  {
    ignores: [".next/**", "node_modules/**", "out/**", "dist/**", "build/**", "next-env.d.ts"],
  },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    rules: {
      // Texte FR : apostrophes dans le JSX sans échappement HTML
      "react/no-unescaped-entities": "off",
    },
  },
];

export default eslintConfig;
