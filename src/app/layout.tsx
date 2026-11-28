import type { Metadata } from "next";
import "@fontsource-variable/inter";
import "@fontsource-variable/geist-mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Exam App",
  description: "Browse diplomas and take exams.",
};

/** Provides the document shell and loads the global styles for every route. */
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Browser extensions can add attributes to the body before React hydrates.
  return <html lang="en"><body suppressHydrationWarning={process.env.NODE_ENV === "development"}>{children}</body></html>;
}
