import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'

// Reliquary's colors, in one place: a warm amber accent on zinc surfaces.
// Both themes come from these tokens; screens never hard-code colors.
// App-level CSS variables built on them live in src/theme/tokens.css.
export const ReliquaryPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '{amber.50}',
      100: '{amber.100}',
      200: '{amber.200}',
      300: '{amber.300}',
      400: '{amber.400}',
      500: '{amber.500}',
      600: '{amber.600}',
      700: '{amber.700}',
      800: '{amber.800}',
      900: '{amber.900}',
      950: '{amber.950}',
    },
    colorScheme: {
      light: {
        surface: {
          0: '#ffffff',
          50: '{stone.50}',
          100: '{stone.100}',
          200: '{stone.200}',
          300: '{stone.300}',
          400: '{stone.400}',
          500: '{stone.500}',
          600: '{stone.600}',
          700: '{stone.700}',
          800: '{stone.800}',
          900: '{stone.900}',
          950: '{stone.950}',
        },
      },
      dark: {
        surface: {
          0: '#ffffff',
          50: '{zinc.50}',
          100: '{zinc.100}',
          200: '{zinc.200}',
          300: '{zinc.300}',
          400: '{zinc.400}',
          500: '{zinc.500}',
          600: '{zinc.600}',
          700: '{zinc.700}',
          800: '{zinc.800}',
          900: '{zinc.900}',
          950: '{zinc.950}',
        },
      },
    },
  },
})

// PrimeVue switches to its dark tokens when <html> has this class.
export const DARK_MODE_CLASS = 'app-dark'

// Matches the dark surface used for the app background (manifest and <meta theme-color>).
export const THEME_COLOR = '#09090b'
