import { createProgress, type Inventory as BaseInventory } from '../../core/progress';
import { POWER_UNLOCK, POWERS, STARTING_POWERS, type PowerId } from './config';

/** Lo que se guarda del progreso en Bolitas (en este dispositivo). */
const progress = createProgress<PowerId>('bolitas', {
  ids: Object.keys(POWERS) as PowerId[],
  starting: STARTING_POWERS,
  unlock: POWER_UNLOCK,
});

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
