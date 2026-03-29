#!/usr/bin/env bash
set -euo pipefail

API="${API_URL:-http://localhost:3000}"
PHOTOS="${PHOTOS_DIR:-../../photos}"

echo "=== ReelForge API Test ==="
echo "API: $API"
echo "Photos: $PHOTOS"
echo ""

# -------------------------------------------------------
# 1. Health check
# -------------------------------------------------------
echo "--- 1. Health check ---"
curl -s "$API/api/health" | python3 -m json.tool
echo ""

# -------------------------------------------------------
# 2. Upload images with a prompt
# -------------------------------------------------------
echo "--- 2. Upload images + prompt ---"
RESPONSE=$(curl -s -X POST "$API/api/render" \
  -F "prompt=energetic product launch" \
  -F "files=@$PHOTOS/photo1.jpg" \
  -F "files=@$PHOTOS/photo2.jpg" \
  -F "files=@$PHOTOS/photo3.jpg")
echo "$RESPONSE" | python3 -m json.tool

JOB_ID=$(echo "$RESPONSE" | python3 -c "import sys,json; print(json.load(sys.stdin)['jobId'])")
echo "Job ID: $JOB_ID"
echo ""

# -------------------------------------------------------
# 3. Poll for status until done
# -------------------------------------------------------
echo "--- 3. Polling for status ---"
while true; do
  STATUS_JSON=$(curl -s "$API/api/render/$JOB_ID")
  STATUS=$(echo "$STATUS_JSON" | python3 -c "import sys,json; print(json.load(sys.stdin)['status'])")
  PROGRESS=$(echo "$STATUS_JSON" | python3 -c "import sys,json; d=json.load(sys.stdin); print(d.get('progress',''))" 2>/dev/null || echo "")

  if [ -n "$PROGRESS" ]; then
    echo "  Status: $STATUS  Progress: ${PROGRESS}%"
  else
    echo "  Status: $STATUS"
  fi

  if [ "$STATUS" = "completed" ] || [ "$STATUS" = "failed" ]; then
    echo ""
    echo "Final response:"
    echo "$STATUS_JSON" | python3 -m json.tool
    break
  fi
  sleep 2
done
echo ""

# -------------------------------------------------------
# 4. Download the video (if completed)
# -------------------------------------------------------
if [ "$STATUS" = "completed" ]; then
  echo "--- 4. Downloading video ---"
  OUTPUT="reelforge-output.mp4"
  curl -s -o "$OUTPUT" "$API/api/render/$JOB_ID/download"
  SIZE=$(wc -c < "$OUTPUT" | tr -d ' ')
  echo "Downloaded $OUTPUT ($SIZE bytes)"
  echo ""
fi

# -------------------------------------------------------
# 5. Delete the job
# -------------------------------------------------------
echo "--- 5. Cleanup: delete job ---"
curl -s -X DELETE "$API/api/render/$JOB_ID" | python3 -m json.tool
echo ""
echo "=== Done ==="
