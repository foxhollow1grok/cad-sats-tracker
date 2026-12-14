import { getPrices } from "@/lib/prices";

export const dynamic = "force-dynamic";

export async function GET() {
  const p = await getPrices();
  return Response.json(p, { headers: { "Cache-Control": "public, s-maxage=30" } });
}
