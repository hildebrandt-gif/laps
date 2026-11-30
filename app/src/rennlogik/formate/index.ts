import type { Format, FormatId } from '../typen';
import { paceUp } from './paceUp';
import { klassisch } from './klassisch';
import { lastOneStanding } from './lastOneStanding';

/** Alle Formate. Ein neues Format ist ein neuer Baustein in dieser Liste. */
export const FORMATE: Record<FormatId, Format> = {
  'pace-up': paceUp,
  klassisch,
  'last-one-standing': lastOneStanding
};
