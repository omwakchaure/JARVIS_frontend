import Link from "next/link";

export default function NotFound() {
  return (
    <div className="empty" style={{ paddingTop: 80 }}>
      <div className="empty-icon">🛰️</div>
      <h1>Lost in orbit</h1>
      <p>That page doesn&apos;t exist. Try the command palette with <kbd>Ctrl</kbd> <kbd>K</kbd>.</p>
      <Link href="/" className="btn primary">Back to overview</Link>
    </div>
  );
}
