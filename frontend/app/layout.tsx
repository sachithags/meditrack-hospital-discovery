import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'MediTrack | Find Hospitals, Costs, Facilities & Availability',
  description:
    'Compare nearby hospitals across India by medical services, maternity care, estimated INR costs, equipment, and verified bed availability.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
