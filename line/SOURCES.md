# What the work line is built on, and why (Dec 26, 2026)
**The folder method:** Interpretable Context Methodology, Jake Van Clief and David McDermott (arXiv 2603.16021; MIT: github.com/RinDig/icm-architect). One folder, one job; a `CONTEXT.md` contract in each; shared rules apart from the work; a check at every boundary; under about 8,000 tokens for each step. The paper says its evidence is informal and only tried on Claude, so we test it ourselves. It assumes one agent walking the folders. We give each chair its own call, which is our change.

**Why a check after every chair:** arXiv 2608.14588 put 346 planted errors through four agents in a row. Checking only at the end let 58% through; checking at every handoff let 16% through. The first handoff caught the most. One study, on financial numbers.

**Why a person or strong model writes the chair files, and no more than three rule files each:** SkillsBench (arXiv 2602.12670). Written guides raised pass rates by about 16 points, small models with them could match bigger ones without, and guides that models wrote for themselves didn't help.

**Read, not copied or run:** video-editing-skill (MIT; the "agent decides, scripts cut" split, and cutting by sound rather than transcript times), ShortsFlow (MIT; YuNet face finding), OpenShorts (MIT, but `main.py` uses Ultralytics YOLO, which is AGPL or paid), MakeMyClip editor (MIT; exports to real editing programs), Kinocut (Apache 2.0).

**Used:** ffmpeg, sherpa-onnx (Apache 2.0), NVIDIA Parakeet TDT 0.6b v2 speech model (CC BY 4.0: credit NVIDIA). English only.

**Measured here, two CPU cores, a made-up talk with an AI voice:** 20 minutes of video heard in 173 s (2.5 GB of memory), edited in 281 s. The short version went from 44 s to 27 s, and listening back found no lost words. Not yet tried on a real person, music, or two speakers. Clips use a fixed crop; following a face isn't built.
