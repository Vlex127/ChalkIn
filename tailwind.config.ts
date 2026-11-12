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
        ink: "#25232B",
        coral: "#FF725E",
        lavender: "#A78BFA",
      },
      fontFamily: {
        display: [
          "Inter",
          "Arial Rounded MT Bold",
          "ui-rounded",
          "system-ui",
          "sans-serif",
        ],
      },
      boxShadow: {
        soft: "0 24px 60px -24px rgba(37, 35, 43, 0.28)",
      },
      keyframes: {
        letterEnter: {
          "0%": {
            opacity: "0",
            transform: "translateY(-65px) rotate(15deg) scale(.6)",
          },
          "65%": {
            opacity: "1",
            transform: "translateY(9px) rotate(-7deg) scale(1.12)",
          },
          "82%": { transform: "translateY(-4px) rotate(3deg) scale(.96)" },
          "100%": {
            opacity: "1",
            transform: "translateY(0) rotate(0) scale(1)",
          },
        },
        underlineEnter: {
          "0%": { transform: "scaleX(0) rotate(-2deg)" },
          "100%": { transform: "scaleX(1) rotate(-2deg)" },
        },
        wordmarkBounce: {
          "0%, 100%": { transform: "translateY(0) rotate(0)" },
          "30%": { transform: "translateY(-12px) rotate(-8deg)" },
          "60%": { transform: "translateY(4px) rotate(7deg)" },
        },
        loadingBar: {
          "0%": { transform: "translateX(-120%)" },
          "100%": { transform: "translateX(420%)" },
        },
      },
      animation: {
        "letter-enter":
          "letterEnter .85s cubic-bezier(.16, 1.3, .3, 1) forwards",
        "underline-enter": "underlineEnter .7s ease .95s forwards",
        "wordmark-bounce": "wordmarkBounce .5s ease",
        "loading-bar": "loadingBar 1.4s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
