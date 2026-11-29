export function Footer() {
  return (
    <footer className="border-t border-[var(--card-border)] py-8 mt-auto">
      <div className="max-w-6xl mx-auto px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-[var(--text-secondary)]">
        <div className="flex items-center gap-2">
          <span className="text-[var(--accent)]" aria-hidden="true">◉</span>
          <span>Vertex</span>
        </div>
        <p>No install. No meeting bot. Your audio stays in your browser.</p>
      </div>
    </footer>
  );
}
