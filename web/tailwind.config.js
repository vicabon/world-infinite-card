/** @type {import('tailwindcss').Config} */
export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: [
          "Inter",
          "Noto Sans TC",
          "PingFang TC",
          "Microsoft JhengHei",
          "system-ui",
          "sans-serif",
        ],
      },
      colors: {
        obsidian: {
          950: "#090b10",
          900: "#0f131b",
          850: "#151a24",
          800: "#1c2331",
        },
        gold: {
          300: "#f3d796",
          400: "#e3bc63",
          500: "#c99a3b",
          600: "#a67924",
        },
      },
    },
  },
  plugins: [],
};
