// node line/music/new-artist.mjs "Artist Name" country [folder to put it in]
// Makes a work folder for one artist, with their genre's formula already inside. Keep real artists' folders out of the public repo.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const here = import.meta.dirname;
export const genres = () => fs.readdirSync(path.join(here, 'genres'), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name);
export function newArtist(name, genre, into = process.cwd()) {
  const slug = String(name || '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (!slug) throw new Error('Give the artist a name.');
  if (!genres().includes(genre)) throw new Error(`No study for "${genre}" yet. There is: ${genres().join(', ')}. For a new genre, start with genres/README.md.`);
  const dir = path.join(into, slug); if (fs.existsSync(dir)) throw new Error(`${dir} is already there.`);
  fs.cpSync(path.join(here, 'artists', '_template'), dir, { recursive: true });
  const f = path.join(dir, '1-artist.md'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8').replace('{{ARTIST}}', () => name));
  fs.copyFileSync(path.join(here, 'genres', genre, 'formula.md'), path.join(dir, '2-genre.md'));
  fs.copyFileSync(path.join(here, 'video-styles.md'), path.join(dir, 'video-styles.md'));
  return dir;
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) { try { console.log('Made', newArtist(process.argv[2], process.argv[3], process.argv[4])); } catch (e) { console.error(e.message); process.exit(1); } }
