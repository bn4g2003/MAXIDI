import type { Metadata } from "next";
import "./globals.css";
import { ErpProvider } from "@/context/ErpContext";

export const metadata: Metadata = {
  title: "MAXIDI ERP — Hệ thống Quản trị Kho & QA/QC Đa Kho",
  description: "WMS & QMS Enterprise Prototype cho MAXIDI (Next.js + SQLite)",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="vi">
      <body className="antialiased bg-slate-50 text-slate-900">
        <ErpProvider>{children}</ErpProvider>
      </body>
    </html>
  );
}
