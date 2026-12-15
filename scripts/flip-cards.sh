#!/usr/bin/env bash
# Cuts the card deck's pages into matching FRONT and BACK images, one pair per
# card, for "flip on hover" cards (Wix, or any site).
#
# Input: the deck exported from Canva at full size, either
#   - a PDF of all 38 pages, or
#   - a folder of the 38 page images (PNG/JPG), in page order.
# (Canva: Share > Download > PNG or PDF, all pages.)
#
# Each deck page holds the card FRONT on the left and its BACK (the text side)
# on the right. The deck's page order is fixed, so each page is mapped to a card
# below. Pages 37 and 38 are leftovers and are skipped.
#
# Usage:  scripts/flip-cards.sh <deck.pdf | pages-folder> <output-folder>
# Needs:  ImageMagick (convert) and, for PDFs, pdftoppm.

set -euo pipefail

IN="${1:?usage: flip-cards.sh <deck.pdf | pages-folder> <output-folder>}"
OUT="${2:?usage: flip-cards.sh <deck.pdf | pages-folder> <output-folder>}"
TARGET_W=928   # every card comes out exactly TARGET_W x TARGET_H, so a grid of
TARGET_H=1364  # them lines up (2x what a ~460px-wide card needs; deck ratio)
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

# page : group : slug : "Card name"
MAP=(
  "1:instruction:welcome:Instruction: Welcome"
  "2:instruction:whats-in-the-packet:Instruction: What is in the packet"
  "3:instruction:getting-started:Instruction: Getting started"
  "4:instruction:using-them-every-day:Instruction: Using them every day"
  "5:instruction:in-a-difficult-moment:Instruction: In a difficult moment"
  "6:instruction:things-to-remember:Instruction: Things to remember"
  "7:grownup:happy:Happy / Engaged"
  "8:child:happy:Happy / Engaged"
  "9:grownup:neutral:Neutral / Not interested"
  "10:grownup:angry:Angry / Annoyed"
  "11:child:angry:Angry / Annoyed"
  "12:grownup:confused:Confused / Unsure"
  "13:grownup:uncomfortable:Uncomfortable / Needs space"
  "14:child:uncomfortable:Uncomfortable / Needs space"
  "15:grownup:sad:Sad / Down"
  "16:child:sad:Sad / Down"
  "17:grownup:frustrated:Frustrated / Upset"
  "18:child:frustrated:Frustrated / Upset"
  "19:grownup:forgetting:Forgetting / Full brain"
  "20:child:forgetting:Forgetting / Full brain"
  "21:grownup:daydreaming:Daydreaming / Distracted"
  "22:grownup:outbursts:Outbursts / Meltdowns"
  "23:grownup:repeating-questions:Repeating questions / Processing"
  "24:grownup:talking-a-lot:Talking a lot / Chatty"
  "25:grownup:forgetful-daily:Forgetful daily / Memory gap"
  "26:child:forgetful-daily:Forgetful daily / Memory gap"
  "27:grownup:messy-space:Messy space / Untidy"
  "28:grownup:lagging:Lagging / Slow start"
  "29:grownup:missing-cues:Missing cues / Unaware"
  "30:grownup:noise-hurts:Noise hurts / Overwhelmed"
  "31:grownup:time-struggles:Time struggles / Overtasked"
  "32:child:time-struggles:Time struggles / Overtasked"
  "33:grownup:many-steps:Many steps / Overload"
  "34:child:many-steps:Many steps / Overload"
  "35:grownup:fast-thinking:Fast thinking / Jumping topics"
  "36:child:fast-thinking:Fast thinking / Jumping topics"
)

# --- 1. get the pages as images, in order -----------------------------------
mkdir -p "$WORK/pages"
if [[ -f "$IN" && "${IN,,}" == *.pdf ]]; then
  pdftoppm -png -scale-to-x 2360 -scale-to-y -1 "$IN" "$WORK/pages/p"
