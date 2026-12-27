import type { Metadata } from "next";
import "./globals.css";
import { ByokKeyBar } from "@/components/ByokKeyBar";

export const metadata: Metadata = {
  title: "GenoScope | DNA Mutation & Genetic Variant Explorer",
  description:
    "Query live Ensembl & ClinVar genomic annotations, inspect DNA-to-protein codon mutations, and read plain-English genetic explanations.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased selection:bg-emerald-500/30 selection:text-emerald-200">
        {children}
        <ByokKeyBar />
      </body>
    </html>
  );
}
