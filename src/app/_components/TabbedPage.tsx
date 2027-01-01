export function TabbedPage({
  title,
  tabs,
  className = "",
  children,
}: {
  title: string;
  tabs: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={`py-8 ${className}`.trim()}>
      <h1 className="page-title mb-6">{title}</h1>
      {tabs}
      <div data-tab-panel className="pt-6">
        {children}
      </div>
    </div>
  );
}
