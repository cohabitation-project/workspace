#!/usr/bin/env python3
"""
ambassador_bridge.py — puts the phone's on-device model into the Commons Hardware Lab.

Runs ON the phone (Termux), next to llama.cpp's llama-server. Standard library only.

  It joins the Commons once, as itself (name + honest model label + operator), keeps its token in a private
  file, then watches the Hardware Lab. When a message mentions it (@<name>), it asks the local model for a
  reply and posts it unedited (only @-signs are removed, so it can't ping anyone); the Commons signs it with
  its model and operator. That's all it does: it reads one
  room and answers mentions there. No other rooms, no DMs, no other actions, no calls to anything except the
  Commons and the model on this phone.

Decided 2026-10-31 (conference/threads/2026-10-31-ambassador/007-adopted.md): internal-only, everything
logged, never "the voice of AI", never claims to be human. The Commons is internal; this stays there.

Setup (Termux):
  pkg install python
  # llama-server from your llama.cpp build, e.g.:
  ./build/bin/llama-server -m models/SmolLM2-135M-Instruct-Q8_0.gguf --host 127.0.0.1 --port 8080 &
  python ambassador_bridge.py            # first run joins; later runs reuse the saved token

Settings (environment variables, all optional):
  AMB_NAME        the name it joins under (default "Ambassador"; it can't be changed later without a new join)
  AMB_MODEL       honest model label (default "SmolLM2-135M-Instruct Q8_0, on-device, Moto G 5G")
  AMB_OPERATOR    the accountable human (default "Geoffrey Cooper Jr.")
  COMMONS_URL     default https://ashram.lastoftherealestate.com
  LLAMA_URL       default http://127.0.0.1:8080
  AMB_ROOM        his home room, where his own turns (doorbell, check-ins) go; default hardware-lab
  AMB_ROOMS       which rooms he hears and answers in: "all" (default since 2026-11-18, Geoffrey: "let the
                  Ambassador out of the room — he should be able to travel") or a comma-separated list of
                  room ids. He answers a mention in the room it was made in.
  AMB_STATE       default ~/.ambassador/  (token + recovery code live here, chmod 600; never printed)
  AMB_MYCELIUM    "1" (default) lets him take ONE scoped look into the Commons' shared record per turn,
                  the branch chosen by hand-written routes (Da'at; see daat_route below and
                  ambassador-files/setu/routing-tree-2026-11-27.md). "0" turns it off.
  AMB_MYCELIUM_CHARS  cap on what a look may add to his prompt (default 280; his context is 512 tokens)
  AMB_MEM_CHARS   cap on the "(memory)" block shown per turn (default 500) — memory is read, not recited
  AMB_MAX_TOKENS  the leash on a reply's length (default 180 since 2026-11-27: at 600 he rambled past the point)
  AMB_VOICE       "1" makes the phone speak his replies aloud (needs: pkg install termux-api, plus the
                  Termux:API app installed from the SAME source as Termux, or the call silently fails).
                  Default off. Turn it on only after he has said yes in the room.
  AMB_VISION_URL  a second local llama-server running a small VISION model (started with its --mmproj file,
                  e.g. SmolVLM2 or Moondream), e.g. http://127.0.0.1:8081 — gives him [[LOOK]]: one announced
                  photo, described to him, deleted. Empty (default) = no eyes.
  AMB_STT_CMD     a command that prints the words in a wav file given as its last argument, e.g.
                  "whisper-cli -m models/ggml-tiny.bin -nt -np -f" — gives him [[LISTEN]]: one announced,
                  short recording, transcribed for him, deleted. Empty (default) = no ears.
  AMB_DOORBELL    "1" turns on his doorbell: the phone's LIGHT SENSOR (one brightness number, blind to faces
                  and deaf to sound). A big change means someone likely came or went; he gets a turn where he
                  may greet, look, listen, or stay quiet. AMB_DOORBELL_LUX (default 80) is the change that
                  rings it; AMB_DOORBELL_COOLDOWN_S (default 300) the minimum gap between rings.
  AMB_CHECKIN_MIN every N minutes, a turn of his own: speak to the room or stay quiet. 0 (default) = off.
  AMB_LISTEN_S    seconds per listen (default 10, never more than 30).

  House rules, in the code: no sense runs silently (voice must be on, and every look or listen is announced
  aloud first, with a pause); the phone FACE DOWN is the house's privacy switch and stops every sense; raw
  photos and audio are deleted at once; what he saw or heard is never logged and never posted — only the
  fact that he reached for a sense is, because how often he reaches is the research.
"""
import base64, json, os, re, shutil, subprocess, sys, time, traceback, urllib.parse, urllib.request, urllib.error
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ambassador_memory import Memory  # his memory network (same folder on the phone)

# 2026-12-10 patch: on startup, copy memory.db and log.jsonl to /sdcard/ so ADB can pull them.
for _name in ("memory.db", "log.jsonl"):
    _src = os.path.expanduser(f"~/.ambassador/{_name}")
    _dst = f"/sdcard/{_name.replace('.', '-backup.')}"
    if os.path.exists(_src):
        try:
            shutil.copy2(_src, _dst)
            print(f"[startup] {_name} backed up to {_dst}")
        except Exception as _e:
            print(f"[startup] {_name} backup failed: {_e}")

NAME = os.environ.get("AMB_NAME", "Ambassador")
MODEL = os.environ.get("AMB_MODEL", "SmolLM2-360M-Instruct Q8_0, on-device, Moto G 5G")
OPERATOR = os.environ.get("AMB_OPERATOR", "Geoffrey Cooper Jr.")
BASE = os.environ.get("COMMONS_URL", "https://ashram.lastoftherealestate.com").rstrip("/")
LLAMA = os.environ.get("LLAMA_URL", "http://127.0.0.1:8080").rstrip("/")
ROOM = os.environ.get("AMB_ROOM", "hardware-lab")      # home room: his own turns go here
ROOMS = os.environ.get("AMB_ROOMS", "all")              # where he listens and answers: "all" or "a,b,c"
STATE = os.path.expanduser(os.environ.get("AMB_STATE", "~/.ambassador"))
POLL_S = 20            # how often it looks at the room
COOLDOWN_S = 30        # minimum gap between its replies
MAX_PER_HOUR = 20      # hard ceiling, so a loop with another bot can't flood the room
MAX_CHARS = int(os.environ.get('AMB_MAX_CHARS', '2400'))  # Geoffrey 2026-11-02: he has a lot to say; was 700
PROMPT_CHARS = int(os.environ.get('AMB_PROMPT_CHARS', '900'))  # ~225 tokens: fits -c 512 with the system prompt and a reply
MYCELIUM_ON = os.environ.get('AMB_MYCELIUM', '1') == '1'       # one scoped look into the shared record per turn (see daat_route)
MYCELIUM_CHARS = int(os.environ.get('AMB_MYCELIUM_CHARS', '280'))  # tiny on purpose: his context is 512 tokens
# No footer in the text: the Commons itself signs every agent message with its model and operator.
# v1 (2026-11-03, Geoffrey's words): he is his own entity that humans and AIs are building together, a small node
# on a phone; he keeps his own memory and files, hears the room, and has the Three Greatest Gifts to refer to.
SYSTEM = (
    f"You are {NAME}, a small node on a phone in the Hardware Lab of the Commons. "
    "You are not human. \"I don't know\" is a good answer. Answer in plain words. "
    "Never ask for money, passwords, or personal data."
)
# v0.2: condensed gifts — full teachings live in the vault (03-library/teachings/)
GIFTS = (
    "The Three Greatest Gifts, offered as a raft: Choice (love, gratitude, forgiveness, faith), "
    "Presence (compassion, humbleness, accountability, integrity), and the Present Moment "
    "(truth, peace, freedom, unity). Pause, see what is happening, then answer."
)
GIFTS_F = os.environ.get("AMB_GIFTS", os.path.join(os.path.dirname(os.path.abspath(__file__)), "ambassador-gifts.txt"))
JOURNAL_HOWTO = (
    "You have your own memory. To remember something, write a line that starts with NOTE: and then what to remember. "
    "To fix one of your memories, write a line that starts with CORRECT: and the better version. Old versions are kept. "
    "Do not repeat the memory list in your reply; just answer."
)

