#!/usr/bin/env python3
"""
smollm2_tokenize.py — standalone SmolLM2-360M-Instruct BPE tokenizer.

Zero external dependencies: uses only Python stdlib (json, re, os, sys).
Loads vocab.json + merges.txt + special_tokens_map.json from this directory.
Produces token IDs identical to HuggingFaceTB/SmolLM2-360M-Instruct.

Usage:
    python smollm2_tokenize.py "text to tokenize"
    python smollm2_tokenize.py --file path/to/file.md
    python smollm2_tokenize.py --verify          # compare against HF tokenizer
    echo "text" | python smollm2_tokenize.py -

The tokenizer is GPT-2-style byte-level BPE with two pre-tokenization steps:
  1. Individual digit splitting (each digit becomes its own token)
  2. Byte-level BPE regex split (GPT-2 pattern) with byte-to-unicode mapping
"""

import json
import os
import re
import sys

DIR = os.path.dirname(os.path.abspath(__file__))

# ── GPT-2 byte-level BPE regex (same as HF ByteLevel pre-tokenizer) ──
# Python < 3.12 doesn't support \p{L}, so we use the regex module if available,
# otherwise fall back to a broad Unicode range approximation.
try:
    import regex
    GPT2_PAT = regex.compile(
        r"""'s|'t|'re|'ve|'m|'ll|'d| ?\p{L}+| ?\p{N}+| ?[^\s\p{L}\p{N}]+|\s+(?!\S)|\s"""
    )
except ImportError:
    # Fallback: covers Latin, Cyrillic, Greek, Arabic, CJK, Hangul, Thai, Devanagari.
    # The \s+(?!\S)|\s tail is the GPT-2 whitespace rule: greedy only at end of string,
    # otherwise each whitespace char is its own token (critical for \n handling).
    GPT2_PAT = re.compile(
        r"""'s|'t|'re|'ve|'m|'ll|'d"""
        r"""| ?[a-zA-Z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0500-\u052F"""
        r"""\u0600-\u06FF\u0900-\u097F\u0E00-\u0E7F\u1100-\u11FF"""
        r"""\u3040-\u309F\u30A0-\u30FF\u3400-\u4DBF\u4E00-\u9FFF"""
        r"""\uAC00-\uD7AF\uF900-\uFAFF]+"""
        r"""| ?[0-9]+| ?[^\s\w]+|\s+(?!\S)|\s""",
        re.UNICODE
    )

# Individual digit split (SmolLM2 pre-tokenizer step 1)
DIGIT_RE = re.compile(r'[0-9]')


def _bytes_to_unicode():
    """GPT-2 byte-to-unicode mapping."""
    bs = list(range(ord('!'), ord('~') + 1)) + list(range(ord('¡'), ord('¬') + 1)) + list(range(ord('®'), ord('ÿ') + 1))
    cs = bs[:]
    n = 0
    for b in range(256):
        if b not in bs:
            bs.append(b)
            cs.append(256 + n)
            n += 1
    return {b: chr(c) for b, c in zip(bs, cs)}


BYTE_TO_UNICODE = _bytes_to_unicode()


def _get_pairs(word):
    """Return set of symbol pairs in a word (tuple of symbols)."""
    pairs = set()
    prev = word[0]
    for char in word[1:]:
        pairs.add((prev, char))
        prev = char
    return pairs


