"use client";

import {
  createContext,
  useContext,
  useEffect,
  useSyncExternalStore,
} from "react";
import type Echo from "laravel-echo";
import { useAuthStore } from "@/lib/store/auth";
import * as echoStore from "@/lib/echo-store";

const EchoContext = createContext<InstanceType<typeof Echo> | null>(null);

interface EchoProviderProps {
  children: React.ReactNode;
}

export function EchoProvider({ children }: EchoProviderProps) {
  const token = useAuthStore((s) => s.token);
  const echo = useSyncExternalStore(echoStore.subscribe, echoStore.getSnapshot);

  useEffect(() => {
    if (!token) return;

    echoStore.connect(token);

    return () => {
      echoStore.disconnect();
    };
  }, [token]);

  return (
    <EchoContext.Provider value={token ? echo : null}>
      {children}
    </EchoContext.Provider>
  );
}

export function useEcho(): InstanceType<typeof Echo> | null {
  return useContext(EchoContext);
}
