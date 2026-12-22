import type { Metadata } from "next";
import { pageOg } from "@/lib/og";
import { getEntries } from "@/lib/entries";
import Directory from "@/components/Directory";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Every way to buy bitcoin in Canada: exchanges, apps, ETFs, brokers",
  description: "Search and filter Canadian bitcoin exchanges, apps, spot bitcoin ETFs and brokers by fees, Interac, self-custody withdrawals and more.",
  alternates: { canonical: "/platforms" }, ...pageOg("Every way to buy bitcoin in Canada: exchanges, apps, ETFs, brokers", "Search and filter Canadian bitcoin exchanges, apps, spot bitcoin ETFs and brokers by fees, Interac, self-custody withdrawals and more.", "/platforms"),
};

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const [{ type }, entries] = await Promise.all([searchParams, getEntries()]);
  return (
    <>
      <section className="hero">
        <h1>Ways to buy bitcoin in Canada</h1>
        <p>{entries.length} exchanges, apps, ETFs and brokers. Every fee links back to the provider&apos;s own page.</p>
      </section>
      <Directory entries={entries} initialType={type} />
    </>
  );
}
