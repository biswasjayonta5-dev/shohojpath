import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1rem", screens: { "2xl": "1200px" } },
    extend: {
      colors: {
        brand: {
          DEFAULT: "#176B45",
          dark: "#11553A",
          light: "#36A269",
          soft: "#F1F8F3",
          50: "#F1F8F3",
          100: "#DCEFE3",
          200: "#B8DFC7",
          500: "#36A269",
          600: "#22874F",
          700: "#176B45",
          800: "#11553A",
        },
        ink: { DEFAULT: "#26332C", muted: "#56645C", soft: "#7A867F" },
      },
      fontFamily: {
        sans: ['"Hind Siliguri"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(23,107,69,0.06), 0 4px 16px rgba(23,107,69,0.06)",
        lift: "0 2px 4px rgba(23,107,69,0.08), 0 10px 28px rgba(23,107,69,0.10)",
      },
      borderRadius: { xl: "0.875rem", "2xl": "1.125rem" },
    },
  },
  plugins: [],
} satisfies Config;
