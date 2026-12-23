#!/usr/bin/env bash
# Отправляет собранный сайт на Джино по SFTP. Запускается из .github/workflows/deploy.yml.
# deploy.sh <папка сайта>; нужны JINO_HOST, JINO_PORT, JINO_USER, JINO_PASSWORD, TARGETS, KNOWN_HOSTS.
# Ничего на сервере не удаляет. Папку friends/ (ролики и промокоды друзей) не трогает.
set -euo pipefail
site=$(cd "$1" && pwd)
if [ -e "$site/dublyash/friends" ]; then echo "В сборке не должно быть папки friends"; exit 1; fi
if find "$site" -name '.ht*' | grep -q .; then echo "В сборке не должно быть .htaccess"; exit 1; fi
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
printf '#!/bin/sh\nprintf "%%s\\n" "$JINO_PASSWORD"\n' > "$tmp/ask"; chmod 700 "$tmp/ask"
cd "$site"
# Сначала файлы игры, потом страницы, главная последней: открытая в этот момент игра не останется без нужных файлов.
{ find . -type f ! -name '*.html' | sort; find . -mindepth 2 -name '*.html' | sort -r; echo ./index.html; } > "$tmp/files"
for t in $TARGETS; do
  # Папка каждого адреса должна уже быть на Джино: cd на опечатке остановит отправку.
  echo "cd \"$t\""
  find . -mindepth 1 -type d | sort | sed 's/.*/-mkdir "&"/'
  # Обрыв посреди отправки не должен портить сайт: сначала всё уходит под временными именами, потом разом встаёт на место.
  sed 's/.*/put "&" "&.new"/' "$tmp/files"
  sed 's/.*/rename "&.new" "&"/' "$tmp/files"
  echo "cd .."
done > "$tmp/batch"
export SSH_ASKPASS="$tmp/ask" SSH_ASKPASS_REQUIRE=force DISPLAY="${DISPLAY:-:0}" JINO_PASSWORD
send(){ timeout 240 sftp -v -4 -oServerAliveInterval=10 -oServerAliveCountMax=3 -oBatchMode=no -oPubkeyAuthentication=no -oNumberOfPasswordPrompts=1 -oConnectTimeout=30 \
  -oStrictHostKeyChecking=yes -oUserKnownHostsFile="$KNOWN_HOSTS" -P "$JINO_PORT" -b "$tmp/batch" "$JINO_USER@$JINO_HOST" > "$tmp/log" 2>&1; }
# Джино иногда не отвечает или замолкает посреди отправки. Повторяем только этот случай: неверный пароль или чужой ключ повтор не исправит.
for try in 1 2; do
  rc=0; send || rc=$?
  if [ $rc = 0 ]; then echo "Отправлено: $TARGETS"; exit 0; fi
  [ $rc = 124 ] || grep -qE 'Connection (timed out|refused|reset)|Network is unreachable|Timeout, server|Broken pipe' "$tmp/log" || break
  echo "Джино не отвечает, попытка $try"; [ "$try" = 2 ] || sleep "${RETRY_WAIT:-20}"
done
grep -vE '^(debug1: (Reading|Will attempt|identity file|kex|SSH2_MSG|rekey|channel)|sftp>)' "$tmp/log" | tail -30
echo "Не отправлено"; exit 1
