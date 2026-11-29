import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './index.html',
    './src/**/*.{ts,tsx}',
    '../shared/src/**/*.{ts,tsx}'
  ],
  theme: {
    extend: {
      colors: {
        oxford: {
          50: '#e6edfc',
          100: '#cfdbf9',
          200: '#a3bcf3',
          300: '#7498ec',
          400: '#5278dc',
          500: '#3559b8',
          600: '#233876',
          700: '#1b2c60',
          800: '#172554',
          900: '#0f1838',
          DEFAULT: '#233876'
        },
        ice: {
          50: '#f8faff',
          100: '#f5f7fc',
          200: '#edf2ff',
          300: '#e6edfc',
          400: '#dfe5f0',
          500: '#cbd5e1',
          DEFAULT: '#f5f7fc'
        },
        primary: {
          DEFAULT: '#233876',
          hover: '#1b2c60',
          foreground: '#ffffff'
        },
        secondary: {
          DEFAULT: '#5278dc',
          hover: '#3559b8',
          foreground: '#ffffff'
        },
        accent: {
          DEFAULT: '#e6edfc',
          foreground: '#172554'
        },
        surface: {
          DEFAULT: '#ffffff',
          muted: '#f5f7fc',
          subtle: '#f8faff'
        },
        ink: {
          DEFAULT: '#172554',
          secondary: '#334155',
          muted: '#64748b',
          subtle: '#94a3b8'
        },
        border: {
          DEFAULT: '#dfe5f0',
          subtle: '#edf0f6'
        },
        muted: {
          DEFAULT: '#64748b',
          foreground: '#64748b'
        },
        success: {
          DEFAULT: '#15803d',
          soft: '#e6f5ec',
          border: '#bbf7d0'
        },
        warning: {
          DEFAULT: '#b45309',
          soft: '#fff4df',
          border: '#fde68a'
        },
        danger: {
          DEFAULT: '#dc2626',
          soft: '#fee2e2',
          border: '#fecaca'
        },
        info: {
          DEFAULT: '#2563eb',
          soft: '#e7efff',
          border: '#bfdbfe'
        }
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'sans-serif'],
        heading: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif']
      },
      borderRadius: {
        clinic: '12px',
        control: '10px'
      },
      boxShadow: {
        panel: '0 2px 8px rgba(23, 37, 84, 0.03)',
        card: '0 1px 3px rgba(23, 37, 84, 0.04), 0 4px 12px rgba(23, 37, 84, 0.03)',
        dropdown: '0 18px 40px rgba(23, 37, 84, 0.14)',
        focus: '0 0 0 3px rgba(82, 120, 220, 0.18)'
      },
      keyframes: {
        shimmer: {
          '0%': { backgroundPosition: '-400px 0' },
          '100%': { backgroundPosition: '400px 0' }
        }
      },
      animation: {
        shimmer: 'shimmer 1.6s ease-in-out infinite'
      }
    }
  },
  plugins: []
};

export default config;
