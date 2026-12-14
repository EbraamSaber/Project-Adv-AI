import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import '@fontsource-variable/inter';
import '@fontsource-variable/manrope';
import './globals.css';

const title = 'xBD Disaster Damage Assessment | Building segmentation from satellite imagery';
const description =
  'Building segmentation and damage classification on post-disaster satellite imagery: U-Net, DeepLabV3+, SegFormer and Mask R-CNN compared on the xBD dataset.';

export const metadata: Metadata = {
  title,
  description,
  authors: [{ name: 'Ebraam Saber' }],
  keywords: ['xBD', 'xView2', 'damage assessment', 'semantic segmentation', 'satellite imagery', 'computer vision'],
  icons: { icon: '/icon.svg' },
  openGraph: { title, description, type: 'website' },
};

export const viewport: Viewport = { themeColor: '#101B2B' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
