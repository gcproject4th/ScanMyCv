import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Analytics } from "@vercel/analytics/react";
import { ThemeProvider } from "@/context/ThemeContext";
import { AuthProvider } from "@/context/AuthContext";
import { UIProvider } from "@/context/UIContext";
import { UploadProvider } from "@/context/UploadContext";
import { router } from "@/routes";
import { getApiBaseUrl } from "@/api/client";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5 * 60 * 1000, // 5 minutes fresh window: instant tab switching with zero redundant network requests
      gcTime: 10 * 60 * 1000, // 10 minutes cache retention in memory
    },
  },
});

export default function App() {
  useEffect(() => {
    // Predictive background warm-up against the configured backend origin
    const healthUrl = `${getApiBaseUrl().replace(/\/$/, "")}/health`;
    fetch(healthUrl, { priority: "low" }).catch(() => {});
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <UIProvider>
          <UploadProvider>
            <AuthProvider>
              <RouterProvider router={router} />
              <Analytics />
            </AuthProvider>
          </UploadProvider>
        </UIProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
