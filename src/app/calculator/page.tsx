import type { Metadata } from "next";
import { pageOg } from "@/lib/og";
import { getEntries } from "@/lib/entries";
import { getPrices } from "@/lib/prices";
import Calculator from "@/components/Calculator";
import SignupForm from "@/components/SignupForm";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Bitcoin fee calculator (CAD): one-time or weekly buys",
  description: "Enter a CAD amount, pick one-time or weekly, and see which Canadian platform or bitcoin ETF costs least over a year, fees and spreads included.",
  alternates: { canonical: "/calculator" }, ...pageOg("Bitcoin fee calculator (CAD): one-time or weekly buys", "Enter a CAD amount, pick one-time or weekly, and see which Canadian platform or bitcoin ETF costs least over a year, fees and spreads included.", "/calculator"),
};

export default async function Page() {
  const [entries, prices] = await Promise.all([getEntries(), getPrices()]);
  return (
    <>
      <section className="hero">
        <h1>Bitcoin fee calculator</h1>
        <p>See what you&apos;d lose to fees and spreads in a year, on every Canadian platform and ETF.</p>
      </section>
      <div className="grid2">
        <div><Calculator entries={entries} prices={prices} /></div>
        <aside><SignupForm source="calculator" /></aside>
      </div>
    </>
  );
}
