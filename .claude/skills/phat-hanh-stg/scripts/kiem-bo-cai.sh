#!/usr/bin/env bash
# Kiểm bộ cài trên một server sau khi phát:
#   bash .claude/skills/phat-hanh-stg/scripts/kiem-bo-cai.sh https://mcah.axalize.vn beta 0.9.19
#   kênh: beta | stable; số phiên bản để trống thì chỉ in.
# Kiểm: latest.json ra đúng số, mọi bộ cài trong đó trả 200, releases.json giữ không quá 3 bản (ổ server không đầy dần).
set -euo pipefail
BASE=${1:?địa chỉ server}
CH=${2:?beta hoặc stable}
WANT=${3:-}
DIR="$BASE/download/files/"; [ "$CH" = beta ] && DIR="${DIR}beta/"
LATEST=$(curl -fsS --max-time 15 "${DIR}latest.json")
VER=$(printf '%s' "$LATEST" | node -p 'JSON.parse(require("fs").readFileSync(0)).version')
echo "$BASE kênh $CH: $VER"
[ -z "$WANT" ] || [ "$VER" = "$WANT" ] || { echo "Sai: mong $WANT"; exit 1; }
printf '%s' "$LATEST" | node -e 'const m=JSON.parse(require("fs").readFileSync(0));for(const f of Object.values(m.files))console.log(encodeURIComponent(f.name))' | while read -r f; do
  code=$(curl -sI -o /dev/null -w '%{http_code}' --max-time 15 "${DIR}$f")
  [ "$code" = 200 ] || { echo "Bộ cài $f trả $code"; exit 1; }
done
N=$(curl -fsS --max-time 15 "${DIR}releases.json" | node -p 'JSON.parse(require("fs").readFileSync(0)).releases.length')
echo "Đang giữ $N bản"
[ "$N" -le 3 ] || { echo "Giữ quá 3 bản: bước xoá bộ cài cũ trên server không chạy, ổ sẽ đầy dần"; exit 1; }
