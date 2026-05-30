import { NextRequest, NextResponse } from "next/server";
import { getStripe } from "@/lib/stripe";
import { getDb, schema } from "@/lib/drizzle";
import { eq } from "drizzle-orm";
import { sendSubscriptionConfirmEmail, sendCancellationEmail } from "@/lib/email";
import { logApi, extractIp } from "@/lib/api-logger";

export async function POST(req: NextRequest) {
  const __t0 = performance.now();
  logApi({ method: "POST", path: new URL(req.url).pathname, type: "api", ip: extractIp(req), userAgent: req.headers.get("user-agent") || "" });
  try {
    const stripe = getStripe();
    const body = await req.text();
    const sig = req.headers.get("stripe-signature");

    if (!sig || !process.env.STRIPE_WEBHOOK_SECRET) {
      return NextResponse.json({ error: "Missing signature" }, { status: 400 });
    }

    const event = stripe.webhooks.constructEvent(body, sig, process.env.STRIPE_WEBHOOK_SECRET);
    const db = getDb();

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        const userId = session.metadata?.userId;
        if (!userId) break;

        const subscription = await stripe.subscriptions.retrieve(session.subscription as string);
        const priceId = subscription.items.data[0]?.price?.id;

        // Look up plan name from price
        const plans = db.select().from(schema.subscriptionPlans)
          .where(eq(schema.subscriptionPlans.stripePriceId, priceId || ""))
          .all();
        const planName = plans.length > 0 ? plans[0].name : "starter";
        const planId = plans.length > 0 ? plans[0].id : "starter";

        db.update(schema.users).set({
          stripeSubscriptionId: subscription.id,
          subscriptionPlan: planId,
          subscriptionStatus: "active",
          updatedAt: Date.now(),
        }).where(eq(schema.users.id, userId)).run();

        // Send confirmation email
        const user = db.select().from(schema.users).where(eq(schema.users.id, userId)).all();
        if (user.length > 0) {
          await sendSubscriptionConfirmEmail(user[0].email, planName).catch(console.error);
        }
        break;
      }

      case "customer.subscription.updated": {
        const subscription = event.data.object;
        const customerId = subscription.customer as string;

        const users = db.select().from(schema.users)
          .where(eq(schema.users.stripeCustomerId, customerId))
          .all();
        if (users.length === 0) break;

        const status = subscription.status === "active" ? "active"
          : subscription.status === "past_due" ? "past_due"
          : subscription.cancel_at_period_end ? "cancelling"
          : "inactive";

        db.update(schema.users).set({
          subscriptionStatus: status,
          updatedAt: Date.now(),
        }).where(eq(schema.users.stripeCustomerId, customerId)).run();
        break;
      }

      case "customer.subscription.deleted": {
        const subscription = event.data.object;
        const customerId = subscription.customer as string;

        const users = db.select().from(schema.users)
          .where(eq(schema.users.stripeCustomerId, customerId))
          .all();
        if (users.length === 0) break;

        db.update(schema.users).set({
          subscriptionPlan: "free",
          subscriptionStatus: "inactive",
          stripeSubscriptionId: null,
          updatedAt: Date.now(),
        }).where(eq(schema.users.stripeCustomerId, customerId)).run();

        await sendCancellationEmail(users[0].email, "subscription").catch(console.error);
        break;
      }
    }

    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook error:", error);
    return NextResponse.json({ error: "Webhook failed" }, { status: 400 });
  }
}
