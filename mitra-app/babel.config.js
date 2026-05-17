module.exports = function (api) {
  api.cache(true);
  return {
    presets: ["babel-preset-expo"],
    plugins: [
      [
        "module-resolver",
        {
          alias: {
            "@": "./src",
            "@mitra/ui": "../mitra-ui/src",
            "@mitra/types": "../mitra-types/src",
          },
        },
      ],
    ],
  };
};
