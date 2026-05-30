import type { ServerTier } from "./types";

// ── Plan policy (shared client + server) ─────────────────────────────
// Creating / auto-provisioning a custom agent REQUIRES a paid plan.
// Each plan caps how many agents and which server tiers are available.

export type PlanId = "free" | "pro" | "team";

export interface PlanPolicy {
  maxAgents: number; // 0 = cannot create (must subscribe)
  tiers: ServerTier[]; // server specs selectable on this plan
}

export const PLAN_POLICY: Record<PlanId, PlanPolicy> = {
  free: { maxAgents: 0, tiers: [] },
  pro: { maxAgents: 3, tiers: ["nano", "standard"] },
  team: { maxAgents: 10, tiers: ["nano", "standard", "performance", "gpu"] },
};

const ACTIVE_STATUSES = new Set(["active", "trialing", "past_due"]);

/**
 * The plan actually in force: a non-free plan only counts when the
 * subscription is in an active-ish state, otherwise it degrades to free.
 */
export function effectivePlan(
  subscriptionPlan?: string | null,
  subscriptionStatus?: string | null
): PlanId {
  const p = (subscriptionPlan || "free").toLowerCase();
  if (p === "pro" || p === "team") {
    if (subscriptionStatus && ACTIVE_STATUSES.has(subscriptionStatus.toLowerCase()))
      return p as PlanId;
  }
  return "free";
}

export function policyFor(
  subscriptionPlan?: string | null,
  subscriptionStatus?: string | null
): PlanPolicy & { plan: PlanId } {
  const plan = effectivePlan(subscriptionPlan, subscriptionStatus);
  return { plan, ...PLAN_POLICY[plan] };
}

/** Channels (WhatsApp / Telegram) are a paid-only capability. */
export function channelsAllowed(
  subscriptionPlan?: string | null,
  subscriptionStatus?: string | null
): boolean {
  return effectivePlan(subscriptionPlan, subscriptionStatus) !== "free";
}

export function tierAllowed(
  tier: ServerTier,
  subscriptionPlan?: string | null,
  subscriptionStatus?: string | null
): boolean {
  return policyFor(subscriptionPlan, subscriptionStatus).tiers.includes(tier);
}

/** Can the user create one MORE agent given their current count? */
export function canCreateAgent(
  currentCount: number,
  subscriptionPlan?: string | null,
  subscriptionStatus?: string | null
): { ok: boolean; reason?: string; plan: PlanId; max: number } {
  const { plan, maxAgents } = policyFor(subscriptionPlan, subscriptionStatus);
  if (maxAgents <= 0)
    return {
      ok: false,
      reason: "A paid plan is required to create agents.",
      plan,
      max: maxAgents,
    };
  if (currentCount >= maxAgents)
    return {
      ok: false,
      reason: `Your ${plan} plan allows up to ${maxAgents} agents.`,
      plan,
      max: maxAgents,
    };
  return { ok: true, plan, max: maxAgents };
}
