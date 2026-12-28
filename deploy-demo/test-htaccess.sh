#!/usr/bin/env bash
# Local smoke test for deploy-demo/.htaccess with the system Apache (macOS /usr/sbin/httpd or any Apache 2.4
# with mod_rewrite + mod_headers). Mirrors Hostinger: public_html/.htaccess holds a catch-all rewrite (like
# WordPress) and the demo site lives in public_html/demo, the subdomain's document root.
set -euo pipefail
cd "$(dirname "$0")/.."
PORT=${PORT:-8091}
HTTPD=${HTTPD:-$(command -v httpd || command -v apache2)}
for d in "${MODS:-}" /usr/libexec/apache2 /opt/homebrew/lib/httpd/modules /usr/lib/apache2/modules /usr/lib64/httpd/modules; do
  [ -n "$d" ] && [ -f "$d/mod_rewrite.so" ] && MODS=$d && break
done
TMP=$(mktemp -d)
trap '"$HTTPD" -f "$TMP/httpd.conf" -k stop >/dev/null 2>&1 || true; rm -rf "$TMP"' EXIT

WWW="$TMP/public_html/demo"
mkdir -p "$WWW/.git" "$WWW/docs" "$WWW/.well-known/acme-challenge"
echo token > "$WWW/.well-known/acme-challenge/x"
printf 'RewriteEngine On\nRewriteRule ^ - [R=410,L]\n' > "$TMP/public_html/.htaccess"
cp -R index.html pages assets "$WWW/"
cp deploy-demo/.htaccess deploy-demo/404.html "$WWW/"
echo ok > "$WWW/.git/HEAD"; echo secret > "$WWW/docs/x.md"; echo x > "$WWW/README.md"; echo x > "$WWW/x.php"

cat > "$TMP/httpd.conf" <<EOF
ServerRoot "$TMP"
Listen 127.0.0.1:$PORT
PidFile "$TMP/httpd.pid"
ErrorLog "$TMP/error.log"
LogLevel warn
ServerName demo.biocityhealthcare.com
$(for m in mpm_prefork authz_core unixd mime dir rewrite headers deflate filter log_config setenvif; do
    echo "LoadModule ${m}_module $MODS/mod_${m}.so"; done)
TypesConfig /dev/null
AddType text/html .html
DocumentRoot "$WWW"
<Directory "$TMP/public_html">
  AllowOverride All
  Require all granted
</Directory>
EOF
"$HTTPD" -f "$TMP/httpd.conf" -t
"$HTTPD" -f "$TMP/httpd.conf" -k start
sleep 1

BASE="http://127.0.0.1:$PORT"
H=(-H "Host: demo.biocityhealthcare.com" -H "X-Forwarded-Proto: https")
fail=0; n=0
probe() { curl -s -o /dev/null -w '%{http_code} %{redirect_url}' "$@"; }
expect() { # name, expected "code location", curl args…
  local name=$1 want=$2; shift 2; local got; got=$(probe "$@")
  n=$((n+1)); if [ "$got" != "$want" ]; then fail=$((fail+1)); echo "✗ $name: got '$got', want '$want'"; fi
}

expect "home 200"            "200 " "${H[@]}" "$BASE/"
expect "catalog 200"         "200 " "${H[@]}" "$BASE/pages/catalog.html?pkg=34"
expect "catalog.json 200"    "200 " "${H[@]}" "$BASE/assets/data/catalog.json"
expect "http → https"        "301 https://demo.biocityhealthcare.com/pages/blog.html" -H "Host: demo.biocityhealthcare.com" "$BASE/pages/blog.html"
expect "acme stays on http"  "200 " -H "Host: demo.biocityhealthcare.com" "$BASE/.well-known/acme-challenge/x"
expect "apex /demo → sub"    "301 https://demo.biocityhealthcare.com/pages/blog.html" -H "Host: biocityhealthcare.com" "$BASE/pages/blog.html"
expect "unknown path 404"    "404 " "${H[@]}" "$BASE/no-such-page/"
expect ".git blocked"        "404 " "${H[@]}" "$BASE/.git/HEAD"
expect ".htaccess blocked"   "404 " "${H[@]}" "$BASE/.htaccess"
expect "docs blocked"        "404 " "${H[@]}" "$BASE/docs/x.md"
expect "README blocked"      "404 " "${H[@]}" "$BASE/README.md"
expect "php blocked"         "404 " "${H[@]}" "$BASE/x.php"
expect "leads-api absent"    "404 " "${H[@]}" "$BASE/leads-api/lead.php"

n=$((n+1)); curl -s "${H[@]}" "$BASE/no-such-page/" | grep -q "Page not found" || { fail=$((fail+1)); echo "✗ 404 body is not ours"; }
hdrs=$(curl -sI "${H[@]}" "$BASE/")
for h in "X-Robots-Tag: noindex, nofollow" "X-Content-Type-Options: nosniff" "X-Frame-Options: SAMEORIGIN" \
         "Referrer-Policy: strict-origin-when-cross-origin" "Content-Security-Policy: " "Cache-Control: no-cache"; do
  n=$((n+1)); grep -qi "^$h" <<<"$hdrs" || { fail=$((fail+1)); echo "✗ header '$h' missing on /"; }
done
n=$((n+1)); curl -sI "${H[@]}" "$BASE/assets/site.css" | grep -qi "^Cache-Control: public, max-age=604800" \
  || { fail=$((fail+1)); echo "✗ site.css cache header"; }
n=$((n+1)); curl -sI "${H[@]}" "$BASE/no-such-page/" | grep -qi "^X-Robots-Tag: noindex" \
  || { fail=$((fail+1)); echo "✗ 404 lacks X-Robots-Tag"; }

echo "$((n-fail))/$n checks passed"
[ "$fail" = 0 ]
