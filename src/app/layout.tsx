import type { Metadata } from "next";
import "./globals.css";
import { AppProvider } from "@/components/app-context";
import { AppHeader } from "@/components/app-header";
import { BottomNav } from "@/components/bottom-nav";

export const metadata: Metadata = {
  title: "KisanSaathi | AI Companion for Indian Farmers",
  description:
    "Mobile-first AI platform for Madhya Pradesh farmers: local weather, crop advice, disease scan, and produce marketplace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground">
        <AppProvider>
          <div className="flex min-h-screen flex-col">
            <AppHeader />
            <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-24 pt-4 md:pb-10">
              {children}
            </main>
            <BottomNav />
          </div>
        </AppProvider>
      </body>
    </html>
  );
}
