import { dbGet, dbAll, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok } from "@/lib/api";
import { emitDownloadEvent } from "@/lib/webhooks";
import crypto from "node:crypto";

/**
 * Generate a signed, expiring download URL for a digital product purchase.
 * Only the buyer of the order can download, and only for items they purchased.
 * Download links expire after 7 days and respect download limits.
 *
 * Query: orderId, productId, variantId  →  returns a signed, one-time download URL.
 */
export async function GET(req: Request) {
  await ensureSeed();
  const user = await getSessionUser();
  if (!user) return err("Sign in required.", 401);

  const { searchParams } = new URL(req.url);
  const token = searchParams.get("token");

  // ---- Stream the file via a signed, one-time token (server-side proxy) ----
  // The permanent file URL is never exposed to the client.
  if (token) {
    return streamFile(req, user, token);
  }

  const orderId = searchParams.get("orderId");
  const productId = searchParams.get("productId");
  const variantId = searchParams.get("variantId");

  if (!orderId || !productId || !variantId) return err("Missing required parameters.", 400);

  const order = await dbGet("orders", orderId);
  if (!order) return err("Order not found.", 404);

  // Verify the user owns this order
  if (order.userId !== user.id && order.userId !== `guest:${user.email}`) return err("You do not own this order.", 403);

  // Verify payment was completed
  if (!["PROCESSING", "SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "PAID", "PARTIALLY_REFUNDED"].includes(order.status)) return err("Payment must be verified before downloading.", 403);

  // Find the fulfilment record for this item
  const fulfilment = order.fulfilments?.find((f: any) => f.productId === productId && f.variantId === variantId);
  if (!fulfilment) return err("Fulfilment record not found.", 404);

  if (fulfilment.productType !== "digital") return err("This item is not a digital product.", 400);

  if (fulfilment.status !== "READY_FOR_DOWNLOAD") return err("Download is not ready yet.", 403);

  // Check download limit
  if (fulfilment.downloadsRemaining !== undefined && fulfilment.downloadsRemaining !== null && fulfilment.downloadsRemaining <= 0) return err("Download limit reached.", 403);

  // Check expiry
  if (fulfilment.downloadExpiresAt && new Date(fulfilment.downloadExpiresAt).getTime() <= Date.now()) return err("Download link has expired.", 403);

  // Get the product to find the file URL
  const product = await dbGet("products", productId);
  if (!product || product.productType !== "digital") return err("Digital product not found.", 404);

  // Generate a signed, time-limited download URL
  const downloadToken = crypto.randomBytes(32).toString("hex");
  const downloadRecordId = `dl_${orderId}_${productId}_${variantId}`;
  const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(); // 2 hours

  await dbPut("digital_downloads", downloadRecordId, {
    id: downloadRecordId,
    orderId, productId, variantId, userId: user.id,
    token: downloadToken,
    fileUrl: product.fileUrl,
    fileName: product.fileName,
    fileMime: product.fileMime,
    expiresAt,
    usedAt: null,
    downloadCount: 0,
    maxDownloads: fulfilment.downloadsRemaining ?? null,
    createdAt: new Date().toISOString(),
  });

  // Decrement download count (one link generation = one download attempt)
  if (fulfilment.downloadsRemaining !== undefined && fulfilment.downloadsRemaining !== null) {
    const updatedFulfilments = order.fulfilments.map((f: any) =>
      f.id === fulfilment.id ? { ...f, downloadsRemaining: Math.max(0, fulfilment.downloadsRemaining - 1) } : f
    );
    await dbPut("orders", orderId, { ...order, fulfilments: updatedFulfilments });
  }

  try { await emitDownloadEvent("download.created", { id: downloadRecordId, token: downloadToken, fileName: product.fileName, fileMime: product.fileMime, expiresAt, maxDownloads: fulfilment.downloadsRemaining ?? null }, order, product.sellerId || ""); } catch { /* webhook never blocks delivery */ }
  return ok({
    downloadUrl: `/api/download/stream?token=${downloadToken}`,
    fileName: product.fileName,
    expiresAt,
    downloadsRemaining: fulfilment.downloadsRemaining !== undefined && fulfilment.downloadsRemaining !== null ? Math.max(0, fulfilment.downloadsRemaining - 1) : null,
  });
}

/**
 * Stream a digital file via a signed, one-time-use token.
 * The file is fetched from the secure URL and streamed to the client.
 * Never exposes permanent public download URLs.
 */
async function streamFile(req: Request, user: any, token: string) {
  const allDownloads = await dbAll("digital_downloads");
  const dl = allDownloads.find((d: any) => d.token === token && d.userId === user.id);

  if (!dl) return err("Invalid or expired download token.", 404);

  if (dl.usedAt) return err("Download token already used.", 403);

  if (new Date(dl.expiresAt).getTime() <= Date.now()) return err("Download token has expired.", 403);

  const product = await dbGet("products", dl.productId);
  if (!product || product.productType !== "digital") return err("Digital product not found.", 404);

  // Mark the token as used (one-time download)
  await dbPut("digital_downloads", dl.id, { ...dl, usedAt: new Date().toISOString(), downloadCount: (dl.downloadCount || 0) + 1 });

  try {
    const productForEvent = await dbGet("products", dl.productId);
    const order = await dbGet("orders", dl.orderId);
    if (order) await emitDownloadEvent("download.completed", { id: dl.id, token: dl.token, fileName: dl.fileName, usedAt: dl.usedAt, downloadCount: dl.downloadCount }, order, productForEvent?.sellerId || "");
  } catch { /* webhook never blocks delivery */ }

  // Fetch the file from the secure URL server-side and stream it.
  // The client never sees the permanent file URL.
  let upstream;
  try {
    upstream = await fetch(dl.fileUrl, { headers: { "User-Agent": "Ruphl-Download/1.0" } });
  } catch {
    return err("Unable to retrieve the file at this time.", 502);
  }

  if (!upstream.ok) return err("Unable to retrieve the file at this time.", 502);

  const contentType = upstream.headers.get("content-type") || dl.fileMime || "application/octet-stream";
  const contentLength = upstream.headers.get("content-length");
  const headers: Record<string, string> = {
    "Content-Type": contentType,
    "Content-Disposition": `attachment; filename="${String(dl.fileName || "download").replace(/"/g, "\\")}"`,
    "Cache-Control": "no-store, no-cache, must-revalidate",
    "Pragma": "no-cache",
    "X-Content-Type-Options": "nosniff",
  };
  if (contentLength) headers["Content-Length"] = contentLength;

  return new Response(upstream.body, { status: 200, headers });
}
