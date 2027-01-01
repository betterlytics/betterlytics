import { AppDocument } from '@/app/AppDocument';
import { appFontClassName } from '@/app/appFonts';

/** No app Providers: status pages bring their own theming. English only, like their copy. */
export default function StatusLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppDocument fontClassName={appFontClassName} lang='en'>
      {children}
    </AppDocument>
  );
}
