#!/bin/bash
set -euo pipefail

MACHINE_NAME="${MACHINE_NAME:-StudyLab}"
MACHINE_SLUG="${MACHINE_SLUG:-beacon}"
USER_CLUE_PATH="${USER_CLUE_PATH:-/var/www/html/backup.conf}"
USER_ARTIFACT="${USER_ARTIFACT:-USER_FLAG=STUDY{user_demo}}"
ROOT_CLUE_PATH="${ROOT_CLUE_PATH:-/etc/sudoers.d/maint}"
ROOT_ARTIFACT="${ROOT_ARTIFACT:-ROOT_FLAG=STUDY{root_demo}}"

echo "${MACHINE_SLUG}.lab.internal" > /etc/hostname

# Provision Stage 1 (User) educational audit artifact
mkdir -p "$(dirname "$USER_CLUE_PATH")"
printf '%s\n' "$USER_ARTIFACT" > "$USER_CLUE_PATH"
chmod 644 "$USER_CLUE_PATH"

# Provision Stage 2 (Root) educational audit artifact (readable via audit group / sudoers check)
mkdir -p "$(dirname "$ROOT_CLUE_PATH")"
printf '%s\n' "$ROOT_ARTIFACT" > "$ROOT_CLUE_PATH"
chmod 644 "$ROOT_CLUE_PATH"

# Create README for student
cat <<EOF > /home/student/README.txt
=== ${MACHINE_NAME} (${MACHINE_SLUG}.lab.internal) ===
SSH login: student / study1234
HTTP port: 80
This container is an isolated educational lab environment dedicated to your account.
EOF
chown -R student:student /home/student

# Minimal educational HTTP index
cat <<EOF > /var/www/html/index.html
<!doctype html>
<html>
  <head><meta charset="utf-8"><title>${MACHINE_NAME}</title></head>
  <body>
    <h1>${MACHINE_NAME} — STUDY CYBER ACADEMY Lab Target</h1>
    <p>Host: ${MACHINE_SLUG}.lab.internal</p>
  </body>
</html>
EOF

# Start lightweight HTTP server and SSH daemon
busybox httpd -p 80 -h /var/www/html
exec /usr/sbin/sshd -D -e
