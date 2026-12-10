import type { Metadata, Viewport } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/space-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: "Klip. — Personal link organizer",
  description: "Save and organize links you want to find again.",
  icons: { apple: "/icons/klip-192.png" },
};

export const viewport: Viewport = { themeColor: "#f9f7f0" };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