elif [[ -d "$IN" ]]; then
  i=0
  while IFS= read -r f; do
    i=$((i + 1)); cp "$f" "$WORK/pages/p-$(printf '%03d' "$i").${f##*.}"
  done < <(find "$IN" -maxdepth 1 -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.jpeg' \) | sort -V)
else
  echo "Input must be a PDF or a folder of page images: $IN" >&2; exit 1
fi
mapfile -t PAGES < <(find "$WORK/pages" -type f | sort -V)
echo "Found ${#PAGES[@]} pages."
if (( ${#PAGES[@]} < 36 )); then
  echo "Expected 38 pages (at least 36); found ${#PAGES[@]}. Is every page exported, in order?" >&2; exit 1
fi
(( ${#PAGES[@]} == 38 )) || echo "Warning: expected 38 pages, found ${#PAGES[@]}. Check the order." >&2

# --- 2. cut each page into a front and a back --------------------------------
mkdir -p "$OUT"/{grownup,child,instruction}
echo "group,slug,name,front,back" > "$OUT/manifest.csv"

for entry in "${MAP[@]}"; do
  IFS=: read -r page group slug name <<<"$entry"
  src="${PAGES[$((page - 1))]}"
  w=$(identify -format %w "$src"); h=$(identify -format %h "$src")
  # Left half = front, right half = back. Trim the white page margin; on the back
  # the card's grey outline is what trim finds. The bottom 6% of the page is
  # ignored: several pages (9, 24, 30-36) have stray marks below the card that
  # would otherwise stretch the crop and leave a white band under the card.
  ch_win=$(( h * 94 / 100 ))
  convert "$src" -crop "$((w / 2))x${ch_win}+0+0" +repage -fuzz 4% -trim +repage "$WORK/f.png"
  convert "$src" -crop "$((w / 2))x${ch_win}+$((w / 2))+0" +repage -fuzz 4% -trim +repage "$WORK/b.png"
  for side in f b; do  # a crop that is not card-shaped means a stray mark got in
    r=$(identify -format '%[fx:w/h*1000]' "$WORK/$side.png"); r=${r%.*}
    if (( r < 640 || r > 710 )); then
      echo "Page $page ($slug, $([[ $side == f ]] && echo front || echo back)): crop is not card-shaped (w/h=0.$r). Check this page." >&2; exit 1
    fi
  done
  # Both sides to exactly the same size, so they line up when flipped.
  cw=$(( $(identify -format %w "$WORK/f.png") < $(identify -format %w "$WORK/b.png") ? $(identify -format %w "$WORK/f.png") : $(identify -format %w "$WORK/b.png") ))
  ch=$(( $(identify -format %h "$WORK/f.png") < $(identify -format %h "$WORK/b.png") ? $(identify -format %h "$WORK/f.png") : $(identify -format %h "$WORK/b.png") ))
  if (( cw * 10 >= TARGET_W * 9 )); then            # full-size source (within 10%)
    tw=$TARGET_W; th=$TARGET_H                      # one fixed size for every card
  else
    tw=$cw; th=$ch                                  # small source: never upscale
  fi
  radius=$(( tw * 61 / 1000 ))                      # matches the deck's corner radius
  convert -size "${tw}x${th}" xc:black -fill white \
    -draw "roundrectangle 0,0 $((tw - 1)),$((th - 1)) ${radius},${radius}" "$WORK/mask.png"
  for side in f b; do
    label=$([[ $side == f ]] && echo front || echo back)
    convert "$WORK/$side.png" -gravity center -crop "${cw}x${ch}+0+0" +repage \
      -filter Lanczos -resize "${tw}x${th}!" "$WORK/mask.png" -alpha off \
      -compose CopyOpacity -composite -define png:compression-level=9 \
      "$OUT/$group/$slug-$label.png"
  done
  echo "$group,$slug,\"$name\",$group/$slug-front.png,$group/$slug-back.png" >> "$OUT/manifest.csv"
done

# --- 3. sanity report ---------------------------------------------------------
g=$(find "$OUT/grownup" -name '*-front.png' | wc -l)
c=$(find "$OUT/child" -name '*-front.png' | wc -l)
n=$(find "$OUT/instruction" -name '*-front.png' | wc -l)
echo "Done: $g grown-up cards, $c child cards, $n instruction cards (front + back each)."
echo "Output width: ${tw}px. Manifest: $OUT/manifest.csv"
(( g == 20 && c == 10 && n == 6 )) || { echo "Unexpected card counts; check the page order." >&2; exit 1; }
if (( tw < 600 )); then
  echo "NOTE: cards are only ${tw}px wide, so the text on the backs will be hard to read." >&2
  echo "      Re-export the deck from Canva at full size (pages are 2360 x 1640)." >&2
fi
