# App served from a path prefix (BASE_PATH, e.g. /mobile). @BASE_PATH@ is replaced at image build time.
location = / {
    return 302 @BASE_PATH@/;
}
location = @BASE_PATH@ {
    return 301 @BASE_PATH@/;
}
location = @BASE_PATH@/index.html {
    alias       /usr/share/nginx/html/index.html;
    include     /etc/nginx/mobile/security-headers.conf;
    add_header  Cache-Control  "no-cache";
}
location = @BASE_PATH@/manifest.webmanifest {
    alias         /usr/share/nginx/html/manifest.webmanifest;
    include       /etc/nginx/mobile/security-headers.conf;
    add_header    Cache-Control  "no-cache";
    default_type  application/manifest+json;
}
# The service worker script is fetched again on every launch; a stale copy would keep the previous app version
location = @BASE_PATH@/sw.js {
    alias       /usr/share/nginx/html/sw.js;
    include     /etc/nginx/mobile/security-headers.conf;
    add_header  Cache-Control  "no-cache";
}
location @BASE_PATH@/_expo/ {
    alias       /usr/share/nginx/html/_expo/;
    include     /etc/nginx/mobile/security-headers.conf;
    add_header  Cache-Control  "public, max-age=31536000, immutable";
    try_files   $uri =404;
}
location @BASE_PATH@/assets/ {
    alias       /usr/share/nginx/html/assets/;
    include     /etc/nginx/mobile/security-headers.conf;
    add_header  Cache-Control  "public, max-age=31536000, immutable";
    try_files   $uri =404;
}
location @BASE_PATH@/fonts/ {
    alias       /usr/share/nginx/html/fonts/;
    include     /etc/nginx/mobile/security-headers.conf;
    add_header  Cache-Control  "public, max-age=2592000";
    try_files   $uri =404;
}
location @BASE_PATH@/images/ {
    alias       /usr/share/nginx/html/images/;
    include     /etc/nginx/mobile/security-headers.conf;
    add_header  Cache-Control  "public, max-age=2592000";
    try_files   $uri =404;
}
# Single-page app: every unknown path under the prefix is a route of the app
location @BASE_PATH@/ {
    alias       /usr/share/nginx/html/;
    try_files   $uri $uri/ @BASE_PATH@/index.html;
}
