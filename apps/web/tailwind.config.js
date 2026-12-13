/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eefdf3",
          100: "#d6f9e2",
          200: "#b0f1c9",
          300: "#7be4a8",
          400: "#3fce80",
          500: "#1cb45f",
          600: "#10924d",
          700: "#117440",
          800: "#125c36",
          900: "#104b2e",
        },
      },
    },
  },
  plugins: [],
};
