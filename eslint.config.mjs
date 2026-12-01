import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

// Next 16 ships ESLint 9, which reads this flat config instead of .eslintrc.json.
// The package's own flat presets are used directly — the old FlatCompat shim trips over its own plugin graph.
export default [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // Both of these flag patterns this app needs rather than mistakes:
      //  - the basket, the age gate and the "closed now" notice read localStorage or the clock after mount,
      //    because the server cannot know them and rendering them earlier would break hydration;
      //  - SendOrder keeps the newest callback in a ref so its listeners never run a stale copy.
      // Kept as warnings so new occurrences stay visible without blocking on a deliberate pattern.
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
    },
  },
  { ignores: [".next/**", "node_modules/**", "public/**", "documents/**"] },
];
