import type { Format, FormatId } from '../typen';
import { paceUp } from './paceUp';
import { klassisch } from './klassisch';
import { lastOneStanding } from './lastOneStanding';
import { schaetzlauf } from './schaetzlauf';
import { spendenlauf } from './spendenlauf';
import { stoppuhr } from './stoppuhr';

/** Alle Formate. Ein neues Format ist ein neuer Baustein in dieser Liste. */
export const FORMATE: Record<FormatId, Format> = {
  'pace-up': paceUp,
  klassisch,
  'last-one-standing': lastOneStanding,
  // Pace Race: derselbe Baustein mit kürzer werdendem Limit (limitSchritt > 0) und Start von Hand (autoStart aus)
  'pace-race': lastOneStanding,
  // Schätzlauf: misst wie das Classic Race über eine Strecke, wertet nach der Abweichung von der Prognose
  schaetzlauf,
  // Spendenlauf: zählt Runden wie das Classic Race mit fester Zeit, kennt aber keine Plätze
  spendenlauf,
  // Stoppuhr: misst wie das Classic Race, wertet nichts; jeder weitere Start ist ein neuer Durchgang
  stoppuhr
};
