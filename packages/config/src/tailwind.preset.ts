export const clinicOsTailwindTheme = {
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
        foreground: '#ffffff'
      },
      accent: {
        DEFAULT: '#e6edfc',
        foreground: '#172554'
      },
      surface: {
        DEFAULT: '#ffffff',
        muted: '#f5f7fc'
      },
      border: '#dfe5f0',
      muted: '#64748b',
      success: '#15803d',
      warning: '#b45309',
      danger: '#dc2626'
    },
    fontFamily: {
      sans: ['Inter', 'system-ui', 'sans-serif'],
      heading: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif']
    },
    borderRadius: {
      clinic: '12px'
    },
    boxShadow: {
      panel: '0 2px 8px rgba(23, 37, 84, 0.03)',
      dropdown: '0 18px 40px rgba(23, 37, 84, 0.15)'
    }
  }
} as const;
