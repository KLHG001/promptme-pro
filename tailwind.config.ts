import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        cream: "#FDF4ED",
        paper: "#FFFDFB",
        "warm-mid": "#F5E1D0",
        cranberry: "#B23A5C",
        "cranberry-deep": "#8A2845",
        terracotta: "#C7745A",
        sage: "#6F8A5C",
        teal: "#0D9488",
        ink: "#2C1810",
        "ink-soft": "#5C3F30",
      },
      fontFamily: {
        serif: ["var(--font-fraunces)", "Georgia", "serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
