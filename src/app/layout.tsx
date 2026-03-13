import React from 'react';
import './globals.css';
import type { Metadata } from 'next';
import { ReduxProvider } from '@/lib/rematch/provider';
import { Providers } from '@/components/ui/ToastProvider';

export const metadata: Metadata = {
  title: 'PasAI 漫解说',
  description: 'AI-powered manga video generation',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <head>
        <link 
          rel="preconnect" 
          href="https://fonts.googleapis.com" 
        />
        <link 
          rel="preconnect" 
          href="https://fonts.gstatic.com" 
          crossOrigin="anonymous" 
        />
        <link 
          href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Noto+Serif+SC:wght@400;600;700&display=swap" 
          rel="stylesheet" 
        />
      </head>
      <body style={{ background: 'var(--bg-primary)', minHeight: '100vh' }}>
        <ReduxProvider>
          <Providers>{children}</Providers>
        </ReduxProvider>
      </body>
    </html>
  );
}
