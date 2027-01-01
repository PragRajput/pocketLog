import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { auth } from "@/auth";
import { Sidebar } from "@/components/layout/sidebar";
import { Toaster } from "@/components/ui/toaster";
import { CommandPalette } from "@/components/command-palette";
import { AuthSessionProvider } from "@/components/layout/session-provider";
import { ServiceWorkerRegister } from "@/components/layout/sw-register";
import { ReviewProvider } from "@/components/pay/review-center";
import { getCategories, getPendingPayments, getTags } from "@/lib/actions";
import { getDetectedPayments } from "@/lib/capture-actions";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });

// Shown by iPhones the moment the app is tapped, one per screen size. They match
// public/launch.html; regenerate with scripts/make-splash.mjs.
const SPLASH_SIZES = [
  [440, 956, 3],
  [430, 932, 3],
  [428, 926, 3],
  [420, 912, 3],
  [414, 896, 3],
  [414, 896, 2],
  [402, 874, 3],
  [393, 852, 3],
  [390, 844, 3],
  [375, 812, 3],
  [375, 667, 2],
];

export const metadata: Metadata = {
  title: "Pocketlog",
  description: "Track your expenses, EMIs and UPI payments",
  manifest: "/manifest.webmanifest",
  applicationName: "Pocketlog",
  appleWebApp: {
    capable: true, statusBarStyle: "default", title: "Pocketlog",
    startupImage: SPLASH_SIZES.map(([w, h, r]) => ({
      url: `/splash/${w}x${h}@${r}x.png`,
      media: `(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait)`,
    })),
  },
  // Next only emits the newer "mobile-web-app-capable"; launch images need Apple's.
  other: { "apple-mobile-web-app-capable": "yes" },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192", type: "image/png" }],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180" }],
  },
};

export const viewport: Viewport = {
  themeColor: "#4f46e5",
  // Without this, phones in dark mode start on a black page.
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const session = await auth();

  let review = null;
  if (session?.user) {
    const [detected, pending, categories, tags] = await Promise.all([
      getDetectedPayments(), getPendingPayments(), getCategories(), getTags(),
    ]);
    review = { detected, pending, categories, tags: tags.map(({ id, name, color }) => ({ id, name, color })) };
  }

  return (
    <html lang="en" className={`${inter.variable} h-full`}>
      <body className="h-full bg-slate-50 antialiased">
        <ServiceWorkerRegister />
        <AuthSessionProvider>
          {session?.user && review ? (
            <ReviewProvider {...review}>
              <Sidebar user={{ name: session.user.name, email: session.user.email }} />
              <CommandPalette />
              <main className="md:ml-60 min-h-full pt-14 md:pt-0 pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
                <div className="p-4 md:p-8 max-w-7xl">{children}</div>
              </main>
            </ReviewProvider>
          ) : (
            // Signed out there are no menus, so nothing to leave room for.
            <main>{children}</main>
          )}
          <Toaster />
        </AuthSessionProvider>
      </body>
    </html>
  );
}
