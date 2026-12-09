import { getPrices } from "@/lib/prices";

export const revalidate = 60;

export async function GET() {
  const p = await getPrices();
  return Response.json(p, { headers: { "Cache-Control": "s-maxage=60, stale-while-revalidate=120" } });
}
