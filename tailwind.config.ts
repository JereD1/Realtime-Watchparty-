import type { Config } from "tailwindcss";

// Colours are CSS variables (app/globals.css), so the classes read as roles
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: v("page"), panel: v("panel"), panel2: v("panel2"), line: v("line"), line2: v("line2"),
        ink: v("ink"), muted: v("muted"), dim: v("dim"), accent: v("accent"), live: v("live"), win: v("win"),
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      borderRadius: { card: "12px" },
      keyframes: { "fade-up": { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } } },
      animation: { "fade-up": "fade-up .5s cubic-bezier(.22,.61,.36,1) both" },
    },
  },
  plugins: [],
};

export default config;
