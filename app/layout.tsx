import "../styles/globals.css";
import "grapesjs/dist/css/grapes.min.css";
import "@/editor/styles/editor-ui.css";
import { Poppins } from "next/font/google";
import type { ReactNode } from "react";
import { THEME_INIT_SCRIPT } from "../utils/theme";
import Providers from "./providers";

const poppins = Poppins({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-poppins", // used by font-Poppins in tailwind.config.ts
});

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets html.light before first paint so light users never see a dark flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className={poppins.variable}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
