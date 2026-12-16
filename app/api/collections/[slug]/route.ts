import { dbAll } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { err, ok } from "@/lib/api";
import { resolveCollection } from "@/lib/discovery";

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  await ensureSeed();
  const { slug } = await params;
  const col = (await dbAll("collections")).find((c: any) => c.slug === slug && c.active !== false);
  if (!col) return err("Collection not found.", 404);
  const products = await resolveCollection(col, 48);
  return ok({ collection: { id: col.id, slug: col.slug, title: col.title, description: col.description || "" }, products });
}
