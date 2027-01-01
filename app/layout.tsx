import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

import { themeScript } from "@/lib/theme-script";

export const metadata: Metadata = {
  title: {
    default: "Click NFe | DUIMP e NF-e em um só fluxo",
    template: "%s | Click NFe",
  },
  description:
    "Organize dados da DUIMP, valide informações fiscais e prepare a emissão de NF-e de importação com segurança.",
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
