import type { Config } from "tailwindcss";

// Colours are CSS variables (app/globals.css), so the classes read as roles
const v = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;
// Panels let the page's backdrop through (--glass, set in app/globals.css when there is one)
const glass = (name: string) => `rgb(var(--${name}) / calc(<alpha-value> * var(--glass, 1)))`;

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        page: v("page"), panel: glass("panel"), panel2: glass("panel2"), line: v("line"), line2: v("line2"),
        ink: v("ink"), muted: v("muted"), dim: v("dim"), accent: v("accent"), "accent-ink": v("accent-ink"), live: v("live"), win: v("win"),
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
      },
      // Headings that grow smoothly with the screen instead of jumping at a breakpoint
      fontSize: {
        title: ["clamp(2.25rem, 1.65rem + 2.4vw, 3.5rem)", { lineHeight: "1.05" }], // page titles: 36px on phones, 56px on desktops
        section: ["clamp(1.375rem, 1.2rem + 0.6vw, 1.75rem)", { lineHeight: "1.2" }], // 22px to 28px
      },
      borderRadius: { card: "12px" },
      keyframes: { "fade-up": { from: { opacity: "0", transform: "translateY(10px)" }, to: { opacity: "1", transform: "none" } } },
      animation: { "fade-up": "fade-up .5s cubic-bezier(.22,.61,.36,1) both" },
    },
  },
  plugins: [],
};

export default config;
