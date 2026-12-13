import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PainRadar — Product Intelligence & Market Pain Discovery',
  description:
    'Discover real user complaints across Reddit, Hacker News, X, Stack Overflow, GitHub, and trusted forums—ranked into Problems Worth Solving.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-indigo-500/30">{children}</body>
    </html>
  );
}
