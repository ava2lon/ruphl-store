import { setSession } from "@/lib/auth";
import { err, ok, body } from "@/lib/api";
import { clientIp, rateLimited, tooManyAttempts } from "@/lib/ratelimit";
import crypto from "node:crypto";

/**
 * Admin login using environment variables.
 * Credentials are configured via RUPHL_ADMIN_EMAIL and RUPHL_ADMIN_PASSWORD.
 * Password is hashed with scrypt and compared using timing-safe equality.
 * Never stores plaintext passwords in database or logs.
 */
export async function POST(req: Request) {
  // Rate limiting: 5 attempts per minute per IP for admin login
  if (rateLimited("admin-login:" + clientIp(req), 5)) return tooManyAttempts();

  const adminEmail = process.env.RUPHL_ADMIN_EMAIL;
  const adminPassword = process.env.RUPHL_ADMIN_PASSWORD;

  // Fail securely if environment variables are not configured
  if (!adminEmail || !adminPassword) {
    console.error("[admin-auth] RUPHL_ADMIN_EMAIL or RUPHL_ADMIN_PASSWORD not configured");
    return err("Admin authentication is not configured. Please set RUPHL_ADMIN_EMAIL and RUPHL_ADMIN_PASSWORD environment variables.", 503);
  }

  try {
    const b = await body(req);
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");

    // Timing-safe email comparison
    const emailMatch = crypto.timingSafeEqual(
      Buffer.from(email),
      Buffer.from(adminEmail.toLowerCase())
    );

    if (!emailMatch) {
      return err("Invalid admin credentials.", 401);
    }

    // Hash the provided password with scrypt and compare with the hash of the configured password
    // Using a deterministic salt derived from the admin email
    const salt = crypto.createHash("sha256").update(adminEmail).digest("hex").slice(0, 32);
    const hashFn = (pw) => crypto.scryptSync(pw, salt, 64).toString("hex");
    const expectedHash = hashFn(adminPassword);
    const providedHash = hashFn(password);

    const passwordMatch = crypto.timingSafeEqual(
      Buffer.from(expectedHash),
      Buffer.from(providedHash)
    );

    if (!passwordMatch) {
      return err("Invalid admin credentials.", 401);
    }

    // Create a session with admin role
    // Use a consistent admin user ID derived from the email
    const adminUserId = "admin_env_" + crypto.createHash("sha256").update(adminEmail).digest("hex").slice(0, 16);
    
    await setSession(adminUserId, "ADMIN", adminEmail);

    return ok({ user: { id: adminUserId, role: "ADMIN", email: adminEmail, name: "Administrator" } });
  } catch (e) {
    return err("Invalid request.", 400);
  }
}
