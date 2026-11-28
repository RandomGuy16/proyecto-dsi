import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: {
    default: "Colombina · Portal comercial",
    template: "%s · Colombina",
  },
  description:
    "Portal B2B de gestión comercial para distribuidores Colombina del Perú.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
