/**
 * The economy table the server pays out from. Every number is a [DESIGN] placeholder owned by
 * packages/meta/src/config.ts. player.ts validates it at start-up: a broken table stops the Worker.
 */
import { DEFAULT_CONFIG, type MetaConfig } from '@thumb-war/meta';

export const ECONOMY: MetaConfig = DEFAULT_CONFIG;
