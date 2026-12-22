import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import jsxA11y from "eslint-plugin-jsx-a11y";
import reactHooks from "eslint-plugin-react-hooks";
import globals from "globals";
import tseslint from "typescript-eslint";

// A hex code, a color function, white or black, or a class for one mode only. White text is allowed,
// because the few colors that need it are the same in both modes.
const A_COLOR =
  /#[0-9a-f]{3,8}\b|\b(rgba?|hsla?|hwb|(ok)?(lab|lch)|color(-mix)?|light-dark)\(|(?<!text-)\bwhite\b|\bblack\b|\bdark:/i;

const OTHER_COLORS = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque blanchedalmond blue blueviolet brown
  burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue
  darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange
  darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise
  darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen
  fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred
  indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
  lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta
  maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
  navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
  paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple
  red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
  slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet
  wheat whitesmoke yellow yellowgreen
`;
// Only as a word of its own, because a class such as bg-green is one of ours.
const A_COLOR_NAME = new RegExp(
  `(?<![a-z-])(${OTHER_COLORS.trim().replace(/\s+/g, "|")})(?![a-z-])`,
  "i",
);

export default defineConfig(
  // What `npm run build` makes
  globalIgnores(["frontend/dist"]),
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
        ...[A_COLOR, A_COLOR_NAME].map((color) => ({
          selector: `:matches(Literal[value=${color}], TemplateElement[value.raw=${color}])`,
          message:
            "Colors belong in frontend/src/index.css, so both modes have one. Use its names.",
        })),
      ],
    },
  },
  {
    // Every date goes through the team's time zone, which only lib/dates.ts knows.
    files: ["frontend/src/**/*.{ts,tsx}"],
    ignores: ["frontend/src/lib/dates.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["date-fns", "date-fns/*", "@date-fns/*"],
              message:
                "Dates belong in frontend/src/lib/dates.ts, which works them out in the team's time zone.",
            },
          ],
        },
      ],
    },
  },
);
