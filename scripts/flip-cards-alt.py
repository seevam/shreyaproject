"""Builds flip-cards.csv: one row per flip card, with front and back alt text.

Usage (after scripts/flip-cards.sh canva <out>):
  python3 scripts/flip-cards-alt.py <out>/manifest.csv scripts/flip-cards-backs.json content/cards.ts <out>/flip-cards.csv

Inputs: the cutter's manifest.csv, flip-cards-backs.json (the back text of
each deck page, as read from the Canva deck), and content/cards.ts (the front-artwork descriptions used on the site).
Every back is checked against its card's subject so a mis-mapped page fails.
"""
import csv
import json
import re
import sys

manifest, backs_path, cards_ts, out_csv = sys.argv[1:5]
backs = json.load(open(backs_path, encoding="utf-8"))
ts = open(cards_ts, encoding="utf-8").read()

front_desc = {
    m.group(1): m.group(2)
    for m in re.finditer(r'slug: "([^"]+)",[\s\S]*?alt: "([^"]+)"', ts)
}
mascot = re.search(r'instructionCard = \{\s*src: "[^"]+",\s*alt: "([^"]+)"', ts).group(1)

# Page order of the manifest rows is the deck's page order (pages 1-36).
rows = list(csv.DictReader(open(manifest, encoding="utf-8")))
assert len(rows) == 36, len(rows)

HEADINGS = [
    "Explain:", "What to say / do:", "Practice:", "Did you know?", "Try this:",
    "What are The Signal Cards?", "Why do they exist?", "What they do?:", "What they do:",
    "Purple Dot Cards:", "Yellow Dot Cards:", "How to tell them apart?", "Step 1:", "Step 2:",
    "For the child:", "For the grown-up:", "Remember:", "When something is happening:",
    "What not to do:", "After the moment:", "A few gentle reminders:",
]


def clean(text):
    # The dots are drawn as emoji in the deck; in words for screen readers.
    for a, b in [
        ("🟣 Purple Dot Cards:", "Purple Dot Cards:"), ("🟡 Yellow Dot Cards:", "Yellow Dot Cards:"),
        ("🟣 means", "Purple means"), ("🟡 means", "Yellow means"),
        ("The 🟡 are", "The yellow cards are"), ("the 🟣 card", "the purple card"),
        ("🟣 cards", "purple cards"), ("🟡  cards", "yellow cards"), ("🟡 cards", "yellow cards"),
    ]:
        text = text.replace(a, b)
    assert "🟣" not in text and "🟡" not in text, text
    # Canva runs sections together ("right now.What to say / do:"): restore the gaps.
    for h in sorted(HEADINGS, key=len, reverse=True):
        text = re.sub(r"(?<=[^\s])" + re.escape(h), " " + h, text)
        text = re.sub(re.escape(h) + r"(?=\S)", h + " ", text)
    return re.sub(r"\s{2,}", " ", text).strip()


# One word or phrase each back must contain, proving it belongs to its card.
SUBJECT = {
    "welcome": "visual cue deck", "whats-in-the-packet": "two sets of cards",
    "getting-started": "Step 1", "using-them-every-day": "every day",
    "in-a-difficult-moment": "upset", "things-to-remember": "gentle reminders",
    "happy": "happy", "neutral": "neutral", "angry": "angry|upset or distressed",
    "confused": "confused", "uncomfortable": "uneasy", "sad": "sad", "frustrated": "stuck|frustrated",
    "forgetting": "brain", "daydreaming": "Daydreaming", "outbursts": "Outbursts",
    "repeating-questions": "same question", "talking-a-lot": "Talking a lot",
    "forgetful-daily": "daily tasks|Daily tasks", "messy-space": "messy|organized",
    "lagging": "hard for them to begin", "missing-cues": "faces, tone", "noise-hurts": "sounds",
    "time-struggles": "[Tt]ime", "many-steps": "steps", "fast-thinking": "one thought to another",
}
GROUP_WORDS = {
    "grownup": ("grown-up card (purple dot)", "Explain:"),
    "child": ("child's card (yellow dot)", "Did you know?"),
    "instruction": ("instruction card", None),
}

out = []
for page, r in enumerate(rows, start=1):
    group, slug, name = r["group"], r["slug"], r["name"]
    text = clean(backs[str(page)])
    assert re.search(SUBJECT[slug], text), f"page {page} ({slug}) back does not match: {text[:80]}"
    kind, must_start = GROUP_WORDS[group]
    if must_start:
        assert text.startswith(must_start), f"page {page}: a {group} back should start with {must_start}"
    label = name.replace("Instruction: ", "")
    if group == "instruction":
        front_alt = mascot.replace("An instruction card.", "Front of an instruction card.", 1)
        back_short = f"Back of the instruction card \"{label}\". Its full text is in the next column."
        back_alt = f"Instruction card \"{label}\": {text}"
    else:
        front_alt = f"{front_desc[slug]} {'Purple dot: grown-up card.' if group == 'grownup' else "Yellow dot: child's card."}"
        back_short = f"Back of the {label} {kind}. Its full text is in the next column."
        back_alt = f"Back of the {label} {kind}. {text}"
    out.append({
        "order": page,
        "group": {"grownup": "For grown-ups", "child": "For children", "instruction": "Instruction cards"}[group],
        "card": label,
        "front image": r["front"],
        "back image": r["back"],
        "front alt text": front_alt,
        "back alt text (full, best for accessibility)": back_alt,
        "back alt text (short, if Wix cuts the full one)": back_short,
    })

with open(out_csv, "w", newline="", encoding="utf-8-sig") as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys()))
    w.writeheader()
    w.writerows(out)
longest = max(len(o["back alt text (full, best for accessibility)"]) for o in out)
print(f"{len(out)} cards written; every back matched its card. Longest full back alt: {longest} characters.")
