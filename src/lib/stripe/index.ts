import Stripe from "stripe";

let _stripe: Stripe | null = null;

export function getStripe(): Stripe {
  if (!_stripe) {
    const key = process.env.STRIPE_SECRET_KEY;
    if (!key) throw new Error("STRIPE_SECRET_KEY not configured");
    _stripe = new Stripe(key, { apiVersion: "2025-03-31.basil" });
  }
  return _stripe;
}

export const PLANS = {
  free: {
    name: "Free",
    maxAgents: 1,
    maxMessages: 50,
    price: 0,
  },
  starter: {
    name: "Starter",
    maxAgents: 3,
    maxMessages: 500,
    price: 1900, // $19/mo in cents
  },
  pro: {
    name: "Pro",
    maxAgents: 10,
    maxMessages: 5000,
    price: 4900, // $49/mo
  },
  enterprise: {
    name: "Enterprise",
    maxAgents: -1, // unlimited
    maxMessages: -1,
    price: 9900, // $99/mo
  },
} as const;

export type PlanId = keyof typeof PLANS;

export function getPlanLimits(planId: string) {
  return PLANS[planId as PlanId] || PLANS.free;
}
