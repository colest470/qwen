/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['Bebas Neue', 'sans-serif'],
        body: ['Inter', 'sans-serif'],
        mono: ['Space Mono', 'monospace'],
      },
      colors: {
        // Cyberpunk cinematic dark mode
        ink: '#0a0a0c',
        panel: '#121216',
        panel2: '#171724',
        line: 'rgba(255,255,255,0.08)',
        neon: {
          purple: '#9d4edd',
          blue: '#00b4d8',
          pink: '#ff2ea6',
          green: '#00f5d4',
        },
        text: {
          primary: 'rgba(255,255,255,0.92)',
          secondary: 'rgba(255,255,255,0.68)',
          muted: 'rgba(255,255,255,0.46)',
        },
      },
      letterSpacing: {
        widest2: '0.3em',
        widest3: '0.5em',
      },
      boxShadow: {
        glowPurple: '0 0 0 1px rgba(157,78,221,0.35), 0 0 30px rgba(157,78,221,0.18)',
        glowBlue: '0 0 0 1px rgba(0,180,216,0.35), 0 0 30px rgba(0,180,216,0.18)',
        glass: '0 0 0 1px rgba(255,255,255,0.08), 0 20px 80px rgba(0,0,0,0.55)',
      },
      backdropBlur: {
        xs: '2px',
      },
    },
  },
  plugins: [],
};
