/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: '#F2F1FD',
          100: '#E4E2FB',
          500: '#5547E8',
          600: '#4638D4',
          700: '#382BB8',
        },
        surface: {
          background: '#F8F9FC',
          card: '#FFFFFF',
          border: '#E2E8F0',
        },
        typography: {
          dark: '#171923',
          muted: '#64748B',
        },
        accent: {
          success: '#16A34A',
          warning: '#F59E0B',
          danger: '#DC2626',
        },
      },
    },
  },
  plugins: [],
};
