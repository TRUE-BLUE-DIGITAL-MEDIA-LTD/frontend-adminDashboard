import "../styles/globals.css";
import "grapesjs/dist/css/grapes.min.css";
import "@/editor/styles/editor-ui.css";
import type { ReactNode } from "react";
import { THEME_INIT_SCRIPT } from "../utils/theme";
import Providers from "./providers";

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Sets html.light before first paint so light users never see a dark flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
