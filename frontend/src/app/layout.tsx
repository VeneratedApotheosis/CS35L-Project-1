import type { Metadata, Viewport } from "next"
import { M_PLUS_Rounded_1c } from "next/font/google"
import { Providers } from "./providers"
import { ThemeScript } from "./ThemeScript"
import { BASE_PATH } from "@/lib/paths"
import "@/styles/globalStyles.css"

const mplus = M_PLUS_Rounded_1c({
  subsets: ["latin"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-mplus",
  display: "swap",
})

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
}

export const metadata: Metadata = {
  title: { default: "Habit Garden", template: "%s | Habit Garden" },
  description: "A habit tracker where every habit is a plant.",
  icons: { icon: `${BASE_PATH}/favicon.svg`, apple: `${BASE_PATH}/apple-touch-icon.png` },
  openGraph: {
    title: "Habit Garden",
    description: "A habit tracker where every habit is a plant.",
    type: "website",
    siteName: "Habit Garden",
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={mplus.variable} suppressHydrationWarning>
      <head>
        <ThemeScript />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  )
}
