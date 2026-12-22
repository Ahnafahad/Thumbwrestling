// First win pays enough to buy exactly one 100-coin item (150 coins), so purchase races have something to race for.
import { DEFAULT_CONFIG } from '@thumb-war/meta';
export const ECONOMY = structuredClone(DEFAULT_CONFIG);
ECONOMY.coins.firstWinOfDayBonus = 130;
