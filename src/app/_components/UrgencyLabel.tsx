export function UrgencyLabel({ label }: { label: string }) {
  return (
    <span className="bg-orange text-ink inline-block px-3 py-1.5 font-sans text-xs font-semibold tracking-wide uppercase">
      {label}
    </span>
  );
}
