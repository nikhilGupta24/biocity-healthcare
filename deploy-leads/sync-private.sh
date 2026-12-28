#!/usr/bin/env bash
# Uploads the private part of the leads app (leads-api/src/, leads-api/bin/ except seed-demo.php,
# VERSION, CHANGELOG.md) over explicit FTPS to the FTP account chrooted to
# <home>/domains/biocityhealthcare.com/leads-api, then checks every remote file size matches the repo.
# Never deletes anything and never touches config.php, storage/ or tools/ on the server.
# Stealth marker: leads-api/STEALTH is uploaded to /STEALTH when it is in the repo; when it isn't,
# a remote /STEALTH is removed (the only file this script ever deletes).
#
# Env: LEADS_FTP_USER, LFTP_PASSWORD (read by lftp, never on the command line).
# Connects to ftp.hstgr.io, the name on Hostinger's certificate; it must resolve to the server IP
# (e.g. an /etc/hosts entry) because certificate verification stays on.
#
# Usage: deploy-leads/sync-private.sh [--dry-run]
#   --dry-run  transfers nothing; shows what mirror would upload and which remote files differ in size.
set -euo pipefail

dry=
[ "${1:-}" = --dry-run ] && dry=--dry-run
: "${LEADS_FTP_USER:?}" "${LFTP_PASSWORD:?}"
site=${LEADS_FTP_SITE:-ftp.hstgr.io}
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)/leads-api"

ftp() {
  { cat <<EOF
set cmd:fail-exit yes
set ftp:ssl-force true
set ftp:ssl-protect-data true
set ssl:verify-certificate true
set ftp:passive-mode true
set net:timeout 30
set net:max-retries 3
set xfer:use-temp-file yes
open --env-password -u "$LEADS_FTP_USER" "ftp://$site"
EOF
    cat; } | lftp
}

expected() {
  git ls-files -- src bin VERSION CHANGELOG.md STEALTH | grep -v '^bin/seed-demo\.php$' | while IFS= read -r f; do
    echo "/$f $(wc -c <"$f" | tr -d ' ')"
  done | sort
}

remote() {
  echo 'cls -l /src/ /bin/ /' | ftp | awk '$1 ~ /^-/ {print $NF, $4}' | sort
}

for f in VERSION CHANGELOG.md src/bootstrap.php; do
  [ -f "$f" ] || { echo "error: leads-api/$f missing" >&2; exit 1; }
done

ftp <<EOF
mirror -R $dry --no-perms --verbose=1 --exclude-glob '.*' src /src
mirror -R $dry --no-perms --verbose=1 --exclude-glob '.*' --exclude-glob seed-demo.php bin /bin
EOF

if [ -n "$dry" ]; then
  echo "Would upload: VERSION CHANGELOG.md"
else
  ftp <<'EOF'
put VERSION -o /VERSION
put CHANGELOG.md -o /CHANGELOG.md
EOF
fi

if [ -f STEALTH ]; then
  if [ -n "$dry" ]; then
    echo "stealth: ON — would upload /STEALTH"
  else
    echo 'put STEALTH -o /STEALTH' | ftp
    echo "stealth: ON — /STEALTH uploaded"
  fi
elif remote | grep -q '^/STEALTH '; then
  if [ -n "$dry" ]; then
    echo "stealth: OFF — would delete /STEALTH"
  else
    echo 'rm /STEALTH' | ftp
    if remote | grep -q '^/STEALTH '; then
      echo "error: /STEALTH still on the server after delete" >&2
      exit 1
    fi
    echo "stealth: OFF — /STEALTH deleted"
  fi
else
  echo "stealth: OFF — no /STEALTH on the server"
fi

diff=$(comm -23 <(expected) <(remote))
if [ -z "$diff" ]; then
  echo "Remote sizes match the repo ($(expected | wc -l | tr -d ' ') files)."
elif [ -n "$dry" ]; then
  echo "Missing on the server or different size (path size-in-repo):"
  echo "$diff"
else
  echo "error: missing on the server or different size after upload (path size-in-repo):" >&2
  echo "$diff" >&2
  exit 1
fi
