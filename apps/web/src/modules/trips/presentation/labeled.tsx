/** Campo con su etiqueta visible y una aclaración opcional. */
export function Labeled({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-[14px] font-medium">
      <span>
        {label}
        {hint ? <span className="block text-[13px] font-normal text-muted-foreground">{hint}</span> : null}
      </span>
      {children}
    </label>
  );
}
