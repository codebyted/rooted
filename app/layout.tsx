import type { Metadata, Viewport } from "next";
import { Inter, Lora } from "next/font/google";
import { ServiceWorkerRegistrar } from "@/components/pwa/service-worker-registrar";
import { Toaster } from "@/components/ui/sonner";
import { APP_NAME, APP_TAGLINE } from "@/lib/env";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const lora = Lora({ subsets: ["latin"], variable: "--font-lora", display: "swap", style: ["normal", "italic"] });

export const metadata: Metadata = {
  title: { default: `${APP_NAME} · Bible study & spiritual growth`, template: `%s · ${APP_NAME}` },
  description: `${APP_NAME} helps you study Scripture, build spiritual habits, pray and grow with a small group. ${APP_TAGLINE}`,
  applicationName: APP_NAME,
  robots: { index: false, follow: false },
  // Installed on an iPhone or iPad home screen, the app opens full screen.
  appleWebApp: { capable: true, title: APP_NAME, statusBarStyle: "default" },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: "#f8f6f0",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${lora.variable} h-full`}>
      <body className="min-h-full">
        {children}
        <Toaster />
        <ServiceWorkerRegistrar />
      </body>
    </html>
  );
}
