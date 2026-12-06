import {
  createLocalFontProcessor,
} from '@unocss/preset-web-fonts/local'
import {
  defineConfig,
  presetAttributify,
  presetIcons,
  presetWebFonts,
  presetWind3,
  transformerDirectives,
} from 'unocss'

export default defineConfig({
  shortcuts: [
    {
      'bg-base': 'bg-[var(--color-surface)]',
      'color-base': 'text-[var(--color-text)]',
      'border-base': 'border-[var(--edge-lo)]',
    },
    [
      /^btn-(\w+)$/,
      ([_, color]) => `op50 px2.5 py1 transition-all duration-200 ease-out no-underline! hover:(op100 text-${color} bg-${color}/10) border border-base! rounded`,
    ],
  ],
  // the stand-ins sized to Plex (src/styles/machine.css) come right after it: the web-fonts preset puts Plex in front
  // of these, and the rest are the preset's own
  theme: {
    fontFamily: {
      sans: '"IBM Plex Sans Fallback",ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,"Helvetica Neue",Arial,"Noto Sans",sans-serif,"Apple Color Emoji","Segoe UI Emoji","Segoe UI Symbol","Noto Color Emoji"',
      mono: '"IBM Plex Mono Fallback",ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,"Liberation Mono","Courier New",monospace',
      condensed: '"Roboto Condensed Fallback"',
    },
  },
  rules: [
    [
      /^slide-enter-(\d+)$/,
      ([_, n]) => ({
        '--enter-stage': n,
      }),
    ],
  ],
  presets: [
    presetIcons({
      extraProperties: {
        'display': 'inline-block',
        'height': '1.2em',
        'width': '1.2em',
        'vertical-align': 'text-bottom',
      },
    }),
    presetAttributify(),
    presetWind3(),
    presetWebFonts({
      fonts: {
        sans: {
          name: 'IBM Plex Sans',
          weights: ['400', '500', '600'],
          provider: 'fontsource',
          preferStatic: true,
          subsets: ['latin', 'latin-ext'],
        },
        mono: {
          name: 'IBM Plex Mono',
          weights: ['400', '500', '600'],
        },
        condensed: 'Roboto Condensed',
        wisper: 'Bad Script',
      },
      processors: createLocalFontProcessor(),
    }),
  ],
  transformers: [
    transformerDirectives(),
  ],
  safelist: [
    'i-ri-menu-2-fill',
  ],
})
