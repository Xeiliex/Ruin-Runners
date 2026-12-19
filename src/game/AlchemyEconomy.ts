/**
 * Project Volumetric — Volume V: Phase III Experimental Alchemical Economy.
 *
 * Isolated from permanent campaign saves (`save.ts`) until approved.
 * Uses established story bible terminology (reagents recovered from salvage,
 * processed preparations, and finite Borrowed Resonance).
 *
 * Strict engineering invariants:
 *  - Every salvage pickup is claimed strictly once (`claimedPickupIds`).
 *  - Every crafting command is idempotent (`appliedCraftIds`).
 *  - Ingredients are deducted atomically ONLY on successful craft.
 *  - Crafting cancellation spends 0 ingredients and mutates no inventory.
 *  - Inventory capacity is strictly enforced (`MAX_REAGENT_STACK`, `MAX_PREPARATION_STACK`).
 */

export type ReagentId = 'heartwood_resin' | 'cinder_ash' | 'copper_filings';
export type PreparationId = 'fracturing_charge' | 'conductive_oil' | 'stabilizing_salve';

export const MAX_REAGENT_STACK = 6;
export const MAX_PREPARATION_STACK = 3;

export interface PreparationRecipe {
  id: PreparationId;
  name: string;
  ingredients: Partial<Record<ReagentId, number>>;
  effectSummary: string;
  /** Structural multiplier bonus when applied (fracturing_charge). */
  damageMultiplierBonus?: number;
  /** Conduction radius bonus in sim pixels (conductive_oil). */
  conductionRadiusBonusPx?: number;
  /** Duration extension in seconds (stabilizing_salve). */
  durationBonusSec?: number;
}

export const PREPARATION_RECIPES: Record<PreparationId, PreparationRecipe> = {
  fracturing_charge: {
    id: 'fracturing_charge',
    name: 'Fracturing Preparation',
    ingredients: { heartwood_resin: 1, cinder_ash: 1 },
    effectSummary: 'Adds +0.5× structural weakening to the next Embrittle or Fracture.',
    damageMultiplierBonus: 0.5,
  },
  conductive_oil: {
    id: 'conductive_oil',
    name: 'Conductive Preparation',
    ingredients: { copper_filings: 1, heartwood_resin: 1 },
    effectSummary: 'Extends controlled Iron conduction range from 260 px to 340 px.',
    conductionRadiusBonusPx: 80,
  },
  stabilizing_salve: {
    id: 'stabilizing_salve',
    name: 'Stabilizing Preparation',
    ingredients: { cinder_ash: 1, copper_filings: 1 },
    effectSummary: 'Extends temporary resonance/material state duration by +4.0 s.',
    durationBonusSec: 4.0,
  },
};

export interface CraftResult {
  status:
    | 'crafted'
    | 'cancelled'
    | 'rejected_duplicate'
    | 'rejected_missing_ingredients'
    | 'rejected_capacity_full'
    | 'rejected_unknown_recipe';
  recipeId: PreparationId;
  message: string;
}

export interface SalvageResult {
  status: 'recovered' | 'rejected_duplicate' | 'rejected_capacity_full';
  reagentId: ReagentId;
  added: number;
  message: string;
}

export interface SerializedAlchemyState {
  version: 1;
  reagents: Record<ReagentId, number>;
  preparations: Record<PreparationId, number>;
  claimedPickupIds: string[];
  appliedCraftIds: string[];
}

export class AlchemyEconomy {
  private readonly reagents: Record<ReagentId, number> = {
    heartwood_resin: 0,
    cinder_ash: 0,
    copper_filings: 0,
  };
  private readonly preparations: Record<PreparationId, number> = {
    fracturing_charge: 0,
    conductive_oil: 0,
    stabilizing_salve: 0,
  };
  private readonly claimedPickupIds = new Set<string>();
  private readonly appliedCraftIds = new Set<string>();

  public getReagentCount(id: ReagentId): number {
    return this.reagents[id];
  }

  public getPreparationCount(id: PreparationId): number {
    return this.preparations[id];
  }

  public getTotalReagents(): number {
    return (
      this.reagents.heartwood_resin +
      this.reagents.cinder_ash +
      this.reagents.copper_filings
    );
  }

  public getTotalPreparations(): number {
    return (
      this.preparations.fracturing_charge +
      this.preparations.conductive_oil +
      this.preparations.stabilizing_salve
    );
  }

  /**
   * Recovers salvage reagent from a world pickup strictly once.
   * Respects MAX_REAGENT_STACK capacity.
   */
  public recoverSalvage(pickupId: string, reagentId: ReagentId, qty = 1): SalvageResult {
    if (this.claimedPickupIds.has(pickupId)) {
      return {
        status: 'rejected_duplicate',
        reagentId,
        added: 0,
        message: `Pickup '${pickupId}' was already salvaged.`,
      };
    }
    const current = this.reagents[reagentId];
    if (current + qty > MAX_REAGENT_STACK) {
      return {
        status: 'rejected_capacity_full',
        reagentId,
        added: 0,
        message: `${reagentId} capacity full (${current}/${MAX_REAGENT_STACK}).`,
      };
    }
    this.claimedPickupIds.add(pickupId);
    this.reagents[reagentId] = current + qty;
    return {
      status: 'recovered',
      reagentId,
      added: qty,
      message: `Recovered ${qty}× ${reagentId} (${this.reagents[reagentId]}/${MAX_REAGENT_STACK}).`,
    };
  }