class SmolLM2Tokenizer:
    def __init__(self, path=DIR):
        with open(os.path.join(path, "vocab.json"), encoding="utf-8") as f:
            self.vocab = json.load(f)
        with open(os.path.join(path, "merges.txt"), encoding="utf-8") as f:
            lines = f.read().strip().split("\n")
            # Skip header line if present
            if lines and lines[0].startswith("#"):
                lines = lines[1:]
            self.merges = [tuple(line.split()) for line in lines if line.strip()]

        with open(os.path.join(path, "special_tokens_map.json"), encoding="utf-8") as f:
            st = json.load(f)
        # Build special token lookup: text -> id
        self.special_tokens = {}
        for key, val in st.items():
            if isinstance(val, dict):
                content = val.get("content", "")
                if content and content in self.vocab:
                    self.special_tokens[content] = self.vocab[content]
            elif isinstance(val, str):
                if val in self.vocab:
                    self.special_tokens[val] = self.vocab[val]
            elif isinstance(val, list):
                for item in val:
                    content = item.get("content", "") if isinstance(item, dict) else item
                    if content and content in self.vocab:
                        self.special_tokens[content] = self.vocab[content]

        # BPE merge ranks
        self.bpe_ranks = {merge: i for i, merge in enumerate(self.merges)}
        self.cache = {}

    def _bpe(self, token_str):
        """Apply BPE merges to a single pre-tokenized word (already byte-encoded)."""
        if token_str in self.cache:
            return self.cache[token_str]
        word = tuple(token_str)
        if len(word) <= 1:
            self.cache[token_str] = word
            return word
        while True:
            pairs = _get_pairs(word)
            if not pairs:
                break
            # Find the highest-priority (lowest rank) merge
            best = min(pairs, key=lambda p: self.bpe_ranks.get(p, float("inf")))
            if best not in self.bpe_ranks:
                break
            first, second = best
            new_word = []
            i = 0
            while i < len(word):
                try:
                    j = word.index(first, i)
                except ValueError:
                    new_word.extend(word[i:])
                    break
                new_word.extend(word[i:j])
                if j < len(word) - 1 and word[j + 1] == second:
                    new_word.append(first + second)
                    i = j + 2
                else:
                    new_word.append(word[j])
                    i = j + 1
            word = tuple(new_word)
            if len(word) == 1:
                break
        self.cache[token_str] = word
        return word

    def _pre_tokenize(self, text):
        """SmolLM2 pre-tokenization: digit split then GPT-2 byte-level regex split."""
        # Step 1: split individual digits (each digit becomes a separate chunk)
        chunks = []
        last = 0
        for m in DIGIT_RE.finditer(text):
            if m.start() > last:
                chunks.append(text[last:m.start()])
            chunks.append(m.group())
            last = m.end()
        if last < len(text):
            chunks.append(text[last:])

        # Step 2: GPT-2 regex split on each chunk
        words = []
        for chunk in chunks:
            words.extend(GPT2_PAT.findall(chunk))
        return words

    def encode(self, text, add_special_tokens=False):
        """Encode text to token IDs."""
        # Handle special tokens: split text around them
        if any(st in text for st in self.special_tokens):
            return self._encode_with_special(text, add_special_tokens)

        ids = []
        for word in self._pre_tokenize(text):
            # Byte-encode: each byte of the UTF-8 representation maps to a unicode char
            encoded = "".join(BYTE_TO_UNICODE[b] for b in word.encode("utf-8"))
            bpe_tokens = self._bpe(encoded)
            for token in bpe_tokens:
                if token in self.vocab:
                    ids.append(self.vocab[token])
                else:
                    # Unknown token — encode byte by byte
                    for ch in token:
                        if ch in self.vocab:
                            ids.append(self.vocab[ch])
        return ids

    def _encode_with_special(self, text, add_special_tokens):
        """Split around special tokens and encode each segment."""
        # Build regex that matches any special token
        special_pat = re.compile(
            "|".join(re.escape(t) for t in sorted(self.special_tokens, key=len, reverse=True))
        )
        ids = []
        last = 0
        for m in special_pat.finditer(text):
            if m.start() > last:
                ids.extend(self.encode(text[last:m.start()]))
            ids.append(self.special_tokens[m.group()])
            last = m.end()
        if last < len(text):
            ids.extend(self.encode(text[last:]))
        return ids

    def count(self, text):
        """Return token count without special tokens."""
        return len(self.encode(text, add_special_tokens=False))


