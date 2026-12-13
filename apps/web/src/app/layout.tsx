import type { Metadata } from 'next';
import { Schibsted_Grotesk } from 'next/font/google';
import './globals.css';

const sans = Schibsted_Grotesk({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Threadsight — Customer pain research from real conversations',
  description:
    'Threadsight reads Reddit, Hacker News, X, Stack Overflow, GitHub and review sites to find the problems users complain about most, ranked by severity, with a link to every post.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={sans.variable}>
      <body className="min-h-screen font-sans antialiased selection:bg-accent-soft">
        {children}
      </body>
    </html>
  );
}