  public canCraft(recipeId: PreparationId): { ok: boolean; reason: string } {
    const recipe = PREPARATION_RECIPES[recipeId];
    if (!recipe) return { ok: false, reason: 'Unknown recipe.' };
    if (this.preparations[recipeId] >= MAX_PREPARATION_STACK) {
      return { ok: false, reason: `Capacity full (${this.preparations[recipeId]}/${MAX_PREPARATION_STACK}).` };
    }
    for (const [rid, needed] of Object.entries(recipe.ingredients) as Array<[ReagentId, number]>) {
      if (this.reagents[rid] < needed) {
        return { ok: false, reason: `Missing ${rid} (${this.reagents[rid]}/${needed}).` };
      }
    }
    return { ok: true, reason: 'Ready to craft.' };
  }

  /**
   * Crafts one deterministic preparation atomically.
   * Passing `cancelled = true` aborts cleanly with zero ingredient expenditure.
   */
  public craftPreparation(
    commandId: string,
    recipeId: PreparationId,
    cancelled = false
  ): CraftResult {
    if (cancelled) {
      return {
        status: 'cancelled',
        recipeId,
        message: 'Crafting cancelled — 0 ingredients spent.',
      };
    }
    const recipe = PREPARATION_RECIPES[recipeId];
    if (!recipe) {
      return {
        status: 'rejected_unknown_recipe',
        recipeId,
        message: `Unknown preparation recipe '${recipeId}'.`,
      };
    }
    if (this.appliedCraftIds.has(commandId)) {
      return {
        status: 'rejected_duplicate',
        recipeId,
        message: `Crafting command '${commandId}' already processed.`,
      };
    }
    if (this.preparations[recipeId] >= MAX_PREPARATION_STACK) {
      return {
        status: 'rejected_capacity_full',
        recipeId,
        message: `${recipe.name} capacity full (${this.preparations[recipeId]}/${MAX_PREPARATION_STACK}).`,
      };
    }
    for (const [rid, needed] of Object.entries(recipe.ingredients) as Array<[ReagentId, number]>) {
      if (this.reagents[rid] < needed) {
        return {
          status: 'rejected_missing_ingredients',
          recipeId,
          message: `Missing ${rid} (need ${needed}, have ${this.reagents[rid]}).`,
        };
      }
    }

    // Atomic deduction + grant
    for (const [rid, needed] of Object.entries(recipe.ingredients) as Array<[ReagentId, number]>) {
      this.reagents[rid] -= needed;
    }
    this.preparations[recipeId] += 1;
    this.appliedCraftIds.add(commandId);

    return {
      status: 'crafted',
      recipeId,
      message: `Prepared 1× ${recipe.name} (${this.preparations[recipeId]}/${MAX_PREPARATION_STACK}).`,
    };
  }

  /** Consumes 1 preparation charge strictly once when applying a boosted process. */
  public consumePreparation(id: PreparationId): boolean {
    if (this.preparations[id] <= 0) return false;
    this.preparations[id] -= 1;
    return true;
  }

  public serialize(): SerializedAlchemyState {
    return {
      version: 1,
      reagents: { ...this.reagents },
      preparations: { ...this.preparations },
      claimedPickupIds: Array.from(this.claimedPickupIds),
      appliedCraftIds: Array.from(this.appliedCraftIds),
    };
  }

  public restore(data: SerializedAlchemyState) {
    this.reagents.heartwood_resin = Math.max(0, Math.min(MAX_REAGENT_STACK, data.reagents.heartwood_resin));
    this.reagents.cinder_ash = Math.max(0, Math.min(MAX_REAGENT_STACK, data.reagents.cinder_ash));
    this.reagents.copper_filings = Math.max(0, Math.min(MAX_REAGENT_STACK, data.reagents.copper_filings));
    this.preparations.fracturing_charge = Math.max(0, Math.min(MAX_PREPARATION_STACK, data.preparations.fracturing_charge));
    this.preparations.conductive_oil = Math.max(0, Math.min(MAX_PREPARATION_STACK, data.preparations.conductive_oil));
    this.preparations.stabilizing_salve = Math.max(0, Math.min(MAX_PREPARATION_STACK, data.preparations.stabilizing_salve));
    this.claimedPickupIds.clear();
    for (const id of data.claimedPickupIds) this.claimedPickupIds.add(id);
    this.appliedCraftIds.clear();
    for (const id of data.appliedCraftIds) this.appliedCraftIds.add(id);
  }
}
