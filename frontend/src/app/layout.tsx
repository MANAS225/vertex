import type { Metadata } from "next";
import { DM_Sans, DM_Serif_Display } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const dmSerif = DM_Serif_Display({
  variable: "--font-dm-serif",
  subsets: ["latin"],
  weight: "400",
});

export const metadata: Metadata = {
  title: "Vertex — Meeting notes that write themselves",
  description:
    "Open a tab, start talking. Vertex records your calls, shows live transcripts, and creates shareable notes when you're done.",
  applicationName: "Vertex",
  openGraph: {
    title: "Vertex — Meeting notes that write themselves",
    description: "Live transcripts and shareable meeting notes, created as you talk.",
    siteName: "Vertex",
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "Vertex — Meeting notes that write themselves",
    description: "Live transcripts and shareable meeting notes, created as you talk.",
  },
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${dmSans.variable} ${dmSerif.variable} h-full`}
    >
      <body className="min-h-full flex flex-col antialiased">
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
