// Prüfsummen aller Dateien in app-2.1/ (SHA-256). Wird vom Test „app-2.1 ist unverändert“ benutzt.
// Aufruf „node tests/hilfen/pruefsummen.js --schreiben“ nur, wenn app-2.1/ mit Freigabe bewusst geändert wurde.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const APP_DIR = path.resolve(here, '../../app-2.1');
export const LIST_FILE = path.resolve(here, '../app-2.1.sha256.json');

export function checksums(dir = APP_DIR) {
  const out = {};
  const walk = d => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name, 'en'))) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else out[path.relative(dir, full).split(path.sep).join('/')] = crypto.createHash('sha256').update(fs.readFileSync(full)).digest('hex');
    }
  };
  walk(dir);
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv.includes('--schreiben')) {
  fs.writeFileSync(LIST_FILE, JSON.stringify(checksums(), null, 2) + '\n');
  console.log('Prüfsummen geschrieben: ' + path.relative(process.cwd(), LIST_FILE));
}
