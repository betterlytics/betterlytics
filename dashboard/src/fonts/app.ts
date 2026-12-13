import localFont from 'next/font/local';
import './inter/subsets.css';
import './inter-tight/subsets.css';

// next/font/local takes one unicode-range per font, so only the preloaded Latin subset is declared here; each
// subsets.css adds the other subsets, which load only for text in their range. They share the family next/font
// names after the export, since `next dev` (Turbopack) ignores a font-family declaration.
export const inter = localFont({
  src: './inter/inter-400-latin.woff2',
  weight: '400',
  variable: '--font-roboto-sans',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
});

export const interTight = localFont({
  src: './inter-tight/inter-tight-latin.woff2',
  weight: '100 900',
  variable: '--font-roboto-mono',
  declarations: [
    {
      prop: 'unicode-range',
      value:
        'U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD',
    },
  ],
});
