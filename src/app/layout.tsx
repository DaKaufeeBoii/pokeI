import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PokéI — Pokédex + AI Team Builder',
  description:
    'An AI-powered Pokédex chatbot and team builder combining richi3f’s team planner, PokémonDB, Serebii, and Bulbapedia.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 font-sans text-zinc-100 antialiased">
        {children}
      </body>
    </html>
  );
}
