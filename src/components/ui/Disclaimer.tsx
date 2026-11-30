export function Disclaimer({ className = "" }: { className?: string }) {
  return (
    <aside role="note" className={`border-l-4 border-crimson/70 bg-ink/5 px-4 py-3 text-sm text-iron ${className}`}>
      <strong className="text-ink">This app provides information, not legal advice.</strong> The letters below are templates based on
      publicly available law. For advice specific to your situation, consult a licensed attorney or your state insurance department.
    </aside>
  );
}
