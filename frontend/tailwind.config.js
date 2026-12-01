/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#F3F4F7",
        cardDark: "#18181B",
      },
      borderRadius: {
        '2xl': '18px',
        '3xl': '26px',
        '4xl': '32px',
      }
    },
  },
  plugins: [],
};
