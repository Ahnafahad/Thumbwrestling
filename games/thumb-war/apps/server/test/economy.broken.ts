// A table that pays for losing: validateConfig must stop the Worker from starting.
import { DEFAULT_CONFIG } from '@thumb-war/meta';
export const ECONOMY = structuredClone(DEFAULT_CONFIG);
ECONOMY.trophies.byFormat[1].loss = 12;
