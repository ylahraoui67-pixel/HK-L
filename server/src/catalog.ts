// Stable challenge IDs, read from the same web/course.js file the browser uses.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const file = fileURLToPath(new URL('../../web/course.js', import.meta.url));
const context = vm.createContext({});
vm.runInContext(readFileSync(file, 'utf8') + '\n;globalThis.__ids = course.map(c => c.id);', context, { filename: 'course.js', timeout: 1000 });
export const challengeIds: readonly string[] = Object.freeze([...(context as { __ids: string[] }).__ids]);
if (!challengeIds.length || new Set(challengeIds).size !== challengeIds.length)
  throw new Error('web/course.js must define unique lesson ids');
