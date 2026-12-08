// client/src/app/layout.tsx
import type { Metadata } from "next";
import { Inter, JetBrains_Mono, Merriweather } from "next/font/google";
import "@/app/globals.scss"; // Твої глобальні стилі
import Providers from "@/lib/redux/StoreProvider"; // Твій Redux Provider
import { ThemeProvider } from "@/components/theme-provider";
import LoginModal from "@/components/Auth/LoginModal";
import ScrollManager from "@/components/ScrollManager/ScrollManager";
import ToTopBtn from "@/components/ToTopBtn/ToTopBtn";
import { cn } from "@/lib/utils";

const inter = Inter({ subsets: ["latin", "cyrillic"], variable: "--font-inter" });
const merriweather = Merriweather({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "700"],
  variable: "--font-serif",
});
const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin", "cyrillic"],
  weight: ["400", "500"],
  variable: "--font-mono",
});

export const metadata: Metadata = {
  // Шаблон дозволяє кожній сторінці задавати лише свою частину заголовка,
  // а назву бібліотеки дописує сюди один раз.
  title: {
    default: "Луганська обласна універсальна наукова бібліотека",
    template: "%s — ЛОУНБ",
  },
  description:
    "Офіційний сайт Луганської обласної універсальної наукової бібліотеки: новини, електронний каталог, послуги для читачів та ресурси для бібліотекарів.",
  applicationName: "ЛОУНБ",
  openGraph: {
    siteName: "Луганська обласна універсальна наукова бібліотека",
    locale: "uk_UA",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="uk"
      suppressHydrationWarning
      className={cn(
        "font-sans",
        inter.variable,
        merriweather.variable,
        jetbrainsMono.variable,
      )}
    >
      <body className="font-sans antialiased">
        <Providers>
          <ThemeProvider
            attribute="class"
            defaultTheme="system"
            enableSystem
            disableTransitionOnChange
          >
            {children}
            <ScrollManager />
            <ToTopBtn />
            <LoginModal />
          </ThemeProvider>
        </Providers>
      </body>
    </html>
  );
}
