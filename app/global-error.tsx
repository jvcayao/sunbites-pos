"use client";

import "./globals.css";
import { ErrorScreen } from "@/components/error-screen";

interface GlobalErrorProps {
  error: unknown;
  retry: () => void;
}

export default function GlobalError({ retry }: GlobalErrorProps) {
  return (
    <html lang="en" className="light" style={{ colorScheme: "light" }}>
      <body>
        <ErrorScreen
          title="Sunbites stopped working"
          description="An unexpected error stopped the app from loading. Reload the page to start again."
          onRetry={retry}
          primary="reload"
        />
      </body>
    </html>
  );
}
