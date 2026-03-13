export function Footer() {
  return (
    <footer className="animate-fade-in-delay-2 mt-16 pt-8 border-t border-[var(--border-subtle)] flex justify-between items-center text-[var(--text-muted)] text-sm">
      <span>Powered by AI</span>
      <span className="flex items-center gap-2">
        <span className="w-2 h-2 bg-[var(--success)] rounded-full inline-block"></span>
        系统就绪
      </span>
    </footer>
  );
}
