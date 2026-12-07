import { createProgress, type Inventory as BaseInventory } from '../../core/progress';
import { POWER_UNLOCK, POWERS, STARTING_POWERS, type PowerId } from './config';

/** Lo que se guarda del progreso en Coches (en este dispositivo). */
const progress = createProgress<PowerId>('coches', {
  ids: Object.keys(POWERS) as PowerId[],
  starting: STARTING_POWERS,
  unlock: POWER_UNLOCK,
  // El VIP pasó a llamarse Grúa: se conservan los que había.
  migrate(saved) {
    if (saved.vip !== undefined && saved.grua === undefined) saved.grua = saved.vip;
    delete saved.vip;
  },
});

export type { LevelRecord } from '../../core/progress';
export type Inventory = BaseInventory<PowerId>;

export const {
  frontier,
  unlock,
  records,
  saveResult,
  powers,
  addPower,
  unlockedPowers,
  rewardAll,
  seen,
  markSeen,
  resetProgress,
} = progress;
