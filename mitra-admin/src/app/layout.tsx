// ============================================================================
// MITRA Admin — Root Layout
// ============================================================================
import type { Metadata } from "next";
import { Toaster } from "react-hot-toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "MITRA Admin",
  description: "Painel administrativo — MITRA Academia",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="antialiased">
        {children}
        <Toaster
          position="top-right"
          toastOptions={{
            style: { fontFamily: "Inter, system-ui, sans-serif", fontSize: "14px" },
          }}
        />
      </body>
    </html>
  );
}
