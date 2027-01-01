import { Inter, Inter_Tight } from 'next/font/google';

const robotoSans = Inter({
  variable: '--font-roboto-sans',
  subsets: ['latin'],
  weight: '400',
});

const robotoMono = Inter_Tight({
  variable: '--font-roboto-mono',
  subsets: ['latin'],
});

export const appFontClassName = `${robotoSans.variable} ${robotoMono.variable}`;
