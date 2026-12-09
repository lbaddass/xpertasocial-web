import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "class",
  content: ["./app/**/*.{js,ts,jsx,tsx,mdx}", "../../src/components/**/*.{js,ts,jsx,tsx,mdx}", "../../src/content/**/*.{js,ts,jsx,tsx,mdx}", "../../src/app/(marketing)/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: { extend: {
    colors: {
      void: "#050505", panel: "#0D0F12", panel2: "#13161B",
      neonBlue: "#00E5FF", neonPink: "#FF1CF7", neonLime: "#C8FF00", neonAmber: "#FFB547",
    },
    fontFamily: { heading: ["var(--font-grotesk)", "system-ui", "sans-serif"], sans: ["var(--font-grotesk)", "system-ui", "sans-serif"], mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"] },
    maxWidth: { content: "76rem", prose: "44rem" },
    backgroundImage: { "grid-pattern": "linear-gradient(to right, rgba(163,255,102,.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(163,255,102,.03) 1px, transparent 1px)" },
    backgroundSize: { grid: "40px 40px" },
  } },
};
export default config;
