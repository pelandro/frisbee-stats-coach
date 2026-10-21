import globals from "globals";
export default [{
  files: ["**/*.js"],
  languageOptions: { ecmaVersion: 2023, sourceType: "script", globals: { ...globals.browser } },
  rules: {
    "no-undef": "error",
    "no-use-before-define": ["warn", { functions: false, classes: true, variables: true }],
    "no-unused-vars": ["warn", { vars: "all", args: "none", caughtErrors: "none" }],
    "no-redeclare": "error",
    "no-dupe-keys": "error",
    "no-dupe-else-if": "error",
    "no-unreachable": "warn",
    "no-self-assign": "warn",
    "no-cond-assign": "warn",
    "no-fallthrough": "warn",
    "no-constant-condition": "warn",
    "no-prototype-builtins": "off",
    "no-useless-escape": "off",
    "no-empty": "off",
    "no-sparse-arrays": "warn",
    "no-extra-boolean-cast": "off",
    "no-unsafe-optional-chaining": "warn",
    "no-shadow-restricted-names": "error",
    "no-global-assign": "error",
    "eqeqeq": "off"
  }
}];
