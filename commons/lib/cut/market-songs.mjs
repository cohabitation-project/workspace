// Cohabi Market songs in videos (Geoffrey, 2026-12-07: "definitely that the artists can turn it on, add music to Cohabi
// feed"). A label release's songs show in the editors' song list ONLY when the release says `"in_videos": true` in
// label/releases.json. Off by default: nobody's song goes under somebody else's video until its artist says yes.
// Every song carries a credit line ("Music: <song> by <artist>, from Cohabi Market") that goes on the finished video.
import path from "node:path";
import { releases as allReleases } from "../music.mjs";
import * as repo from "../repo.mjs";

const AUDIO = /\.(mp3|wav|ogg|m4a|flac)$/i;
const slug = (s) => String(s).replace(/[^A-Za-z0-9_-]+/g, "-").slice(0, 80);

/** The songs artists have allowed in videos: [{ id, title, artist, credit, path }]. `path` stays on the server. */
export function marketSongs({ releases = allReleases(), root = repo.ROOT } = {}) {
	const out = [];
	for (const r of releases) {
		if (r?.in_videos !== true) continue;
		(r.files || []).forEach((f, i) => {
			if (!f?.path || !AUDIO.test(f.path) || String(f.path).includes("..")) return;
			const title = String(f.label || path.basename(f.path)).slice(0, 120);
			const artist = String(r.artist || "a Cohabi artist").slice(0, 120);
			out.push({ id: `lbl_${slug(r.id)}_${i + 1}`, title, artist, release: r.title, credit: `Music: "${title}" by ${artist}, from Cohabi Market`, path: path.join(root, "label", f.path), url: `/label/files/${f.path}` });
		});
	}
	return out;
}

/** The shape makeCutDeps wants for labelTracks: get(id) -> { path } | null. */
export function marketSongTracks(opts) {
	return { get(id) { const s = marketSongs(opts).find((x) => x.id === id); return s ? { path: s.path } : null; } };
}
