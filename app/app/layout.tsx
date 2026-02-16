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
  const themeScript = `
    (function() {
      try {
        var theme = localStorage.getItem('theme');
        if (theme === 'light') {
          document.documentElement.setAttribute('data-theme', 'light');
        }
      } catch(e) {}
    })();
  `;

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <NavHeader />
        {children}
      </body>
    </html>
  );
}
