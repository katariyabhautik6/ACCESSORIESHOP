/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          DEFAULT: '#121314',
          deep: '#0C0D0E',
          surface: '#17191B',
          elevated: '#1D2024',
          hover: '#24282D',
          border: '#272C32',
          'border-strong': '#343A42',
        },
        signal: {
          green: '#2FB463',
          'green-bright': '#38C971',
          'green-dim': '#1E7B42',
          red: '#E0181B',
          'red-bright': '#F22C2F',
          'red-dim': '#8E1012',
          amber: '#E59D2C',
          steel: '#7B8794',
        },
        ink: {
          primary: '#F2F4F6',
          secondary: '#C0C7D0',
          muted: '#86909C',
          subtle: '#5B646F',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        brand: ['Jost', '"Space Grotesk"', 'Inter', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      boxShadow: {
        panel: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 8px 24px -12px rgba(0,0,0,0.65)',
        'glow-green': '0 0 0 1px rgba(47,180,99,0.35), 0 8px 24px -8px rgba(47,180,99,0.35)',
        'glow-red': '0 0 0 1px rgba(224,24,27,0.35), 0 8px 24px -8px rgba(224,24,27,0.35)',
      },
      keyframes: {
        'fade-up': {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        'slide-in-right': {
          '0%': { opacity: '0', transform: 'translateX(16px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
      },
      animation: {
        'fade-up': 'fade-up 0.28s ease-out',
        'slide-in-right': 'slide-in-right 0.25s ease-out',
      },
    },
  },
  plugins: [],
};