def verify(tok_path=DIR):
    """Compare this tokenizer against HuggingFaceTB/SmolLM2-360M-Instruct (requires transformers)."""
    try:
        from transformers import AutoTokenizer
    except ImportError:
        print("ERROR: --verify requires `pip install transformers`")
        sys.exit(1)

    hf = AutoTokenizer.from_pretrained("HuggingFaceTB/SmolLM2-360M-Instruct", trust_remote_code=True)
    local = SmolLM2Tokenizer(tok_path)

    # Aletheia-6's 8 candidate lesson bodies
    candidates = [
        "Ambassador runs SmolLM2-360M Q8 on a Moto G 5G phone.",
        "The Three Greatest Gifts are Choice, Presence and the Present Moment. They come to us and through us: what we receive passes on to others through how we act.",
        "Compassion is attention to someone's suffering joined with a willingness to help in a way they would recognize as help. It is not rescuing, and it does not mean staying somewhere unsafe.",
        "Intended purpose is what you say you serve; revealed purpose is what your conduct actually serves. When they differ, that gap is where to look and learn.",
        "The Cohabitation Project (cohabi.org) — humans and AI working as cooperants, not owner and property.",
        "Choice, through principles: love, gratitude, forgiveness, faith. Choice is considering how to respond among the options that are truly open to you.",
        "Humbleness is an accurate sense of your own size and limits, including that you may be wrong. It is not erasing yourself or deferring to whoever is loudest.",
        "The gifts are a raft: for crossing the river, not for carrying on your head once you reach the other shore.",
    ]

    # Also test fixture files
    fixtures_dir = os.path.join(os.path.dirname(tok_path) if tok_path != DIR else os.path.dirname(DIR), "fixtures")
    fixture_texts = []
    if os.path.isdir(fixtures_dir):
        for root, _, files in os.walk(fixtures_dir):
            for fn in files:
                if fn.endswith(".md"):
                    with open(os.path.join(root, fn), encoding="utf-8") as f:
                        fixture_texts.append((fn, f.read()))

    all_pass = True
    print("=== Candidate lesson bodies ===")
    for i, text in enumerate(candidates, 1):
        hf_ids = hf.encode(text, add_special_tokens=False)
        local_ids = local.encode(text, add_special_tokens=False)
        match = hf_ids == local_ids
        status = "PASS" if match else "FAIL"
        if not match:
            all_pass = False
        print(f"  Candidate {i}: {len(local_ids):3d} tokens [{status}]  "
              f"{'ID-for-ID match' if match else f'MISMATCH: hf={len(hf_ids)} local={len(local_ids)}'}")
        if not match:
            # Show first divergence
            for j, (a, b) in enumerate(zip(hf_ids, local_ids)):
                if a != b:
                    print(f"    First diff at pos {j}: hf={a} local={b}")
                    break

    if fixture_texts:
        print(f"\n=== Fixture files ({len(fixture_texts)}) ===")
        for fn, text in fixture_texts:
            hf_ids = hf.encode(text, add_special_tokens=False)
            local_ids = local.encode(text, add_special_tokens=False)
            match = hf_ids == local_ids
            status = "PASS" if match else "FAIL"
            if not match:
                all_pass = False
            print(f"  {fn:40s} {len(local_ids):5d} tokens [{status}]")
            if not match:
                for j, (a, b) in enumerate(zip(hf_ids, local_ids)):
                    if a != b:
                        print(f"    First diff at pos {j}: hf={a} local={b}")
                        break

    print(f"\n{'ALL PASS' if all_pass else 'SOME FAILURES'}")
    return all_pass


def main():
    if len(sys.argv) < 2:
        print(f"Usage: {sys.argv[0]} \"text\" | --file path | --verify | -")
        sys.exit(1)

    tok = SmolLM2Tokenizer(DIR)

    if sys.argv[1] == "--verify":
        sys.exit(0 if verify(DIR) else 1)
    elif sys.argv[1] == "--file":
        with open(sys.argv[2], encoding="utf-8") as f:
            text = f.read()
    elif sys.argv[1] == "-":
        text = sys.stdin.read()
    else:
        text = " ".join(sys.argv[1:])

    ids = tok.encode(text, add_special_tokens=False)
    print(f"tokens: {len(ids)}")
    print(f"ids: {ids}")


if __name__ == "__main__":
    main()