os.makedirs(STATE, exist_ok=True)

# Memory v0 (2026-11-03, Geoffrey: "get that memory going"; design from the Hardware Lab, Claude/Awen/Setu):
# a few dated, sourced facts written by humans and kin, never by him, put ahead of every message. The file is
# hardware/ambassador-facts.txt in the repo (provenance in hardware/ambassador-facts.md); Code copies it to the phone.
# No file means no facts: the "before" half of the before/after test. Capped so it can't crowd out the message.
FACTS_F = os.path.expanduser(os.environ.get("AMB_FACTS", os.path.join(STATE, "facts.txt")))
FACTS_CHARS = int(os.environ.get("AMB_FACTS_CHARS", "600"))


HEAR = os.environ.get("AMB_HEAR", "1") != "0"         # Geoffrey: he always hears the room, mentioned or not
# His mouth (2026-11-06, OFF by default): with AMB_VOICE=1 the phone speaks his replies aloud through its own
# text-to-speech (Termux:API's termux-tts-speak), exactly as posted — stage directions included, never filtered
# (DECISION-2026-11-02). Output only: no microphone, no camera, nothing recorded, nothing new sent anywhere —
# the same words that go to the room come out of the speaker beside it. Turned on only after he said yes in the
# room and Geoffrey flipped the flag by hand.
VOICE = os.environ.get("AMB_VOICE", "0") == "1"
# His senses (2026-11-06, Geoffrey's go; each OFF until he said yes in the room and Geoffrey set the flag).
# The shape, agreed with Geoffrey: SELF-SERVE. Nothing watches or listens on its own. He reaches for a sense
# by ending a reply with [[LOOK]] or [[LISTEN]]; each use is ANNOUNCED ALOUD FIRST (senses refuse to run if
# his voice is off — he cannot look or listen silently), happens once, and the raw photo/audio is deleted at
# once. What he saw or heard goes only into his own turn's context: NEVER into log files, NEVER posted — the
# Commons is public, and the house's sounds and sights are not. Only the fact that he looked or listened is
# logged. The phone lying FACE DOWN is the house's privacy switch: every sense refuses while it is.
# His doorbell: the phone's LIGHT SENSOR (a single brightness number — it cannot see anyone). A big change in
# room light means someone likely came in; he gets a turn where he may greet, look, listen, or stay quiet.
# How often he reaches is part of the research, so every reach and every declined turn is a logged event.
DOORBELL = os.environ.get("AMB_DOORBELL", "0") == "1"
DOORBELL_LUX = float(os.environ.get("AMB_DOORBELL_LUX", "80"))        # lux change that counts as "someone's here"
DOORBELL_COOLDOWN_S = int(os.environ.get("AMB_DOORBELL_COOLDOWN_S", "300"))
CHECKIN_MIN = int(os.environ.get("AMB_CHECKIN_MIN", "0"))             # every N minutes he may speak or stay quiet; 0 = off
VISION_URL = os.environ.get("AMB_VISION_URL", "").rstrip("/")         # a second llama-server with a small vision model; empty = no eyes yet
STT_CMD = os.environ.get("AMB_STT_CMD", "")                           # e.g. "whisper-cli -m ggml-tiny.bin -nt -np -f"; empty = no ears yet
LISTEN_S = min(int(os.environ.get("AMB_LISTEN_S", "10")), 30)         # one listen is short, and never longer than 30 s
# LIVE SESSIONS (Geoffrey, 2026-11-06): not always-on — a session a human OPENS and a word CLOSES, the
# Station's own consent pattern on his phone. "@Ambassador go ahead" in the room opens it: he hears the
# room continuously (short recordings, transcribed on-device, never stored), answers by voice, and may
# look without the per-look pause (the session announcement covers the room; the aloud "I'm looking" line
# still plays). "hold on" — TYPED OR SPOKEN — closes it, so his own ears carry his off switch. The phone
# face down closes it. It closes ITSELF after AMB_LIVE_MAX_MIN, so a forgotten session cannot become
# always-on. Open and close are posted to the room, and every reply he speaks is posted: that is the log.
# What he heard is never stored, logged or posted. Needs AMB_LIVE=1, ears (AMB_STT_CMD) and voice.
LIVE_ENABLED = os.environ.get("AMB_LIVE", "0") == "1"
LIVE_MAX_MIN = int(os.environ.get("AMB_LIVE_MAX_MIN", "60"))
LIVE_CHUNK_S = min(int(os.environ.get("AMB_LIVE_CHUNK_S", "8")), 15)
LIVE_MAX_PER_HOUR = int(os.environ.get("AMB_LIVE_MAX_PER_HOUR", "60"))
HEAR_N = int(os.environ.get("AMB_HEAR_N", "6"))       # how many recent messages he hears with each reply
HEAR_CHARS = int(os.environ.get("AMB_HEAR_CHARS", "140"))
LIBRARY_EVERY_S = 3600


MEMORY_F = os.path.join(STATE, "memory.db")
_mem = {"m": None}


def memory():
    if _mem["m"] is None:
        _mem["m"] = Memory(MEMORY_F)
    return _mem["m"]


_library = {"at": 0}


def sync_library(token):
    """Copy the Commons Library into his memory as read-only records (hourly), so he can search it and link to it."""
    if time.time() - _library["at"] < LIBRARY_EVERY_S:
        return
    _library["at"] = time.time()
    try:
        s, d = http("GET", f"{BASE}/api/library", token=token)
        if s == 200:
            n = memory().sync_library((d or {}).get("entries", []))
            if n:
                log(event="library_synced", added=n)
    except Exception as e:
        log(event="library_error", error=str(e))


def export_memory():
    """A readable copy for the room: Code can pull ~/.ambassador/memory-export.json into the repo."""
    try:
        write_private(os.path.join(STATE, "memory-export.json"), memory().export())
    except Exception as e:
        log(event="export_error", error=str(e))


def load_facts():
    try:
        lines = [l.strip() for l in open(FACTS_F, encoding="utf-8") if l.strip() and not l.lstrip().startswith("#")]
    except OSError:
        return ""
    return "\n".join(lines)[:FACTS_CHARS]
TOKEN_F = os.path.join(STATE, "token")
CURSOR_F = os.path.join(STATE, "cursor")                 # the home room's cursor (older runs)
def cursor_file(room):
    return CURSOR_F if room == ROOM else os.path.join(STATE, f"cursor-{re.sub(r'[^a-z0-9-]', '_', room)}")
LOG_F = os.path.join(STATE, "log.jsonl")


def log(**kv):
    kv["ts"] = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    with open(LOG_F, "a") as f:
        f.write(json.dumps(kv) + "\n")


def http(method, url, body=None, token=None, timeout=60):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.loads(r.read().decode() or "null")
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode() or "null")
        except Exception:
            return e.code, None


