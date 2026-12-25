#!/usr/bin/env bash
# Отправляет собранный сайт на Джино по SFTP. Запускается из .github/workflows/deploy.yml.
# deploy.sh <папка сайта>; нужны JINO_HOST, JINO_PORT, JINO_USER, JINO_PASSWORD, TARGETS, KNOWN_HOSTS.
# Ничего на сервере не удаляет. Папку friends/ (ролики и промокоды друзей) не трогает.
set -euo pipefail
site=$(cd "$1" && pwd)
if [ -e "$site/dublyash/friends" ]; then echo "В сборке не должно быть папки friends"; exit 1; fi
if find "$site" -name '.ht*' ! -path "$site/.htaccess" ! -path "$site/dublyash/.htaccess" | grep -q .; then echo "Лишний .htaccess в сборке: можно только в корне и в dublyash/"; exit 1; fi
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
printf '#!/bin/sh\nprintf "%%s\\n" "$JINO_PASSWORD"\n' > "$tmp/ask"; chmod 700 "$tmp/ask"
cd "$site"
# Сначала файлы игры, потом страницы, главная последней, перед ней .htaccess со ссылками на страницы ошибок: открытая в этот момент игра не останется без нужных файлов.
{ find . -type f ! -name '*.html' ! -path ./.htaccess | sort; find . -mindepth 2 -name '*.html' | sort -r; echo ./.htaccess; echo ./index.html; } > "$tmp/files"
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
sftp_run(){ timeout 240 sftp -v -4 -oServerAliveInterval=10 -oServerAliveCountMax=3 -oBatchMode=no -oPubkeyAuthentication=no -oNumberOfPasswordPrompts=1 -oConnectTimeout=15 \
  -oStrictHostKeyChecking=yes -oUserKnownHostsFile="$KNOWN_HOSTS" -P "$JINO_PORT" -b "$1" "$JINO_USER@$JINO_HOST" > "$2" 2>"$tmp/log"; }
# В корне сайта мог лежать чужой .htaccess (его пишет и панель Джино): такой не затираем, отправка останавливается.
n=0; for t in $TARGETS; do n=$((n+1)); printf 'cd "%s"\n-get .htaccess "%s"\nls -1a\ncd ..\n' "$t" "$tmp/root$n"; done > "$tmp/look"
send(){
  sftp_run "$tmp/look" "$tmp/list" || return 1
  local n=0 t
  for t in $TARGETS; do n=$((n+1))
    if [ -e "$tmp/root$n" ]; then grep -q 'elebrane/dub-game (site/root.htaccess)' "$tmp/root$n" || { echo "::error::В корне $t лежит чужой .htaccess, ничего не отправлено. Перенесите его строки в site/root.htaccess"; exit 1; }; fi
  done
  if [ "$(grep -cxE '(\./)?\.htaccess' "$tmp/list")" != "$(ls "$tmp" | grep -c '^root')" ]; then echo "::error::Не удалось прочитать .htaccess в корне сайта, ничего не отправлено"; exit 1; fi
  sftp_run "$tmp/batch" /dev/null
}
# С части машин GitHub Джино недоступен, повтор на той же машине не помогает: попытку на другой запускает retry.yml.
if send; then echo "Отправлено: $TARGETS"; exit 0; fi
grep -vE '^(debug1: (Reading|Will attempt|identity file|kex|SSH2_MSG|rekey|channel)|sftp>)' "$tmp/log" | tail -30
echo "Не отправлено"; exit 1
