import { dbAll, dbGet, dbPut } from "@/lib/db";
import { ensureSeed } from "@/lib/data";
import { getSessionUser } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { uid } from "@/lib/pricing";
import { audit } from "@/lib/audit";
import { notify } from "@/lib/notify";

const CATEGORIES = ["order", "payment", "refund", "delivery", "product", "account", "seller", "other"];
const STATUSES = ["open", "in_progress", "resolved", "closed"];

async function visibleTickets(u: any) {
  const all = await dbAll("support_tickets");
  if (u.role === "ADMIN") return all;
  if (u.role === "SELLER") {
    const sellers = await dbAll("sellers");
    const mySeller = sellers.find((s: any) => s.userId === u.id);
    const orders = await dbAll("orders");
    const myOrderIds = new Set(orders.filter((o: any) => (o.items || []).some((i: any) => i.sellerId === mySeller?.id)).map((o: any) => o.id));
    return all.filter((t: any) => t.userId === u.id || (t.orderId && myOrderIds.has(t.orderId)));
  }
  return all.filter((t: any) => t.userId === u.id);
}

export async function GET() {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const list = await visibleTickets(u);
  return ok({ tickets: list.sort((a: any, b: any) => String(b.updatedAt || b.createdAt).localeCompare(String(a.updatedAt || a.createdAt))).slice(0, 50) });
}

export async function POST(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in to contact support.", 401);
  const b = await body(req);
  const category = CATEGORIES.includes(String(b.category)) ? String(b.category) : "other";
  const subject = String(b.subject || "").trim().slice(0, 120);
  const message = String(b.message || "").trim().slice(0, 2000);
  if (!subject || !message) return err("Subject and message are required.");
  let sellerIds: string[] = [];
  if (b.orderId) {
    const order = await dbGet("orders", String(b.orderId));
    if (!order) return err("Order not found.", 404);
    const isBuyer = order.userId === u.id;
    const mine = (order.items || []).some((i: any) => i.sellerId);
    if (!isBuyer && u.role !== "ADMIN") {
      const sellers = await dbAll("sellers"); const mySeller = sellers.find((s: any) => s.userId === u.id);
      if (!mySeller || !(order.items || []).some((i: any) => i.sellerId === mySeller.id)) return err("This order is not linked to your account.", 403);
    }
    sellerIds = [...new Set((order.items || []).map((i: any) => i.sellerId).filter(Boolean))] as string[];
  }
  const now = new Date().toISOString();
  const ticket: any = { id: uid("tkt"), userId: u.id, role: u.role, category, subject, orderId: b.orderId ? String(b.orderId) : "", sellerIds, status: "open", messages: [{ role: u.role, by: u.name, body: message, at: now }], createdAt: now, updatedAt: now };
  await dbPut("support_tickets", ticket.id, ticket);
  await audit(u.id, u.role, "support.created", "support_ticket", ticket.id, { category });
  await notify({ audienceRole: "ADMIN", type: "ticket_update", title: `New support ticket: ${subject}`, body: `${u.name} (${category}): ${message.slice(0, 200)}` });
  return ok({ ticket }, 201);
}

export async function PATCH(req: Request) {
  await ensureSeed(); const u = await getSessionUser(); if (!u) return err("Sign in required.", 401);
  const b = await body(req);
  const visible = await visibleTickets(u);
  const ticket = visible.find((t: any) => t.id === String(b.id || ""));
  if (!ticket) return err("Ticket not found.", 404);
  const now = new Date().toISOString();
  if (b.action === "reply") {
    const text = String(b.body || "").trim().slice(0, 2000);
    if (!text) return err("Reply text is required.");
    const canReply = u.role === "ADMIN" || ticket.userId === u.id;
    const sellers = await dbAll("sellers"); const mySeller = sellers.find((s: any) => s.userId === u.id);
    const sellerCan = u.role === "SELLER" && mySeller && (ticket.sellerIds || []).includes(mySeller.id);
    if (!canReply && !sellerCan) return err("You cannot reply to this ticket.", 403);
    const updated = { ...ticket, status: ticket.status === "resolved" || ticket.status === "closed" ? "open" : ticket.status, messages: [...ticket.messages, { role: u.role, by: u.name, body: text, at: now }], updatedAt: now };
    await dbPut("support_tickets", ticket.id, updated);
    await audit(u.id, u.role, "support.reply", "support_ticket", ticket.id, {});
    await notify({ userId: ticket.userId !== u.id ? ticket.userId : undefined, audienceRole: u.role !== "ADMIN" ? "ADMIN" : undefined, type: "ticket_update", title: `Support ticket update: ${ticket.subject}`, body: text.slice(0, 200), orderId: ticket.orderId || undefined });
    return ok({ ticket: updated });
  }
  if (b.action === "set-status") {
    if (u.role !== "ADMIN" && !((ticket.sellerIds || []).some((sid: string) => sid)) ) return err("Only support staff can change status.", 403);
    if (u.role !== "ADMIN") return err("Only support staff can change status.", 403);
    if (!STATUSES.includes(String(b.status))) return err("Invalid status.");
    const updated = { ...ticket, status: String(b.status), updatedAt: now };
    await dbPut("support_tickets", ticket.id, updated);
    await audit(u.id, u.role, "support.status", "support_ticket", ticket.id, { status: b.status });
    await notify({ userId: ticket.userId, type: "ticket_update", title: `Ticket ${b.status.replaceAll("_", " ")}: ${ticket.subject}`, body: `Your support ticket is now ${String(b.status).replaceAll("_", " ")}.`, orderId: ticket.orderId || undefined });
    return ok({ ticket: updated });
  }
  return err("Unknown action.");
}
