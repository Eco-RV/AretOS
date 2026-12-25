/** Lo de la hackathon queda como estaba: oscuro y con su turquesa. */
export default function LabsLayout({ children }: LayoutProps<"/labs">) {
  return <div className="labs dark min-h-dvh bg-background text-foreground">{children}</div>;
}
