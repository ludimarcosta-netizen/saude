import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { MunicipioProvider } from "@/components/MunicipioContext";
import { db } from "@/db/client";
import { obterConfigMunicipio } from "@/server/municipio";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const cfg = await obterConfigMunicipio(db);
  return {
    title: cfg.nome === "Município" ? "Saúde Municipal" : `Saúde · ${cfg.nome}`,
    description: "Sistema de gestão em saúde",
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const cfg = await obterConfigMunicipio(db);
  return (
    <html
      lang="pt-BR"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <MunicipioProvider
          value={{
            nome: cfg.nome,
            uf: cfg.uf,
            orgaoSaude: cfg.orgaoSaude,
            siglaOrgao: cfg.siglaOrgao,
            fusoHorario: cfg.fusoHorario,
          }}
        >
          {children}
        </MunicipioProvider>
      </body>
    </html>
  );
}
