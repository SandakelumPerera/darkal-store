import type { Metadata } from 'next';
import { ThemeProvider } from 'next-themes';
import { TooltipProvider } from '@/components/ui/tooltip';
import { Toaster, cartToast } from '@/components/ui/toast';

import './globals.css';
import { fontGaramond, fontJost } from './fonts';

export const metadata: Metadata = {
  title: 'Darkal Store',
  description: 'Discover timeless products and elegant design.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      suppressHydrationWarning
      className={`${fontGaramond.variable} ${fontJost.variable}`}
    >
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Toaster timeout={5000}>
            <TooltipProvider>{children}</TooltipProvider>
          </Toaster>
          <Toaster
            toastManager={cartToast}
            position="top-center"
            timeout={5000}
          />
        </ThemeProvider>
      </body>
    </html>
  );
}
