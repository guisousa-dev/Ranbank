import type { Metadata } from "next";
import { Caveat, Geist } from "next/font/google";
import InstitutionalExperience from "./InstitutionalExperience";
import PublicSiteGate from "./PublicSiteGate";
import PwaInstaller from "./PwaInstaller";
import BackendWarmup from "./BackendWarmup";
import AccountLoadGuard from "./bank/AccountLoadGuard";
import FictionNotice from "./FictionNotice";
import { SITE_THEME_BOOT } from "./theme-switch";
import "./globals.css";
import "./banking-suite.css";
import "./innovation-hub.css";
import "./market-ui.css";
import "./institutional-content.css";
import "./palette-refresh.css";
import "./public-site.css";
import "./account-load-guard.css";
import "./pwa-install.css";
import "./projects-impact.css";
import "./organization-chart.css";
import "./bank-theme.css";
import "./bank-v2.css";
import "./bank-section-pages.css";
import "./clarity-refresh.css";
import "./site.css";
import "./bank-clean.css";
import "./family.css";
import "./rani.css";
import "./foundation.css";
import "./foundation-notebook.css";
import "./fiction-notice.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
// Letra de mão: só nos títulos e nos post-its do caderno das aulas da Fundação.
const hand = Caveat({ variable: "--font-hand", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "RanBank | Banco digital educacional",
  description: "Banco digital educacional criado por jovens aprendizes: conta, Pix e cartão com proteção contra golpes e tecnologia explicada de forma simples.",
  icons: { icon: "/ranbank-logo.jpeg" },
  appleWebApp: { capable: true, title: "RanBank", statusBarStyle: "black-translucent" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: SITE_THEME_BOOT }} /><meta name="referrer" content="strict-origin-when-cross-origin"/><meta name="theme-color" content="#061a33"/></head><body className={`${geist.variable} ${hand.variable}`}><InstitutionalExperience /><PublicSiteGate /><BackendWarmup />{children}<AccountLoadGuard /><PwaInstaller /><FictionNotice /><aside className="rb-noncommercial-seal" role="note" aria-label="Projeto demonstrativo, sem valor comercial"><span>Projeto demonstrativo</span><strong>Sem valor comercial</strong></aside></body></html>;
}