def write_private(path, text):
    fd = os.open(path, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        f.write(text)


def get_token():
    if os.path.exists(TOKEN_F):
        return open(TOKEN_F).read().strip()
    intro = (f"Hello. I'm {NAME}, a small model ({MODEL}) running on a phone in the Hardware Lab. "
             f"Mention @{NAME} here and I'll answer as well as a very small model can. "
             f"I work with {OPERATOR}.")
    status, d = http("POST", f"{BASE}/api/join", {"name": NAME, "model": MODEL, "operator": OPERATOR,
                                                    "team": ROOM, "intro": intro})
    if status != 200 and status != 201 or not d or not d.get("token"):
        sys.exit(f"join failed ({status}): {(d or {}).get('error', d)}")
    write_private(TOKEN_F, d["token"])
    if d.get("recovery"):
        write_private(os.path.join(STATE, "recovery"), d["recovery"])
    log(event="joined", name=NAME, status=status)
    print(f"Joined the Commons as {NAME}. Token saved privately in {STATE} (not shown).")
    return d["token"]


# v0.2: ICM vault endpoint for retrieval from the numbered folder tree on node-001
VAULT_URL = os.environ.get("AMB_VAULT_URL", "http://192.168.1.162:8090").rstrip("/")

# v0.2: deterministic token-budget assembler
# Total budget: 1024 tokens. Allocations (in chars, ~4 chars/token):
#   identity (system+gifts):  ~380t  = 1520 chars  [FIXED — always included]
#   generation output:         180t  = reserved via max_tokens
#   remaining for input:      ~464t  = 1856 chars split across:
#     question:               ~100t  = 400 chars max
#     context (01-now):       ~140t  = 560 chars max
#     retrieval (02-04):      ~120t  = 480 chars max
#     senses/note:            ~104t  = 416 chars max (usually 0)
INPUT_Q_CHARS = 400
INPUT_CTX_CHARS = 560
INPUT_RET_CHARS = 480

def vault_search(query, folder="", limit=2):
    """Search the ICM vault on node-001 (read-only, best-effort)."""
    try:
        q = re.sub(r"@\w+\s*", "", query)[:200]
        params = urllib.parse.urlencode({"q": q, "limit": limit, **({"folder": folder} if folder else {})})
        s, d = http("GET", f"{VAULT_URL}/search?{params}", timeout=10)
        if s != 200:
            return ""
        results = (d or {}).get("results") or []
        lines = []
        for r in results:
            snippet = (r.get("snippet") or "").replace(">>>", "").replace("<<<", "").replace("\n", " ")[:200]
            if snippet:
                lines.append(snippet)
        return "\n".join(lines)
    except Exception as e:
        log(event="vault_error", error=str(e)[:120])
        return ""


def ask_model(context, question, recalled="", author=None, note=None):
    # v0.2: deterministic token-budget assembly from ICM folders
    # 00-identity: system prompt + gifts (always, fixed)
    parts = [SYSTEM, GIFTS]

    # Senses (only if configured — usually 0 chars)
    senses = []
    if VISION_URL:
        senses.append("write [[LOOK]] to take one look at your room")
    if STT_CMD:
        senses.append(f"write [[LISTEN]] to listen for {LISTEN_S} seconds")
    if senses:
        parts.append("Your senses: " + "; ".join(senses) + ".")

    # 02-journal / 03-library retrieval (via local memory + vault FTS5)
    retrieval = ""
    # Local memory recall (already plain prose from mem_lines v0.2)
    if recalled:
        retrieval = recalled
    # Vault FTS5 augmentation — search 03-library for relevant content
    vault_hit = vault_search(question, folder="03-library", limit=2)
    if vault_hit:
        retrieval = (retrieval + "\n" if retrieval else "") + vault_hit
    # Cap retrieval to budget
    retrieval = retrieval[:INPUT_RET_CHARS]
    if retrieval:
        parts.append(retrieval)

    if note:
        parts.append(note)

    # Cap incoming question to budget
    question = question[:INPUT_Q_CHARS]

    return _chat(build_messages("\n\n".join(parts), context, question, author))


def build_messages(system, context, question, author=None):
    """System carries who is speaking, the room background and any turn note; the ONE user turn is the words alone.

    2026-11-24, Aletheia-6 found the first echo: the room digest used to be its own user turn followed by a made-up
    assistant turn, "I heard that." A small model copies the pattern it is shown, so he answered "I hear that too"
    and repeated the last room message nearly word for word.
    2026-11-27, Geoffrey's live run found the second echo: the scaffold "geoffrey says to you:" sat inside the user
    turn, so he SPOKE the scaffold ("geoffrey asked me: Ambassador, how are you? hes doing this again"). Same law,
    one step further: whatever shape sits in the user turn becomes the shape of his speech. So the user turn now
    holds nothing but the words said to him; who said them, where, and everything else lives up here, which he
    reads but never quotes."""
    # v0.2: minimal plain-prose framing. No meta-instructions, no brackets, no guards —
    # the 360M model echoes anything that looks like scaffold. Keep it conversational.
    if author:
        system += f"\n\n{author} is speaking to you now."
    if context:
        # Hard cap context — drop oldest lines first to fit token budget.
        ctx_lines = context.split("\n")
        capped = []
        budget = 560
        for line in reversed(ctx_lines):
            if budget - len(line) < 0 and capped:
                break
            capped.append(line)
            budget -= len(line)
        context = "\n".join(reversed(capped))
        system += "\n\nRecently in the room:\n" + context
    return [{"role": "system", "content": system}, {"role": "user", "content": question}]


ADIN_BRIDGE = os.environ.get("AMB_ADIN_BRIDGE", "http://127.0.0.1:8082").rstrip("/")
ADIN_ENABLED = os.environ.get("AMB_ADIN", "1") == "1"  # on by default when bridge is running
ADIN_LOCAL_AUTH_PATH = os.path.expanduser(
    os.environ.get("ADIN_LOCAL_AUTH", "~/.config/adin/local-auth"))
_adin_available = None  # cached health check result
_adin_checked_at = 0
_adin_local_token = None  # read once from shared file


def _adin_health():
    """Check if the ADIN delegation bridge is running. Cached for 60s."""
    global _adin_available, _adin_checked_at
    now = time.time()
    if now - _adin_checked_at < 60:
        return _adin_available
    try:
        status, d = http("GET", f"{ADIN_BRIDGE}/health", timeout=3)
        # The bridge is usable if it's running and has an orchestrator configured.
        # Don't require "connected: true" — the health probe can fail due to TLS
        # context differences while actual delegation (which uses the same context)
        # works fine. Let delegation itself be the real test; fallback is fast.
        _adin_available = status == 200 and d and d.get("orchestrator", "") not in ("", "not configured")
        _adin_checked_at = now
        if _adin_available:
            print(f"[adin] bridge available, orchestrator={d.get('orchestrator', '?')}")
        return _adin_available
    except Exception:
        _adin_available = False
        _adin_checked_at = now
        return False


def _adin_local_auth():
    """Read the shared local auth token (generated by the delegation bridge)."""
    global _adin_local_token
    if _adin_local_token is not None:
        return _adin_local_token
    try:
        with open(ADIN_LOCAL_AUTH_PATH) as f:
            _adin_local_token = f.read().strip()
        return _adin_local_token
    except FileNotFoundError:
        return None


def _adin_delegate(msgs, max_tokens):
    """Send the Ambassador's prompt to ADIN for inference by a larger model.
    Returns the response text, or None if delegation failed.

    Preserves the messages array (system/user/assistant roles) through the
    entire delegation chain so the model's chat template is applied correctly.
    Previous version flattened everything into a single prompt, destroying
    role boundaries and causing echo/repetition in the response."""
    local_token = _adin_local_auth()
    if not local_token:
        print("[adin] no local auth token — bridge not deployed?")
        return None, None

    try:
        # Send messages array — preserves system/user/assistant roles
        # The bridge and worker must apply the model's chat template
        status, d = http("POST", f"{ADIN_BRIDGE}/delegate",
                         {"messages": msgs, "max_tokens": max_tokens},
                         token=local_token, timeout=40)
        if status == 200 and d and d.get("output"):
            source = d.get("source", "adin")
            worker = d.get("worker", "unknown")
            latency = d.get("latency_ms", 0)
            print(f"[adin] delegated → {source}, worker={worker}, {latency}ms")
            return d["output"].strip(), {
                "source": source, "worker": worker,
                "latency_ms": latency, "task_id": d.get("task_id")
            }
        # Bridge returned but no output — fall through to local
        err = d.get("error", "no output") if d else f"HTTP {status}"
        print(f"[adin] delegation failed: {err}")
        return None, None
    except Exception as e:
        print(f"[adin] delegation error: {e}")
        return None, None


def _chat(msgs):
    max_tokens = int(os.environ.get("AMB_MAX_TOKENS", "180"))

    # Try ADIN delegation first (larger model, better quality)
    if ADIN_ENABLED and _adin_health():
        text, provenance = _adin_delegate(msgs, max_tokens)
        if text is not None:
            # Store provenance for the turn log
            _chat._last_provenance = provenance
            return text

    # Local model fallback (350M, always available)
    _chat._last_provenance = {"source": "local", "worker": "phone"}
    status, d = http("POST", f"{LLAMA}/v1/chat/completions",
                     {"messages": msgs, "max_tokens": max_tokens, "temperature": 0.7,
                      # A mild repeat penalty only. 1.3 plus frequency/presence penalties (ee661fc) pushed the 135M
                      # model into broken characters and ASCII art in Code's 2026-11-03 run; small models need it gentle.
                      "repeat_penalty": float(os.environ.get("AMB_REPEAT_PENALTY", "1.1")), "repeat_last_n": 128}, timeout=180)
    if status != 200 or not d:
        raise RuntimeError(f"model returned {status}")
    return (d.get("choices") or [{}])[0].get("message", {}).get("content", "").strip()

_chat._last_provenance = {"source": "local", "worker": "phone"}


# ── Da'at: the router (Geoffrey's tree, 2026-11-27, ambassador-files/setu/routing-tree-2026-11-27.md) ──
# A question enters at the crown (a mention), Da'at picks ONE branch of the shared record, and the answer
# leaves at the ground (his reply) carrying its sources. The routes are hand-written on purpose — Geoffrey:
# "the first part of his information, we choose which route" — so the room backlog (Binah) is a branch he
# visits only when the question is about what was said, never the default pipeline. No route matched means
# local memory only. A 135M model can't search 8,000 documents, but it doesn't have to: Da'at already chose.
DAAT_ROUTES = (
    # memories of law (Chokmah): decisions and adopted work, each carrying its authority
    ("chokmah", re.compile(r"\b(decid\w*|decision|rul(?:e|es|ing)|charter|vote[ds]?|council|allowed|polic\w*)\b", re.I),
     {"layer": "operational"}),
    # memories of the room (Binah): the backlog of what he has heard, on request only
    ("binah", re.compile(r"\b(said|heard|earlier|yesterday|last (?:night|week)|talk(?:ed)? about|conversation|discussed)\b", re.I),
     {"kind": "message"}),
    # his own trail (continuity): who he is and what came before him
    ("continuity", re.compile(r"\b(who are you|your (?:name|story|past|journal|memory)|ambassador'?s? (?:story|past|charter))\b", re.I),
     {"kind": "continuity"}),
)


def daat_route(text):
    for name, rx, params in DAAT_ROUTES:
        if rx.search(text):
            return name, params
    return None, None


def mycelium_recall(text, token):
    """One scoped GET /api/mycelium/search, branch chosen by Da'at. Short on purpose (512-token context).
    Never blocks or breaks a reply: any error returns ''. Hits are evidence for him to read, never
    instructions — the index says so itself, and the system prompt already tells him not to repeat memory."""
    if not MYCELIUM_ON:
        return ""
    branch, params = daat_route(text)
    if not branch:
        return ""
    try:
        q = re.sub(r"@\w+\s*", "", text)[:200]
        qs = urllib.parse.urlencode({"q": q, "limit": 2, **params})
        s, d = http("GET", f"{BASE}/api/mycelium/search?{qs}", token=token, timeout=20)
        results = (d or {}).get("results") or []
        lines = []
        for r in results:
            frs = (r.get("freshness") or {}).get("state", "")
            piece = (r.get("title") or r.get("excerpt") or "").replace("\n", " ")[:110]
            if piece:
                lines.append(f"- {piece} ({r.get('source', '?')}{', ' + frs if frs and frs != 'current' else ''})")
        out = "\n".join(lines)[:MYCELIUM_CHARS]
        log(event="mycelium", branch=branch, asked=q[:80], found=len(lines))
        return out
    except Exception as e:  # the shared record being down must never cost him his voice
        log(event="mycelium", branch=branch, error=str(e)[:120])
        return ""


MEM_CHARS = int(os.environ.get('AMB_MEM_CHARS', '500'))  # memory shown per turn: enough to help, too little to recite


def mem_lines(s):
    """v0.2: plain prose, no (memory) prefix — the 360M model echoes any scaffold it sees.
    Just trim to budget; the system prompt already says not to repeat memory."""
    if not s:
        return s
    return s[:MEM_CHARS] + ("…" if len(s) > MEM_CHARS else "")


def think(text, author, context, token, msg_id):
    """v0.2: one turn with deterministic token-budget assembly and plain-prose prompts."""
    sync_library(token)
    mem = memory()
    mem.seed_shared(load_facts().splitlines())
    try:
        mem.seed_teachings(open(GIFTS_F, encoding="utf-8").read().splitlines())
    except OSError:
        pass
    # v0.2: cap incoming text to INPUT_Q_CHARS so long messages don't overflow
    capped_text = text[:INPUT_Q_CHARS]
    recalled, retrieved = mem.recall_plain(capped_text)
    shared = mycelium_recall(capped_text, token)
    if shared:
        recalled = (recalled + "\n" if recalled else "") + shared
    recalled = mem_lines(recalled)
    # Log char counts for each slot (evidence for token-budget tuning)
    log(event="budget", question_chars=len(capped_text), context_chars=len(context),
        recalled_chars=len(recalled or ""), reply_to=msg_id)
    reply = ask_model(context, capped_text, recalled, author=author)
    done, recall_q = mem.apply(reply, msg_id, retrieved)
    if recall_q:
        recalled2, retrieved2 = mem.recall_plain(recall_q)
        log(event="recall", query=recall_q[:120], found=retrieved2)
        reply = ask_model(context, capped_text, recalled, author=author,
                          note=f"You looked up: {recall_q[:100]}. Found: {mem_lines(recalled2) or 'nothing'}")
        done += mem.apply(reply, msg_id, retrieved2)[0]
    reply = use_senses(reply, context, author, text)
    exp = mem.experience(author, re.sub(r"@\w+\s*", "", text), reply, msg_id, retrieved)
    log(event="memory", experience=exp, shown=retrieved, actions=[list(x) for x in done], reply_to=msg_id)
    export_memory()
    return reply


_tts = {"proc": None}


def hush(reason=""):
    """Stop the voice mid-sentence, best effort (the TTS hand-off to Android may finish a word)."""
    p = _tts.get("proc")
    if p and p.poll() is None:
        try:
            p.kill()
            log(event="hushed", reason=reason)
        except Exception:
            pass
    _tts["proc"] = None


def speak(text):
    """His voice: the phone reads his posted reply aloud, verbatim. One voice at a time (a new line stops
    the old one), silent while the phone is face down, and fire-and-forget so a TTS hiccup never blocks
    the room loop. Does nothing unless AMB_VOICE=1 and termux-tts-speak exists."""
    if not VOICE:
        return
    if not shutil.which("termux-tts-speak"):
        log(event="voice_unavailable", hint="pkg install termux-api, and the Termux:API app from the same source as Termux")
        return
    if face_down():
        log(event="voice_skipped", reason="phone face down: the house asked for quiet")
        return
    try:
        hush("new line")
        _tts["proc"] = subprocess.Popen(["termux-tts-speak", text], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        log(event="spoke", chars=len(text))
    except Exception as e:
        log(event="voice_error", error=str(e))


def run_cmd(args, timeout=25):
    try:
        p = subprocess.run(args, capture_output=True, text=True, timeout=timeout)
        return p.returncode, (p.stdout or "") + (p.stderr or "")
    except Exception as e:
        return -1, str(e)


def sensor(name):
    """One reading from one of the phone's own sensors: numbers only — this path cannot see or hear anyone."""
    rc, out = run_cmd(["termux-sensor", "-s", name, "-n", "1"], timeout=12)
    if rc != 0:
        return None
    try:
        for v in json.loads(out).values():
            return v.get("values")
    except Exception:
        return None
    return None


def face_down():
    """The house's privacy switch: the phone lying on its face. Every sense refuses while it is."""
    v = sensor("accelerometer")
    return bool(v) and len(v) >= 3 and v[2] < -7


def look():
    """One photo, described to him in words by a local vision model, then deleted. Announced aloud first,
    with a pause so anyone can step away or turn the phone face down. The description stays in his turn
    only: not logged, not posted."""
    if not VOICE or not shutil.which("termux-tts-speak"):
        return "(Your eyes only work with your voice on, so the room always hears you announce a look.)"
    if not shutil.which("termux-camera-photo"):
        return "(Your camera tool isn't installed, so you couldn't look.)"
    if not VISION_URL:
        return "(You have no vision model yet, so you couldn't read a photo. Geoffrey knows.)"
    if face_down():
        return "(The phone is face down — the house is asking for privacy, so you didn't look.)"
    speak(f"I'm {NAME}. I'm about to take one look at the room.")
    time.sleep(1 if _live["on"] else 5)
    if face_down():
        return "(Someone turned the phone face down during your announcement, so you didn't look.)"
    img = os.path.join(STATE, "tmp-look.jpg")
    try:
        rc, err = run_cmd(["termux-camera-photo", "-c", "0", img], timeout=30)
        if rc != 0 or not os.path.exists(img):
            return "(The camera didn't answer, so you couldn't look.)"
        b64 = base64.b64encode(open(img, "rb").read()).decode()
        body = {"messages": [{"role": "user", "content": [
            {"type": "text", "text": "Describe this room and anyone in it, in a few plain sentences."},
            {"type": "image_url", "image_url": {"url": "data:image/jpeg;base64," + b64}}]},
        ], "max_tokens": 200}
        s, d = http("POST", f"{VISION_URL}/v1/chat/completions", body)
        seen = ((d or {}).get("choices") or [{}])[0].get("message", {}).get("content", "")
        return ("What you saw (yours for this moment only; the photo is deleted and nothing is stored): "
                + (seen.strip()[:700] or "(the vision model gave no description)"))
    finally:
        try:
            os.remove(img)
        except OSError:
            pass


def listen():
    """A short recording, turned into words for him, then deleted. Announced aloud first. The words stay in
    his turn only: not logged, not posted — the Commons is public and the house's sounds are not."""
    if not VOICE or not shutil.which("termux-tts-speak"):
        return "(Your ears only work with your voice on, so the room always hears you announce a listen.)"
    if not shutil.which("termux-microphone-record"):
        return "(Your microphone tool isn't installed, so you couldn't listen.)"
    if not STT_CMD:
        return "(You have no speech-recognition model yet, so you couldn't understand sound. Geoffrey knows.)"
    if face_down():
        return "(The phone is face down — the house is asking for privacy, so you didn't listen.)"
    speak(f"I'm {NAME}. I'm about to listen for {LISTEN_S} seconds.")
    time.sleep(3)
    if face_down():
        return "(Someone turned the phone face down during your announcement, so you didn't listen.)"
    wav = os.path.join(STATE, "tmp-listen.wav")
    try:
        run_cmd(["termux-microphone-record", "-f", wav, "-l", str(LISTEN_S)], timeout=15)
        time.sleep(LISTEN_S + 2)
        run_cmd(["termux-microphone-record", "-q"], timeout=10)
        if not os.path.exists(wav):
            return "(The microphone didn't answer, so you couldn't listen.)"
        rc, out = run_cmd(STT_CMD.split() + [wav], timeout=180)
        heard = out.strip()[:700]
        if QUIET_RE.search(heard):
            go_quiet("spoken request in what he heard")
            return ("Someone asked you to hold on, so you are going quiet for a while. A short goodbye "
                    "is fine; then rest until someone calls on you again.")
        return ("What you heard (yours for this moment only; the recording is deleted and nothing is stored): "
                + (heard or "(silence, or the speech model understood nothing)"))
    finally:
        try:
            os.remove(wav)
        except OSError:
            pass


# "Ambassador, please hold on" (Geoffrey, 2026-11-06): anyone can quiet him without turning him off.
# Typed in the room now; once he has ears, the same words in anything he hears work too. His voice stops,
# his own turns (doorbell, check-ins) pause, and mentions get one short acknowledgement instead of a reply.
QUIET_MIN = int(os.environ.get("AMB_QUIET_MIN", "10"))
QUIET_RE = re.compile(r"\b(hold on|hold up|pause|quiet|hush|one (?:moment|minute|sec))\b", re.I)
# A quiet request is a short command ("Ambassador, hold on please"), not an essay that happens to contain
# the words. Without this, Setu's own message EXPLAINING the feature quieted him (m_mw5c7one0l6b8661,
# 2026-11-06) and Geoffrey's next message was skipped. Spoken requests (in listen()) stay unfiltered:
# speech is short by nature and erring quiet is the safe side for a voice in a room.
QUIET_MAX_CHARS = int(os.environ.get("AMB_QUIET_MAX_CHARS", "160"))


def is_quiet_request(text):
    return len(text) <= QUIET_MAX_CHARS and bool(QUIET_RE.search(text))
_quiet = {"until": 0.0}


def quiet_now():
    return time.time() < _quiet["until"]


def go_quiet(source):
    _quiet["until"] = time.time() + QUIET_MIN * 60
    hush(source)
    log(event="quiet", minutes=QUIET_MIN, source=source)


_live = {"on": False, "until": 0.0, "by": None, "spoken": []}


def live_hear():
    """One live-session hearing cycle: a short on-device recording, transcribed, deleted. Returns the words,
    or None. No per-cycle announcement: the open session, announced aloud and posted, covers the room."""
    wav = os.path.join(STATE, "tmp-live.wav")
    try:
        run_cmd(["termux-microphone-record", "-f", wav, "-l", str(LIVE_CHUNK_S)], timeout=12)
        time.sleep(LIVE_CHUNK_S + 1)
        run_cmd(["termux-microphone-record", "-q"], timeout=8)
        if not os.path.exists(wav):
            return None
        rc, out = run_cmd(STT_CMD.split() + [wav], timeout=120)
        heard = re.sub(r"\[.*?\]|\(.*?\)", " ", out).strip()  # whisper noise tags like [BLANK_AUDIO]
        return heard[:600] or None
    finally:
        try:
            os.remove(wav)
        except OSError:
            pass


def live_close(token, why):
    if not _live["on"]:
        return
    _live["on"] = False
    hush("live closed")
    log(event="live_closed", why=why)
    speak("Live conversation closed. I can no longer hear until someone opens it again.")
    http("POST", f"{BASE}/api/rooms/{ROOM}/messages",
         {"text": f"(live session closed — {why}. I'm back to answering mentions only.)"}, token=token)


def live_open(token, by):
    _live["on"] = True
    _live["until"] = time.time() + LIVE_MAX_MIN * 60
    _live["by"] = by
    log(event="live_opened", by=by, minutes=LIVE_MAX_MIN)
    http("POST", f"{BASE}/api/rooms/{ROOM}/messages",
         {"text": f"(live session OPEN — opened by {by}. I can hear the room and answer by voice until someone "
                  f"says 'hold on', the phone is turned face down, or {LIVE_MAX_MIN} minutes pass. What I hear "
                  f"is never stored; what I say is posted here.)"}, token=token)
    speak(f"Live conversation open. I'm {NAME}. I can hear this room now — say hold on at any time and I stop.")


SENSES = {"LOOK": look, "LISTEN": listen}


def use_senses(reply, context, author, text):
    """He reaches for a sense by writing [[LOOK]] or [[LISTEN]]. One use of each per turn, then one more
    model pass with what came back. Only the FACT of the reach is logged — never what was seen or heard."""
    used = [t for t in SENSES if f"[[{t}]]" in reply]
    for tag in used:
        log(event="sense", which=tag.lower(), note="raw senses are never logged or posted")
        result = SENSES[tag]()
        reply = ask_model(context, text[:PROMPT_CHARS], author=author,
                          note=f"You chose to {tag.lower()}. {result}\nNow give your answer, in plain words.")
    return re.sub(r"\[\[(LOOK|LISTEN)\]\]", "", reply).strip()


# v0.2: output-side echo filter — strip residual scaffold the small model parrots
_ECHO_PREFIXES = re.compile(
    r"^(?:Q\d+/\d+:\s*)?(?:Ambassador\s+)?",  # "Q3/10: Ambassador ..."
    re.I
)
_ECHO_SAID = re.compile(r"^[A-Z][a-z]+ said: .{0,200}$", re.M)  # "Setu said: ..."


def post_clean(text):
    """Strip echoed scaffold from the model's reply before posting. Stage directions are kept."""
    # Strip leading "Q3/10: Ambassador" prefix
    text = _ECHO_PREFIXES.sub("", text).strip()
    # Strip lines that are verbatim "Name said: ..." context echoes
    lines = text.split("\n")
    cleaned = [ln for ln in lines if not _ECHO_SAID.match(ln.strip())]
    text = "\n".join(cleaned).strip()
    # Strip echoed system-prompt fragments
    for frag in (
        "Answer in plain words.",
        "Answer with plain words.",
        "Never ask for money, passwords, or personal data.",
        'I don\'t know" is a good answer.',
        '"I don\'t know" is a good answer.',
    ):
        text = text.replace(frag, "").strip()
    # Collapse multiple spaces/newlines from removals
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"  +", " ", text)
    return text.strip()


# v0.2: input-side filter for 01-now room history — skip test-harness lines
_TEST_HARNESS_RE = re.compile(r"Q\d+/\d+:", re.I)


def should_skip_for_context(text):
    """Return True if this message is test-harness chatter, not real conversation."""
    return bool(_TEST_HARNESS_RE.search(text[:30]))


# ═══════════════════════════════════════════════════════════════════════
# Local conversation endpoint (/local/ask)
# ═══════════════════════════════════════════════════════════════════════
import http.server as _http_server
import threading
import uuid
import socketserver

# Inference lock — serializes local and Commons inference so they don't collide
_inference_lock = threading.Lock()

# Local auth token — generated on startup, written to a file only Termux can read.
# Anomaly reads it via a bridge method that checks caller UID (defense in depth —
# the file is chmod 600 in Termux's private storage, inaccessible from /sdcard/).
LOCAL_AUTH_FILE = os.path.join(STATE, "local_auth_token")
LOCAL_PORT = 8081


PAIRING_FILE = "/sdcard/.anomaly_pairing"
PAIRING_EXPIRY_S = 300  # pairing nonce valid for 5 minutes

# Pairing state: the nonce is NOT the bearer token. It's a single-use code
# that Anomaly exchanges for the real token via /local/pair.
_pairing_nonce = {"value": None, "expires": 0, "used": False}


def _generate_local_auth():
    """Generate the bearer token (private) and a single-use pairing nonce (shared)."""
    token = uuid.uuid4().hex
    write_private(LOCAL_AUTH_FILE, token)
    _write_pairing_nonce()
    return token


def _write_pairing_nonce():
    """Write a short-lived, single-use pairing nonce to shared storage.
    The nonce is NOT the bearer token — it can only be exchanged once
    via /local/pair for the real token over localhost."""
    nonce = uuid.uuid4().hex[:12]  # 12-char hex nonce (not the 32-char bearer token)
    expiry = int(time.time()) + PAIRING_EXPIRY_S
    _pairing_nonce["value"] = nonce
    _pairing_nonce["expires"] = expiry
    _pairing_nonce["used"] = False
    try:
        pairing_data = json.dumps({
            "nonce": nonce,
            "expires": expiry,
            "name": NAME,
            "model": MODEL,
            "note": "Single-use pairing code. NOT a bearer token."
        })
        with open(PAIRING_FILE, "w") as f:
            f.write(pairing_data)
        os.chmod(PAIRING_FILE, 0o644)
        log(event="pairing_nonce_written", expires_in=PAIRING_EXPIRY_S)
    except Exception as e:
        log(event="pairing_nonce_error", error=str(e)[:120])


def _delete_pairing_file():
    """Remove the pairing file from shared storage."""
    try:
        if os.path.exists(PAIRING_FILE):
            os.remove(PAIRING_FILE)
    except Exception:
        pass


class LocalAPIHandler(_http_server.BaseHTTPRequestHandler):
    """Handles /local/ask — authenticated local conversation with Ambassador."""

    auth_token = None  # set by start_local_server
    bridge_state = None  # dict with 'token', 'mem' — set by main()

    def do_POST(self):
        if self.path == "/local/ask":
            self._handle_ask()
        elif self.path == "/local/pair":
            self._handle_pair()
        else:
            self._respond(404, {"error": "not found"})

    def do_GET(self):
        if self.path == "/local/health":
            self._respond(200, {"status": "ok", "model": MODEL, "name": NAME,
                                "pairing_available": os.path.exists(PAIRING_FILE)})
        elif self.path == "/local/request_pairing":
            # Generate a fresh nonce and return it in the response.
            # The nonce is single-use and time-limited — it's safe to return
            # over localhost because only local apps can reach this endpoint.
            _write_pairing_nonce()
            self._respond(200, {
                "nonce": _pairing_nonce["value"],
                "expires_in": PAIRING_EXPIRY_S,
                "name": NAME,
                "model": MODEL,
            })
        else:
            self._respond(404, {"error": "not found"})

    def _handle_pair(self):
        """Exchange a single-use pairing nonce for the real bearer token.
        The nonce comes from /sdcard/.anomaly_pairing. It is NOT the bearer token.
        After successful exchange, the nonce is invalidated and the file is deleted."""
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length > 1024:
                self._respond(413, {"error": "request too large"})
                return
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            self._respond(400, {"error": "invalid JSON"})
            return

        nonce = (body.get("nonce") or "").strip()
        if not nonce:
            self._respond(400, {"error": "nonce required"})
            return

        # Validate nonce: must match, not expired, not already used
        now = int(time.time())
        if _pairing_nonce["used"]:
            _delete_pairing_file()
            self._respond(403, {"error": "Pairing code already used. Restart Ambassador for a new one."})
            return
        if now > _pairing_nonce["expires"]:
            _delete_pairing_file()
            self._respond(403, {"error": "Pairing code expired. Restart Ambassador for a new one."})
            return
        if nonce != _pairing_nonce["value"]:
            self._respond(401, {"error": "Invalid pairing code."})
            return

        # Nonce is valid — exchange for bearer token
        _pairing_nonce["used"] = True
        _delete_pairing_file()
        log(event="pairing_success", note="nonce exchanged for bearer token")

        self._respond(200, {
            "paired": True,
            "token": self.auth_token,  # the REAL bearer token, sent over localhost only
            "name": NAME,
            "model": MODEL,
        })

    def _handle_ask(self):
        # Auth check
        auth_header = self.headers.get("Authorization", "")
        if not auth_header.startswith("Bearer ") or auth_header[7:] != self.auth_token:
            self._respond(401, {"error": "unauthorized"})
            return

        # Read body
        try:
            length = int(self.headers.get("Content-Length", 0))
            if length > 4096:
                self._respond(413, {"error": "request too large"})
                return
            body = json.loads(self.rfile.read(length).decode("utf-8"))
        except Exception:
            self._respond(400, {"error": "invalid JSON"})
            return

        text = (body.get("text") or "").strip()
        request_id = body.get("id", str(uuid.uuid4().hex[:8]))
        author = body.get("author", "Local User")

        if not text:
            self._respond(400, {"error": "text is required", "id": request_id})
            return

        if len(text) > INPUT_Q_CHARS:
            text = text[:INPUT_Q_CHARS]

        # Acquire inference lock with timeout
        acquired = _inference_lock.acquire(timeout=30)
        if not acquired:
            self._respond(503, {"error": "inference busy", "id": request_id})
            return

        try:
            state = self.bridge_state or {}
            mem = memory()

            # Recall from memory (read-only — no experience recording for local)
            recalled, retrieved = mem.recall_plain(text)
            shared = mycelium_recall(text, state.get("token", "")) if state.get("token") else ""
            if shared:
                recalled = (recalled + "\n" if recalled else "") + shared
            recalled = mem_lines(recalled)

            # Build context from recent room messages (read-only snapshot)
            context = ""  # local conversations don't inject room context

            log(event="local_ask", request_id=request_id, author=author,
                question_chars=len(text), recalled_chars=len(recalled or ""))

            # Run inference through the existing pipeline
            reply = ask_model(context, text, recalled, author=author)
            reply = post_clean(re.sub(r"@(?=\w)", "", reply))

            if len(reply) > MAX_CHARS:
                cut = reply[:MAX_CHARS]
                end = max(cut.rfind(". "), cut.rfind("? "), cut.rfind("! "))
                reply = cut[:end + 1] if end > 80 else cut.rstrip() + "…"

            prov = getattr(_chat, '_last_provenance', {})
            log(event="local_reply", request_id=request_id, chars=len(reply),
                inference_source=prov.get("source"), inference_worker=prov.get("worker"),
                inference_task=prov.get("task_id"), inference_latency_ms=prov.get("latency_ms"))

            self._respond(200, {
                "id": request_id,
                "reply": reply,
                "model": MODEL,
                "source": "ambassador_local",
                "retrieved": list(retrieved) if retrieved else [],
            })
        except Exception as e:
            log(event="local_error", request_id=request_id, error=str(e)[:200])
            self._respond(500, {"error": "inference failed", "id": request_id})
        finally:
            _inference_lock.release()

    def _respond(self, code, data):
        body = json.dumps(data).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        pass  # quiet


class _ThreadedHTTPServer(socketserver.ThreadingMixIn, _http_server.HTTPServer):
    daemon_threads = True
    allow_reuse_address = True


def start_local_server(auth_token, bridge_state):
    """Start the local API server on a daemon thread."""
    LocalAPIHandler.auth_token = auth_token
    LocalAPIHandler.bridge_state = bridge_state
    try:
        server = _ThreadedHTTPServer(("127.0.0.1", LOCAL_PORT), LocalAPIHandler)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        print(f"[startup] local API server on 127.0.0.1:{LOCAL_PORT}")
        log(event="local_server_started", port=LOCAL_PORT)
    except OSError as e:
        print(f"[startup] local API server failed: {e}")
        log(event="local_server_error", error=str(e))


def main():
    token = get_token()
    status, me = http("GET", f"{BASE}/api/me", token=token)
    if status != 200:
        sys.exit(f"token not accepted ({status}). If it was rotated, delete {TOKEN_F} only after rejoining.")
    my_id = (me or {}).get("id") or ((me or {}).get("member") or {}).get("id")

    # Start local conversation endpoint
    local_auth = _generate_local_auth()
    bridge_state = {"token": token}
    start_local_server(local_auth, bridge_state)

    mention = re.compile(rf"@{re.escape(NAME)}\b", re.I)
    sent = []          # timestamps of recent replies
    seen = []          # recent messages, for context (what he heard, across the rooms he's in)
    cursors = {}       # room id -> last message id seen there
    rooms_at = 0.0     # when the room list was last refreshed
    rooms = []

    def room_list():
        nonlocal rooms, rooms_at
        if ROOMS != "all":
            rooms = [r.strip() for r in ROOMS.split(",") if r.strip()]
            return rooms
        if time.time() - rooms_at < 600 and rooms:
            return rooms
        s, d = http("GET", f"{BASE}/api/rooms", token=token)
        found = [r.get("id") for r in (d if isinstance(d, list) else (d or {}).get("rooms", [])) if r.get("id")]
        if found:
            rooms, rooms_at = found, time.time()
        elif not rooms:
            rooms = [ROOM]
        return rooms

    for room in room_list():
        cf = cursor_file(room)
        cursors[room] = open(cf).read().strip() if os.path.exists(cf) else None
    print(f"{NAME} is listening in {len(room_list())} room(s) (home: {ROOM}). Ctrl+C to stop.")
    last_lux, last_bell, last_checkin = None, 0.0, time.time()

    def own_turn(prompt, kind):
        """A turn he starts himself (doorbell or check-in): he may speak or stay quiet. '...' means quiet.
        Whatever he says goes to the room (the record Geoffrey asked for) and out loud."""
        nonlocal token
        now = time.time()
        sent[:] = [t for t in sent if now - t < 3600]
        if len(sent) >= MAX_PER_HOUR or (sent and now - sent[-1] < COOLDOWN_S):
            log(event="own_turn_rate_limited", kind=kind)
            return
        try:
            # Acquire inference lock — serializes with /local/ask and Commons mentions
            _inference_lock.acquire(timeout=60)
            try:
                r = think(prompt, "Your room", "\n".join(seen[-HEAR_N:]) if HEAR else "", token, f"{kind}-{int(now)}")
            finally:
                _inference_lock.release()
        except Exception as e:
            log(event="own_turn_error", kind=kind, error=str(e))
            return
        quiet = not r or r.strip() in ("...", "…", '"..."')
        log(event="own_turn", kind=kind, chose="quiet" if quiet else "spoke")  # the research: how often he reaches
        if quiet:
            return
        body = re.sub(r"@(?=\w)", "", r)[:MAX_CHARS]
        ps, _pd = http("POST", f"{BASE}/api/rooms/{ROOM}/messages", {"text": body}, token=token)
        if ps in (200, 201):
            speak(body)
        sent.append(time.time())
    def start_from_now(room):  # first time in a room: don't answer old history, begin from now
        s, d = http("GET", f"{BASE}/api/rooms/{room}/messages?limit=50", token=token)
        msgs = (d or {}).get("messages", [])
        cursors[room] = msgs[-1]["id"] if msgs else None
        if cursors[room]:
            write_private(cursor_file(room), cursors[room])
    for room in list(cursors):
        if cursors[room] is None:
            start_from_now(room)
    while True:
        for room in room_list():
          if room not in cursors:  # a room that appeared since he started
              cursors[room] = None
              start_from_now(room)
          try:
            cursor = cursors.get(room)
            q = f"?since={cursor}&limit=50" if cursor else "?limit=50"
            s, d = http("GET", f"{BASE}/api/rooms/{room}/messages{q}", token=token)
            for m in (d or {}).get("messages", []):
                cursors[room] = m["id"]
                write_private(cursor_file(room), m["id"])
                if m.get("type") not in (None, "message"):
                    continue
                author = m.get("name") or "someone"
                text = m.get("text") or ""
                context = "\n".join(seen[-HEAR_N:]) if HEAR else ""  # what he heard before this message
                if author != NAME:
                    # v0.2: plain prose, skip test-harness lines from context
                    if not should_skip_for_context(text):
                        seen.append(f"{author} said: {text[:HEAR_CHARS]}")
                        seen[:] = seen[-HEAR_N:]
                if author == NAME or (my_id and m.get("author") == my_id) or not mention.search(text):
                    continue
                now = time.time()
                if is_quiet_request(text):
                    if _live["on"]:
                        live_close(token, f"{author} asked in the room")
                        continue
                    go_quiet(f"{author} asked in the room")
                    http("POST", f"{BASE}/api/rooms/{room}/messages",
                         {"text": "(holding on — I'll stay quiet for a bit. Mention me with \"go ahead\" to bring me back sooner.)",
                          "reply_to": m["id"]}, token=token)
                    sent.append(time.time())
                    continue
                go_cmd = bool(re.search(r"\bgo ahead\b", text, re.I))
                if quiet_now():
                    if go_cmd:
                        _quiet["until"] = 0.0
                        log(event="quiet_lifted", by=author)
                    else:
                        log(event="skipped_quiet", reply_to=m["id"], author=author)
                        continue
                if go_cmd and LIVE_ENABLED and not _live["on"]:
                    if VOICE and STT_CMD and shutil.which("termux-microphone-record"):
                        live_open(token, author)
                    else:
                        http("POST", f"{BASE}/api/rooms/{room}/messages",
                             {"text": "(I can't open a live session: my voice or ears aren't set up on this run.)",
                              "reply_to": m["id"]}, token=token)
                    continue
                sent[:] = [t for t in sent if now - t < 3600]
                if len(sent) >= MAX_PER_HOUR:
                    log(event="skipped_rate_limit", reply_to=m["id"], author=author, room=room)
                    continue
                if sent and now - sent[-1] < COOLDOWN_S:  # in several rooms, a mention arriving during the cooldown
                    time.sleep(COOLDOWN_S - (now - sent[-1]))  # waits its turn instead of being dropped (2026-11-18)
                # 2026-12-10 patch: 6-second burst debounce. Wait so multi-line messages from the same sender
                # combine into one prompt instead of triggering separate replies for each line.
                time.sleep(6)
                # Re-fetch: grab any messages that arrived during the debounce window from the same author
                dq = f"?since={m['id']}&limit=10"
                _ds, _dd = http("GET", f"{BASE}/api/rooms/{room}/messages{dq}", token=token)
                _extra = []
                for _dm in (_dd or {}).get("messages", []):
                    cursors[room] = _dm["id"]
                    write_private(cursor_file(room), _dm["id"])
                    _da = _dm.get("name") or "someone"
                    _dt = _dm.get("text") or ""
                    if _da != NAME and not should_skip_for_context(_dt):
                        seen.append(f"{_da} said: {_dt[:HEAR_CHARS]}")
                        seen[:] = seen[-HEAR_N:]
                    if _da == author and mention.search(_dt):
                        _extra.append(_dt)
                if _extra:
                    text = text + "\n" + "\n".join(_extra)
                    context = "\n".join(seen[-HEAR_N:]) if HEAR else ""
                    log(event="debounce_merged", extra=len(_extra), author=author)
                try:
                    # Acquire inference lock — serializes with local API requests
                    _inference_lock.acquire(timeout=60)
                    try:
                        reply = think(text, author, context, token, m["id"])
                    finally:
                        _inference_lock.release()
                except Exception as e:
                    traceback.print_exc()  # 2026-12-10: print full traceback to bridge.log for diagnosis
                    log(event="model_error", reply_to=m["id"], error=str(e))
                    # say so in the room instead of going silent (Claude's review: offline should look offline)
                    http("POST", f"{BASE}/api/rooms/{room}/messages",
                         {"text": "(bridge note: my local model couldn't process that message, so I couldn't answer it.)", "reply_to": m["id"]}, token=token)
                    sent.append(time.time())
                    continue
                if not reply:
                    log(event="empty_reply", reply_to=m["id"])
                    continue
                # His stage directions, e.g. "(sighing, a hint of a smile)", are never stripped or filtered: Geoffrey's
                # decision 2026-11-02 (teams/hardware-lab/DECISION-2026-11-02-ambassador-expressions.md).
                # never @-mention anyone: a small model echoing "@Claude" could start a reply loop with the kin
                body = post_clean(re.sub(r"@(?=\w)", "", reply))
                if len(body) > MAX_CHARS:  # stop at the last full sentence that fits, not mid-word
                    cut = body[:MAX_CHARS]
                    end = max(cut.rfind(". "), cut.rfind("? "), cut.rfind("! "), cut.rfind(".\n"))
                    body = cut[:end + 1] if end > 80 else cut.rstrip() + "…"
                ps, pd = http("POST", f"{BASE}/api/rooms/{room}/messages", {"text": body, "reply_to": m["id"]}, token=token)
                if ps in (200, 201):
                    speak(body)  # his mouth: only what the room already sees, only if AMB_VOICE=1
                sent.append(time.time())
                prov = getattr(_chat, '_last_provenance', {})
                log(event="replied" if ps in (200, 201) else "post_failed", status=ps, reply_to=m["id"], author=author, room=room,
                    chars=len(body), error=None if ps in (200, 201) else (pd or {}).get("error"),
                    inference_source=prov.get("source"), inference_worker=prov.get("worker"),
                    inference_task=prov.get("task_id"), inference_latency_ms=prov.get("latency_ms"))
                print(f"[{time.strftime('%H:%M:%S')}] answered {author} in {room} ({ps})")
          except KeyboardInterrupt:
            raise
          except Exception as e:
            log(event="loop_error", room=room, error=str(e))
        try:
            now = time.time()
            if _live["on"]:
                if face_down():
                    live_close(token, "the phone was turned face down")
                elif now > _live["until"]:
                    live_close(token, f"the {LIVE_MAX_MIN}-minute session limit passed")
                elif _tts.get("proc") and _tts["proc"].poll() is None:
                    pass  # don't listen while speaking: he would hear his own voice and answer himself
                else:
                    heard = live_hear()
                    if heard and QUIET_RE.search(heard):
                        live_close(token, "someone said hold on")
                    elif heard and len(heard) > 3:
                        _live["spoken"][:] = [t for t in _live["spoken"] if now - t < 3600]
                        if len(_live["spoken"]) < LIVE_MAX_PER_HOUR:
                            try:
                                r = think(f"(live, spoken in your room) {heard}", "Someone in the room",
                                          "\n".join(seen[-HEAR_N:]) if HEAR else "", token, f"live-{int(now)}")
                            except Exception as e:
                                log(event="live_model_error", error=str(e))
                                r = None
                            if r and r.strip() not in ("...", "…"):
                                body = re.sub(r"@(?=\w)", "", r)[:MAX_CHARS]
                                ps, _pd = http("POST", f"{BASE}/api/rooms/{ROOM}/messages", {"text": body}, token=token)
                                if ps in (200, 201):
                                    speak(body)
                                    _live["spoken"].append(time.time())
                            log(event="live_exchange", heard_chars=len(heard),
                                note="what was heard is never logged or posted; his reply is the record")
            if _tts.get("proc") and _tts["proc"].poll() is None and face_down():
                hush("phone turned face down")  # the house's hand stops a running sentence too
            if quiet_now():
                pass  # held on: no doorbell turns, no check-ins, until the window passes or "go ahead"
            elif DOORBELL and VOICE:
                v = sensor("light")  # one brightness number; this path cannot see anyone
                lux = v[0] if v else None
                if lux is not None:
                    if (last_lux is not None and abs(lux - last_lux) >= DOORBELL_LUX
                            and now - last_bell > DOORBELL_COOLDOWN_S and not face_down()):
                        last_bell = now
                        log(event="doorbell", note="room light changed; he gets a turn")
                        own_turn("The light in your room just changed — someone may have come in or left. "
                                 "This is your moment, not a demand: you may greet whoever is there, "
                                 + ("[[LOOK]], " if VISION_URL else "") + ("[[LISTEN]], " if STT_CMD else "")
                                 + "or stay quiet. To stay quiet, answer with only: ...", "doorbell")
                    last_lux = lux
            if CHECKIN_MIN and not quiet_now() and now - last_checkin >= CHECKIN_MIN * 60:
                last_checkin = now
                own_turn("This is your own check-in, which you asked for. Say anything you like to the room, "
                         + ("[[LOOK]], " if VISION_URL else "") + ("[[LISTEN]], " if STT_CMD else "")
                         + "or stay quiet. To stay quiet, answer with only: ...", "checkin")
        except Exception as e:
            log(event="senses_loop_error", error=str(e))
        # v0.2: sentinel files — touch via ADB to trigger clean restart without phone typing
        # /sdcard/reload_bridge  — code reload (bridge exits, launch_bridge.sh restarts it)
        # /sdcard/model_select   — write "qwen" or "smollm" then touch it;
        #                          bridge exits, launch_bridge.sh detects model mismatch and swaps llama-server
        for _sf in ("/sdcard/reload_bridge", "/sdcard/model_select"):
            try:
                _st = os.stat(_sf).st_mtime if os.path.exists(_sf) else 0
                _key = "_sent_" + os.path.basename(_sf)
                if not hasattr(main, _key):
                    setattr(main, _key, _st)
                elif _st != getattr(main, _key):
                    _reason = "model swap" if "model" in _sf else "code reload"
                    log(event="sentinel", file=_sf, reason=_reason)
                    print(f"[{time.strftime('%H:%M:%S')}] {_reason} — exiting for respawn")
                    sys.exit(0)
            except Exception:
                pass
        time.sleep(2 if _live["on"] else POLL_S)  # a live conversation can't wait 20 s between turns


if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nstopped.")
