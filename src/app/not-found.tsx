import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="error-screen">
      <p>404 / File missing</p>
      <h1>This address is unavailable.</h1>
      <Link href="/">Return to the terminal</Link>
    </main>
  );
}
