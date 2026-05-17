module.exports = {
  preset: "ts-jest",
  testEnvironment: "node",
  roots: ["<rootDir>/src"],
  testMatch: ["**/__tests__/**/*.test.ts", "**/__tests__/**/*.test.tsx"],
  moduleFileExtensions: ["ts", "tsx", "js", "jsx", "json"],
  moduleNameMapper: {
    "^react-native$": "<rootDir>/src/__mocks__/react-native.js",
    "^react-native-svg$": "<rootDir>/src/__mocks__/react-native-svg.js",
  },
  globals: {
    "ts-jest": {
      isolatedModules: true,
    },
  },
};
