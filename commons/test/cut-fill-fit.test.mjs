// Cohabitation Cut: Fit / Fill (Geoffrey, 2026-11-25: the feed should feel like TikTok; a wide video was coming out with
// black bars because there was no "fill the frame" choice).
import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { editToTracks } from "../lib/cut/edit.mjs";
import { renderTimeline } from "../lib/cut/render-edit.mjs";
import { renderEditJob } from "../lib/cut/render-job.mjs";
import { buildEdit } from "../public/cut/cut.js";

const O = { durationSec: 10, width: 1080, height: 1920, videoSrc: "/srv/v.mp4" };
const base = () => ({ trimStart: 1, trimEnd: 4, coverSec: 2 });
const fcOf = (edit) => {
	let argv;
	renderTimeline({ tracks: editToTracks(edit, O), width: 1080, height: 1920, outPath: "/tmp/o.mp4", ffmpeg: "ffmpeg", run: (c, a) => { argv = a; return { status: 0, stdout: "", stderr: "" }; } });
	return argv[argv.indexOf("-filter_complex") + 1];
};

test("default is Fit: whole picture, padded (unchanged behaviour)", () => {
	const fc = fcOf(base());
	assert.match(fc, /force_original_aspect_ratio=decrease,pad=1080:1920/);
	assert.doesNotMatch(fc, /crop=/);
	assert.match(fcOf({ ...base(), fit: "fit" }), /pad=1080:1920/);
});

test("Fill crops to the frame: no pad, no bars", () => {
	const fc = fcOf({ ...base(), fit: "fill" });
	assert.match(fc, /force_original_aspect_ratio=increase,crop=1080:1920/);
	assert.doesNotMatch(fc, /pad=1080:1920/);
});

test("anything else is refused with a maker-facing message", () => {
	for (const bad of ["cover", "FILL", 1, true, {}]) assert.throws(() => editToTracks({ ...base(), fit: bad }, O), (e) => e.maker === true && /fit must be "fit" or "fill"/.test(e.message));
});

test("the page sends fit only when Fill is chosen, and refuses junk", () => {
	assert.equal(buildEdit({ ...base(), fit: "fit" }).fit, undefined);
	assert.equal(buildEdit({ ...base(), fit: "fill" }).fit, "fill");
	assert.equal(buildEdit(base()).fit, undefined);
	assert.throws(() => buildEdit({ ...base(), fit: "stretch" }), /Fit or Fill/);
});

const FFMPEG = process.env.FFMPEG || "ffmpeg";
const haveFfmpeg = spawnSync(FFMPEG, ["-version"], { encoding: "utf8" }).status === 0;
// Mean luma of a thin strip at the very top of the first frame: black bars read ~16, a picture reads far higher.
function topStripLuma(file, w, h) {
	const r = spawnSync(FFMPEG, ["-v", "error", "-i", file, "-frames:v", "1", "-vf", `crop=${w}:${Math.round(h * 0.05)}:0:0,format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 26 });
	assert.equal(r.status, 0, String(r.stderr));
	let sum = 0; for (const b of r.stdout) sum += b; return sum / r.stdout.length;
}

const sizeOf = (file) => { const m = /Video:.*?(\d{2,5})x(\d{2,5})/.exec(spawnSync(FFMPEG, ["-i", file], { encoding: "utf8" }).stderr); return m ? [Number(m[1]), Number(m[2])] : null; };

test("export frame: Fill makes a wide clip phone-shaped (9:16, never taller than the source's long side); Fit keeps its shape", () => {
	const dims = {};
	for (const fit of ["fit", "fill"]) {
		const dir = mkdtempSync(join(tmpdir(), "cut-frame-"));
		try {
			const v = join(dir, "v.mp4"); spawnSync("touch", [v]);
			let argv; renderEditJob({ edit: { ...base(), fit }, video: { path: v, durationSec: 10, width: 1280, height: 720 }, outDir: dir, ffmpeg: "ffmpeg", run: (c, a) => { argv = a; return { status: 0, stdout: "", stderr: "" }; } });
			const fc = argv[argv.indexOf("-filter_complex") + 1];
			dims[fit] = /(?:crop|pad)=(\d+):(\d+)/.exec(fc).slice(1).map(Number);
		} finally { rmSync(dir, { recursive: true, force: true }); }
	}
	assert.deepEqual(dims.fit, [1280, 720]);
	assert.deepEqual(dims.fill, [720, 1280]);
});

test("real ffmpeg: a wide clip exported with Fill is 9:16 and full of picture; with Fit it keeps 16:9", { skip: !haveFfmpeg && "no ffmpeg" }, () => {
	const dir = mkdtempSync(join(tmpdir(), "cut-fill-"));
	try {
		const v = join(dir, "wide.mp4");
		assert.equal(spawnSync(FFMPEG, ["-y", "-f", "lavfi", "-i", "color=c=white:s=640x360:r=30:d=3", "-f", "lavfi", "-i", "sine=f=440:d=3", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", "-shortest", v], { encoding: "utf8" }).status, 0);
		const got = {};
		for (const fit of ["fit", "fill"]) {
			const r = renderEditJob({ edit: { trimStart: 0, trimEnd: 2, coverSec: 1, fit }, video: { path: v, durationSec: 3, width: 640, height: 360 }, outDir: dir, ffmpeg: FFMPEG });
			assert.equal(r.ok, true);
			const [w, h] = sizeOf(r.outPath);
			got[fit] = { w, h, top: topStripLuma(r.outPath, w, h) };
		}
		assert.deepEqual([got.fit.w, got.fit.h], [640, 360]);
		assert.deepEqual([got.fill.w, got.fill.h], [360, 640]);
		assert.ok(got.fill.top > 200, `Fill should be picture to the edge, got luma ${got.fill.top}`);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
});
