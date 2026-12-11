#!/usr/bin/env bash
# Chờ server tự cập nhật (auto-deploy sau khi merge) tới đúng commit, đọc <địa chỉ>/version.json do deploy.sh ghi.
#   bash .claude/skills/phat-hanh-stg/scripts/cho-server.sh https://mcah.axalize.vn <commit>
# Thoát 0 khi khớp; 1 khi quá 20 phút (in commit server đang chạy). Server chưa có version.json (bản trước khi có
# tính năng này) thì báo và thoát 2: skill kiểm bằng tay (trang mở được, có thay đổi mới).
set -uo pipefail
BASE=${1:?địa chỉ server}
WANT=${2:?commit}
for i in $(seq 1 40); do
  BODY=$(curl -fsS --max-time 10 "$BASE/version.json" 2>/dev/null || true)
  GOT=$(printf '%s' "$BODY" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{process.stdout.write(JSON.parse(s).commit||"")}catch{}})')
  if [ -z "$GOT" ] && [ "$i" -ge 6 ]; then echo "$BASE chưa có version.json: kiểm tay"; exit 2; fi
  if [ -n "$GOT" ] && [ "${GOT:0:12}" = "${WANT:0:12}" ]; then echo "$BASE đang chạy ${WANT:0:8}"; exit 0; fi
  sleep 30
done
echo "$BASE sau 20 phút vẫn chạy ${GOT:0:8}, chưa phải ${WANT:0:8}: auto-deploy có thể lỗi"
exit 1
