import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "GetMeALead",
  description: "A secure lead intake platform for real estate builders.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}