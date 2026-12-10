// src/providers/MainProviders.tsx
"use client";

import { QueryClientProvider } from "@tanstack/react-query";
import { createQueryClient } from "@/lib/query-client";
import { ReactNode, useEffect, useState } from "react";
import { clearMigratedLegacyStorage } from "@/lib/legacy-storage";

export default function MainProviders({ children }: { children: ReactNode }) {
  // important: useState ensures QueryClient is not recreated on every render
  const [queryClient] = useState(createQueryClient);

  useEffect(() => clearMigratedLegacyStorage(), []);

  return (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
}
