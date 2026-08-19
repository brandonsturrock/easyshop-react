/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // One accent colour for the whole storefront (BUILD-PLAN §6 design bar).
        accent: {
          50: "#eef4ff",
          100: "#d9e6ff",
          200: "#bcd3ff",
          300: "#8eb5ff",
          400: "#598cff",
          500: "#3465f5",
          600: "#2148d9",
          700: "#1c39ae",
          800: "#1c3389",
          900: "#1c2f6c",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "sans-serif"],
      },
      maxWidth: {
        page: "1280px",
      },
      boxShadow: {
        card: "0 1px 2px rgba(16,24,40,0.06), 0 1px 3px rgba(16,24,40,0.10)",
        pop: "0 12px 32px rgba(16,24,40,0.14)",
      },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-800px 0" }, "100%": { backgroundPosition: "800px 0" } },
      },
      animation: {
        shimmer: "shimmer 1.4s linear infinite",
      },
    },
  },
  plugins: [],
};
