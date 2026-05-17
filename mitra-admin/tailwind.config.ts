import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        mitra: {
          primary: "#F5A623",
          accent: "#E67E22",
          dark: "#1A1A1A",
          gray: "#6B6B6B",
          "gray-light": "#E5E5E5",
          success: "#27AE60",
          error: "#E74C3C",
          warning: "#F39C12",
          info: "#3498DB",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
