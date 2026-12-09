import Link from "next/link";
export default function NotFound() {
  return <div className="card"><h1>Not found</h1><p>That page doesn&apos;t exist. <Link href="/platforms">Browse all platforms</Link>.</p></div>;
}
