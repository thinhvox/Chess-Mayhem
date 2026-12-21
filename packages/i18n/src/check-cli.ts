/** `npm run i18n:check` — fails (exit 1) if any locale has missing/empty/mismatched keys. */
import { checkDictionaries, dictionaries, flattenDictionary } from './index.js';

const issues = checkDictionaries(dictionaries);
if (issues.length > 0) {
  for (const i of issues) console.error(`[${i.locale}] ${i.key}: ${i.problem}`);
  console.error(`i18n check failed: ${issues.length} problem(s).`);
  process.exit(1);
}
const count = flattenDictionary(dictionaries.en).size;
console.log(`i18n check OK: ${Object.keys(dictionaries).length} locales, ${count} keys each.`);
