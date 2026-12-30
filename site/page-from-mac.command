#!/bin/bash
# Запасная выкладка страницы игры с Mac, когда GitHub Actions стоит. Меняет один файл: dublyash/index.html.
# Лежит в «Для Джино». Логин и пароль те же, что у «Отправить ролики.command» (связка ключей macOS).
set -u
cd "$(dirname "$0")" || exit 1
HOST=3c947919fef6.hosting.myjino.ru; TARGETS="partyv.ru $HOST"
end(){ echo; echo "$1"; [ -t 0 ] && read -n 1 -s -r -p "Нажмите любую клавишу"; echo; exit "$2"; }
[ -s логин.txt ] || { [ -t 0 ] || end "НУЖЕН_ВХОД: на этом Mac нет сохранённого логина." 2; read -r -p "Логин FTP-аккаунта на Джино: " u; [ -n "$u" ] || end "Логин не введён." 1; printf '%s' "$u" > логин.txt; }
LOGIN=$(cat логин.txt)
if ! security find-generic-password -s dub-jino -a "$LOGIN" >/dev/null 2>&1; then
  [ -t 0 ] || end "НУЖЕН_ВХОД: на этом Mac нет сохранённого пароля." 2
  echo "Введите пароль FTP-аккаунта два раза. Символы на экране не появляются."
  security add-generic-password -s dub-jino -a "$LOGIN" -w || end "Пароль не сохранён." 1
fi
T=$(mktemp -d) || exit 1; trap 'rm -rf "$T"' EXIT
git clone -q --depth 1 https://github.com/elebrane/dub-game "$T/repo" && node "$T/repo/site/build.mjs" "$T/repo" "$T/site" || end "Не собралось." 1
printf '#!/bin/bash\nexec security find-generic-password -s dub-jino -a "$DUB_LOGIN" -w\n' > "$T/ask"; chmod 700 "$T/ask"
cp "$T/repo/site/known_hosts" "$T/kh"
# Файл уходит под временным именем и встаёт на место целиком.
for t in $TARGETS; do echo "cd \"$t/dublyash\""; echo "put \"$T/site/dublyash/index.html\" index.html.new"; echo "rename index.html.new index.html"; echo "cd ../.."; done > "$T/batch"
export DUB_LOGIN="$LOGIN" SSH_ASKPASS="$T/ask" SSH_ASKPASS_REQUIRE=force DISPLAY="${DISPLAY:-:0}"
echo "Отправляю на Джино…"
if sftp -oBatchMode=no -oPubkeyAuthentication=no -oNumberOfPasswordPrompts=1 -oConnectTimeout=20 -oStrictHostKeyChecking=yes -oUserKnownHostsFile="$T/kh" -P 2222 -b "$T/batch" "$LOGIN@$HOST" > "$T/log" 2>&1; then end "Готово, страница игры на сайте." 0; fi
tail -5 "$T/log"; end "Не отправилось." 1
