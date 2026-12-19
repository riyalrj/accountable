import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// A hex code, a color function, white or black, or a class for one mode only. White text is allowed,
// because the few colors that need it are the same in both modes.
const A_COLOR =
  /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|(ok)?(lab|lch)|color(-mix)?|light-dark)\(|(?<!text-)\b(white|black)\b|\bdark:/i;

export default defineConfig(
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: { complexity: ["error", 15] },
  },
  {
    files: ["frontend/**/*.{ts,tsx}"],
    extends: [reactHooks.configs.flat.recommended, jsxA11y.flatConfigs.recommended],
    // Our own controls, so that the accessibility rules check them like the elements they wrap.
    settings: {
      "jsx-a11y": { components: { Button: "button", Input: "input", Textarea: "textarea" } },
    },
  },
  {
    files: ["frontend/src/**/*.{ts,tsx}"],
    ignores: ["**/*.test.*"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...["Literal[value=", "TemplateElement[value.raw="].map((text) => ({
          selector: `${text}${A_COLOR}]`,
          message:
            "Colors belong in frontend/src/index.css, so both modes have one. Use its names.",
        })),
      ],
    },
  },
);
