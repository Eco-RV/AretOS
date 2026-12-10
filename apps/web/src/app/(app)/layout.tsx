import { ClientApp } from "./client-app";

// La app de la red vive en el navegador (sesión de Supabase + RLS): todo bajo este layout es solo cliente.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <ClientApp>{children}</ClientApp>;
}
