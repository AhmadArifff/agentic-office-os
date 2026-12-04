import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Agentic Office OS | 3D Virtual AI Studio & Mission Control',
  description:
    'Interactive 3D Virtual Office powered by smooth VRM humanoid agents, OODA orchestration, and Supabase.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="bg-[#0B0F14] font-sans text-[#ECF1F7] antialiased selection:bg-[#38BDF8]/30 selection:text-[#ECF1F7]">
        {children}
      </body>
    </html>
  );
}
