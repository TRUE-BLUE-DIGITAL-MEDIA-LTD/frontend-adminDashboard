"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { AppProgressBar } from "next-nprogress-bar";
import { type ReactNode, useState } from "react";
import { useTheme } from "../hooks/useTheme";

export default function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 1000 * 60 * 60, // 1 hour in ms
            refetchOnWindowFocus: false, // Disables automatic refetching when browser window is focused.
            refetchOnMount: false, // Disables automatic refetching when component is mounted.
          },
        },
      }),
  );
  useTheme(); // keeps the page in step with the theme pref and the OS
  return (
    <QueryClientProvider client={queryClient}>
      <AppProgressBar
        color="#00ABE4"
        height="4px"
        options={{ showSpinner: false }}
        shallowRouting
      />
      {children}
      <ReactQueryDevtools />
    </QueryClientProvider>
  );
}
