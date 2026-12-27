// Cohabitation Market songs in videos (Geoffrey, 2026-12-07: "definitely that the artists can turn it on, add music to Cohabitation
// feed"). A label release's songs show in the editors' song list ONLY when the release says `"in_videos": true` in
// label/releases.json. Off by default: nobody's song goes under somebody else's video until its artist says yes.
// Every song carries a credit line ("Music: <song> by <artist>, from Cohabitation Market") that goes on the finished video.
import path from "node:path";
import { execFile } from "node:child_process";
import { releases as allReleases } from "../music.mjs";
import * as repo from "../repo.mjs";
import { videosAllowed } from "../labelperms.mjs";

const artistSlug = (name) => String(name || "").replace(/\(.*?\)/g, "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "artist"; // the same slug as the artist page

const AUDIO = /\.(mp3|wav|ogg|m4a|flac)$/i;
const slug = (s) => String(s).replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 80);

/** A song keeps its id when another one leaves the album: the number is the one its file starts with ("19-…mp3"), and its
 *  place in the list only when the file has none. A saved video finds its song by this id. */
const trackNo = (file, i) => Number(/^(\d{1,3})[-_. ]/.exec(path.basename(file))?.[1]) || i + 1;

/** The songs artists have allowed in videos: [{ id, title, artist, credit, path }]. `path` stays on the server. */
export function marketSongs({ releases = allReleases(), root = repo.ROOT } = {}) {
	const out = [];
	for (const r of releases) {
		if (!r || !videosAllowed(artistSlug(r.artist), r)) continue; // the artist's own switch on their page, else the release's in_videos
		(r.files || []).forEach((f, i) => {
			if (!f?.path || !AUDIO.test(f.path) || String(f.path).includes("..")) return;
			const title = String(f.label || path.basename(f.path)).slice(0, 120);
			const artist = String(r.artist || "a Cohabitation artist").slice(0, 120);
			const p = path.join(root, "label", f.path);
			out.push({ id: `lbl_${slug(r.id)}_${trackNo(f.path, i)}`, title, artist, release: r.title, credit: `Music: "${title}" by ${artist}, from Cohabitation Market`, path: p, url: `/label/files/${f.path}`,
				cover: r.art ? `/label/files/${r.art}` : null, seconds: lengthOf(p) });
		});
	}
	return out;
}

/** The shape makeCutDeps wants for labelTracks: get(id) -> { path } | null. */
export function marketSongTracks(opts) {
	return { get(id) { const s = marketSongs(opts).find((x) => x.id === id); return s ? { path: s.path } : null; } };
}

// Song lengths for the song list ("how long it is", 2026-12-07). ffprobe once per file, in the background; until it
// answers, the length is null and the page reads it from the song itself when previewed.
const LENGTHS = new Map(); const ASKED = new Set();
export function lengthOf(file) {
	if (LENGTHS.has(file)) return LENGTHS.get(file);
	if (!ASKED.has(file) && ASKED.size < 2000) {
		ASKED.add(file);
		execFile(process.env.FFPROBE || "ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { timeout: 15000 }, (err, out) => {
			const s = Number(String(out || "").trim()); if (!err && Number.isFinite(s) && s > 0) LENGTHS.set(file, Math.round(s));
		});
	}
	return null;
}
