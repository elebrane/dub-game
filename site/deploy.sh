#!/usr/bin/env bash
# Отправляет собранный сайт на Джино по SFTP. Запускается из .github/workflows/deploy.yml.
# deploy.sh <папка сайта>; нужны JINO_HOST, JINO_PORT, JINO_USER, LFTP_PASSWORD, TARGETS, KNOWN_HOSTS.
# Ничего на сервере не удаляет. Папку friends/ (ролики и промокоды друзей) не трогает.
set -euo pipefail
site=$(cd "$1" && pwd)
if [ -e "$site/dublyash/friends" ]; then echo "В сборке не должно быть папки friends"; exit 1; fi
if find "$site" -name '.ht*' | grep -q .; then echo "В сборке не должно быть .htaccess"; exit 1; fi
cmds=$(mktemp); trap 'rm -f "$cmds"' EXIT
cat > "$cmds" <<LFTP
set cmd:fail-exit yes
set net:max-retries 3
set net:timeout 30
set sftp:auto-confirm no
set sftp:connect-program "ssh -a -x -o StrictHostKeyChecking=yes -o UserKnownHostsFile=$KNOWN_HOSTS -o PubkeyAuthentication=no"
set xfer:use-temp-file yes
open --env-password -u "$JINO_USER" -p $JINO_PORT sftp://$JINO_HOST
LFTP
for t in $TARGETS; do
  # Сначала файлы игры, потом страницы: открытая в этот момент игра не останется без нужных файлов.
  # Папка каждого адреса должна уже быть на Джино: cd на опечатке остановит отправку.
  cat >> "$cmds" <<LFTP
cd ~
cd "$t"
mirror -R --no-perms --transfer-all --exclude ^dublyash/friends/ --exclude \\.html\$ "$site" .
LFTP
  # Главная страница сайта последней.
  (cd "$site" && find . -mindepth 2 -name '*.html' | sort -r; echo ./index.html) | while read -r f; do echo "put -O \"$(dirname "$f")\" \"$site/$f\""; done >> "$cmds"
done
lftp -f "$cmds"
echo "Отправлено: $TARGETS"
