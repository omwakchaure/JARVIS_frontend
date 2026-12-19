import type { Metadata, Viewport } from "next";
import { AppShell } from "@/components/shell/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "JARVIS — Job Intelligence", template: "%s · JARVIS" },
  description: "Personal AI job-search command center: resume analysis, job discovery and application tracking.",
};

export const viewport: Viewport = { themeColor: "#070b16" };

// Sets the theme before paint to avoid a flash of the wrong theme.
const themeScript = `try{var t=localStorage.getItem("jarvis.theme")||(matchMedia("(prefers-color-scheme: light)").matches?"light":"dark");document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: themeScript }} /></head>
      <body><AppShell>{children}</AppShell></body>
    </html>
  );
}
