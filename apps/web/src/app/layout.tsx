import type { Metadata, Viewport } from "next";
import { Geist, Oswald } from "next/font/google";
import { THEME_SCRIPT } from "@/shared/presentation/theme";
import "./globals.css";

// Las letras de la familia OS: Oswald en títulos, cifras y botones; Geist en el texto.
const sans = Geist({ variable: "--font-sans", subsets: ["latin"] });
const oswald = Oswald({ variable: "--font-oswald", subsets: ["latin"] });

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ??
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Aret OS",
  description: "Planes con tu gente. Red privada, solo por invitación.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f7" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0a0a" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // THEME_SCRIPT pone `.dark` antes de hidratar.
    <html lang="es" className={`${sans.variable} ${oswald.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">{children}</body>
    </html>
  );
}
