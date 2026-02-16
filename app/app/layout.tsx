import type { Metadata } from "next";
import "./globals.css";
import { NavHeader } from "./nav-header";

export const metadata: Metadata = {
  title: "ISO 20022 Tools",
  description: "Validate, browse, and edit ISO 20022 XML messages and XSD schemas",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>
        <NavHeader />
        {children}
      </body>
    </html>
  );
}
