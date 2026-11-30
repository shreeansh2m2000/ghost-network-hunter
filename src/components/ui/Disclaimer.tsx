/** US wording is verbatim from .kiro/steering/legal-and-letters.md. Other regions get neutral wording. */
export function Disclaimer({ className = "", intl = false }: { className?: string; intl?: boolean }) {
  return (
    <aside role="note" className={`border-l-4 border-crimson/70 bg-ink/5 px-4 py-3 text-sm text-iron ${className}`}>
      <strong className="text-ink">This app provides information, not legal advice.</strong>{" "}
      {intl
        ? "The letters below are templates based on publicly available rules. For advice specific to your situation, consult a licensed lawyer or your insurance regulator or ombudsman."
        : "The letters below are templates based on publicly available law. For advice specific to your situation, consult a licensed attorney or your state insurance department."}
    </aside>
  );
}
