<?php
// Запасная связь комнаты «Дубляшь!»: почтовые ящики для тех, у кого прямое соединение (WebRTC) не строится. Вторая половина в контент/_сеть/rele.js.
// У комнаты ящик хозяина и по ящику на игрока. Письма лежат файлами, пока их не заберут, и стираются вместе с комнатой: когда хозяин её закрыл, а если пропал, при следующем обращении через три минуты.
// Без PHP на хостинге сервер отдаёт этот текст как есть: игра видит, что ответ не начинается с RL1, и живёт без запасной связи.
const IDLE = 180;            // секунд тишины, после которых комната стирается
const LETTER = 2200000;      // байт в одном письме
const BOX = 40000000;        // байт в одном ящике
const ROOMS = 130;           // кодов в игре 116
const GUESTS = 60;
const GIVE = 1600000;        // байт в одном ответе
header('Access-Control-Allow-Origin: *'); // игру открывают и файлом с диска
header('Cache-Control: no-store');
header('Content-Type: application/octet-stream');
header('X-Content-Type-Options: nosniff');
ini_set('display_errors', '0');
function out(string $s): void { echo 'RL1', $s; exit; }   // первая буква ответа: + получилось, - нет
function arg(string $n, string $re): string { $v = $_GET[$n] ?? ''; if (!is_string($v) || !preg_match($re, $v)) out('-bad'); return $v; }
function wipe(string $d): void { foreach (@scandir($d) ?: [] as $f) { if ($f === '.' || $f === '..') continue; $p = "$d/$f"; is_dir($p) ? wipe($p) : @unlink($p); } @rmdir($d); }
function fresh(string $room): bool { $t = @filemtime("$room/host"); return $t && time() - $t < IDLE; }
function mine(string $file, string $key): bool { $h = @file_get_contents($file); return is_string($h) && $h !== '' && hash_equals($h, hash('sha256', $key)); }

$base = __DIR__ . '/rele-data'; // снаружи закрыта в .htaccess
if (!is_dir($base) && !@mkdir($base, 0700) && !is_dir($base)) out('-disk');
$do = arg('do', '/^(open|close|has|put|get)$/D');
$room = $base . '/' . arg('room', '/^[ABEKMHOPCTYX]{4}$/D');
if ($do !== 'open' && !fresh($room)) {
  if (is_dir($room) && ($lock = fopen("$base/lock", 'c')) && flock($lock, LOCK_EX) && !fresh($room)) wipe($room); // хозяин пропал: убираем его комнату
  out('-none');
}
if ($do === 'has') out('+');
$key = arg('key', '/^[0-9a-f]{32}$/D');

if ($do === 'open') {
  $lock = fopen("$base/lock", 'c'); if (!$lock || !flock($lock, LOCK_EX)) out('-disk');
  $n = 0;
  foreach (glob("$base/*", GLOB_ONLYDIR) ?: [] as $d) if (fresh($d)) $n++; else wipe($d);
  if (is_dir($room)) { if (!mine("$room/host", $key)) out('-busy'); touch("$room/host"); out('+'); }
  if ($n >= ROOMS) out('-full');
  if (!mkdir($room, 0700) || !mkdir("$room/h", 0700) || file_put_contents("$room/host", hash('sha256', $key)) === false) out('-disk');
  out('+');
}
$me = arg('me', '/^(h|[0-9a-f]{16})$/D');
if ($me === 'h') {
  if (!mine("$room/host", $key)) out('-key');
  touch("$room/host");
  if ($do === 'close') { wipe($room); out('+'); }
} else {
  $box = "$room/$me";
  if (!is_dir($box)) { // новый игрок
    if ($do !== 'put') out('-none');
    if (count(glob("$room/*", GLOB_ONLYDIR) ?: []) > GUESTS) out('-full');
    if (!@mkdir($box, 0700) || file_put_contents("$box/key", hash('sha256', $key)) === false) out('-disk');
  } elseif (!mine("$box/key", $key)) out('-key');
}
if ($do === 'put') {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') out('-bad');
  $to = $me === 'h' ? arg('to', '/^[0-9a-f]{16}$/D') : 'h';
  $n = (int) arg('n', '/^\d{1,8}$/D');
  $box = "$room/$to"; if (!is_dir($box)) out('-gone');
  $body = file_get_contents('php://input', false, null, 0, LETTER + 1);
  if ($body === false || $body === '' || strlen($body) > LETTER || strlen($body) !== (int) ($_SERVER['CONTENT_LENGTH'] ?? -1)) out('-size');
  $sum = strlen($body); foreach (glob("$box/*.m") ?: [] as $f) $sum += (int) @filesize($f);
  if ($sum > BOX) out('-full');
  // Имя говорит, от кого письмо и какое по счёту: повтор после обрыва ложится на то же место. Сначала временное имя, чтобы не прочли половину.
  $name = sprintf('%s/%s.%08d', $box, $me, $n);
  if (file_put_contents("$name.tmp", $body) !== strlen($body) || !rename("$name.tmp", "$name.m")) out('-disk');
  out('+');
}
if ($do === 'get') {
  $box = "$room/$me";
  // got: до какого письма от каждого отправителя всё уже получено, эти стираем.
  $got = [];
  foreach (explode(',', arg('got', '/^((h|[0-9a-f]{16})\.\d{1,8}(,|$)){0,61}$/D')) as $x) if ($x !== '') { [$f, $n] = explode('.', $x); $got[$f] = (int) $n; }
  $s = ''; $stop = [];
  $list = array_map('basename', glob("$box/*.m") ?: []); sort($list);
  foreach ($list as $f) {
    [$from, $n] = explode('.', $f);
    if (isset($got[$from]) && (int) $n <= $got[$from]) { @unlink("$box/$f"); continue; }
    if (isset($stop[$from])) continue;
    $size = (int) @filesize("$box/$f");
    if ($s !== '' && strlen($s) + $size > GIVE) { $stop[$from] = 1; continue; } // порядок писем одного отправителя не нарушаем
    $b = @file_get_contents("$box/$f"); if ($b === false) { $stop[$from] = 1; continue; }
    $s .= pack('a16VV', $from, (int) $n, strlen($b)) . $b;
  }
  out('+' . $s);
}
out('-bad');
