import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        chalk: "#F8F6F2",
        paper: "#FFFEFB",
        ink: "#25232B",
        coral: "#FF725E",
        coralDeep: "#A93B30",
        lavender: "#A78BFA",
      },
      fontFamily: {
        display: [
          "ui-rounded",
          '"Arial Rounded MT Bold"',
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        soft: "0 20px 50px -28px rgba(37, 35, 43, 0.35)",
      },
      keyframes: {
        letterEnter: {
          "0%": {
            opacity: "0",
            transform: "translateY(-0.8em) rotate(12deg) scale(.72)",
          },
          "65%": {
            opacity: "1",
            transform: "translateY(0.1em) rotate(-5deg) scale(1.08)",
          },
          "82%": {
            transform: "translateY(-0.04em) rotate(2deg) scale(.98)",
          },
          "100%": {
            opacity: "1",
            transform: "translateY(0) rotate(0) scale(1)",
          },
        },
        underlineEnter: {
          "0%": { transform: "scaleX(0) rotate(-2deg)" },
          "100%": { transform: "scaleX(1) rotate(-2deg)" },
        },
        loadingBar: {
          "0%": { transform: "translateX(-120%)" },
          "100%": { transform: "translateX(420%)" },
        },
      },
      animation: {
        "letter-enter":
          "letterEnter .72s cubic-bezier(.16, 1.1, .3, 1) forwards",
        "underline-enter": "underlineEnter .55s ease .72s forwards",
        "loading-bar": "loadingBar 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
