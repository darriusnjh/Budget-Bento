import type { Metadata } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "Budget Bento • Travel expenses",
  description: "Track your travel budget, split bills with friends and settle up in SGD.",
  referrer: "no-referrer",
  icons: { icon: "/favicon.svg" },
}
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{document.documentElement.dataset.theme=localStorage.getItem('bento-theme')||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light')}catch{}`,
          }}
        />
      </head>
      <body>{children}</body>
    </html>
  )
}
