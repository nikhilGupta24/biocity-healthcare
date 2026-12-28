#!/usr/bin/env bash
# Builds the public web root of web.biocityhealthcare.com (the leads API + dashboard) from the
# git-tracked files in leads-api/public/. The private code (src/, bin/, config.php, storage/) lives
# outside the web root on the server and is never part of this tree.
#
# Usage: deploy-leads/build-public.sh <output-dir>   (output dir must be missing or empty)
set -euo pipefail

out=${1:?usage: $0 <output-dir>}
repo=$(git -C "$(dirname "$0")" rev-parse --show-toplevel)
src=leads-api/public

if [ -e "$out" ] && [ -n "$(ls -A "$out")" ]; then
  echo "error: $out is not empty" >&2
  exit 1
fi
mkdir -p "$out"
out=$(cd "$out" && pwd)

files=$(git -C "$repo" ls-files -- "$src")
[ -n "$files" ] || { echo "error: no tracked files under $src" >&2; exit 1; }
while IFS= read -r f; do
  rel=${f#"$src"/}
  mkdir -p "$out/$(dirname "$rel")"
  cp -p "$repo/$f" "$out/$rel"
done <<<"$files"

cd "$out"
bad=$(find . \( -name config.php -o -name '*.env*' -o -name '.env*' -o -name '*.md' -o -name '*.sql' \
  -o -name '*.sqlite*' -o -name seed-demo.php -o -name .git \
  -o \( -type d \( -name storage -o -name src -o -name bin -o -name tools -o -name migrations \) \) \) -print)
if [ -n "$bad" ]; then
  echo "error: private files in the public build:" >&2
  echo "$bad" >&2
  exit 1
fi
for f in .htaccess _boot.php index.php lead.php health.php admin/.htaccess admin/index.php admin/login.php; do
  [ -f "$f" ] || { echo "error: missing $f" >&2; exit 1; }
done

echo "Built $(find . -type f | wc -l | tr -d ' ') files into $out"
