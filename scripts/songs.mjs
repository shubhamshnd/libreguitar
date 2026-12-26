// Puts every file in songs/ into songs/index.json, the list the app's song store reads. GitHub runs this when the folder changes.
import fs from 'node:fs';
import path from 'node:path';
const dir = path.resolve(import.meta.dirname, '../songs');
const list = fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort().map((f) => ({ id: f.slice(0, -4), text: fs.readFileSync(path.join(dir, f), 'utf8').replace(/\r/g, '') }));
fs.writeFileSync(path.join(dir, 'index.json'), JSON.stringify(list, null, 1) + '\n');
console.log(`${list.length} songs in the store`);
