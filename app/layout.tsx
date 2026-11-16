import type { Metadata } from 'next';
import { ThemeProvider } from 'next-themes';
import { Toaster } from '@/components/ui/toast';

import './globals.css';

export const metadata: Metadata = {
  title: 'ATELIER | Timeless Design',
  description: 'Discover timeless products and elegant design.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html suppressHydrationWarning>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <ThemeProvider
          attribute="class"
          defaultTheme="system"
          enableSystem
          disableTransitionOnChange
        >
          <Toaster timeout={5000}>{children}</Toaster>
        </ThemeProvider>
      </body>
    </html>
  );
}
