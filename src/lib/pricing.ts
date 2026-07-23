/**
 * Platform pricing rules — centralized here so match-creation defaults and
 * payout math stay in sync with whatever the business decides.
 */

/** Entry fee tiers for Custom Room matches — admin picks one when creating a match. */
export const ENTRY_FEE_TIERS = [
  { label: "Tier 1", entryFeePerPlayer: 150 },
  { label: "Tier 2", entryFeePerPlayer: 350 },
  { label: "Tier 3", entryFeePerPlayer: 650 },
] as const;

/** Default top-3 placement payout structure (independent of entry fee tier). */
export const DEFAULT_PLACEMENT_REWARDS = [
  { placement: 1, amount: 400 },
  { placement: 2, amount: 300 },
  { placement: 3, amount: 200 },
] as const;

/** Default per-kill reward, credited to every player for each kill logged in their submission row. */
export const DEFAULT_KILL_REWARD_PER_KILL = 100;

/** TDM Challenger rules */
export const TDM_MIN_WAGER = 100;
/** Platform keeps this fraction of the combined pot (both wagers); the rest is paid to the winner. */
export const TDM_PLATFORM_FEE_RATE = 0.2;
/** Assumed time to actually play a TDM room, used to compute the freelancer's 15-min-after-match-end SLA. */
export const TDM_ESTIMATED_DURATION_MIN = 15;
/** Minutes after the match ends that the freelancer/admin has to submit the result. */
export const RESULT_SUBMISSION_SLA_MIN = 15;
