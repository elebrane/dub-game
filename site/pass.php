<?php
// Ссылка на ролик комнаты «Дубляшь!». Промокод нужен только хозяину, гости ничего не вводят и не видят: страница хозяина просит ссылку на ролик, который озвучивают в его комнате,
// и передаёт её страницам игроков. По ней сайт отдаёт видео и фон одного этого ролика, несколько часов. Вся картотека (friends/) остаётся под замком.
// Без PHP на хостинге сервер отдаёт этот текст как есть: игра видит, что ответ не начинается с PS1, и пересылает ролик сама.
const LIVE = 21600;   // секунд живёт пропуск: на долгую игру с запасом
const MAX = 3000;     // пропусков одновременно
const KIND = ['mp4' => 'video/mp4', 'm4v' => 'video/mp4', 'mov' => 'video/quicktime', 'webm' => 'video/webm', 'mp3' => 'audio/mpeg', 'm4a' => 'audio/mp4'];
ini_set('display_errors', '0');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
$base = __DIR__ . '/pass-data'; // снаружи закрыта в .htaccess
$cards = __DIR__ . '/friends';
function no(int $c): void { http_response_code($c); header('Cache-Control: no-store'); exit; }
function out(string $s): void { header('Cache-Control: no-store'); header('Content-Type: text/plain'); echo 'PS1', $s; exit; }
// Коды лежат в friends/.htaccess, другого списка нет: убрали друга там, и пропуска по его коду больше не выдаются.
function known(string $code, string $cards): bool {
  if (!preg_match('/^[A-Z0-9]{6,64}$/D', $code)) return false;
  foreach (@file("$cards/.htaccess") ?: [] as $l) if (preg_match('/^\s*SetEnvIf\s+Cookie\s.*dub_code=([A-Z0-9]+)\(/', $l, $m) && hash_equals($m[1], $code)) return true;
  return false;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') { // хозяин просит пропуск; код идёт в теле, чтобы не попал в журналы
  $p = function (string $n): string { return is_string($_POST[$n] ?? null) ? $_POST[$n] : ''; };
  if (!known($p('code'), $cards)) { usleep(300000); out('-code'); }
  $id = $p('id'); $f = [$p('v'), $p('b')];
  if (!preg_match('/^\w[\w-]{0,119}$/D', $id)) out('-bad');
  foreach ($f as $i => $x) {
    if ($x === '' && $i === 1) continue;
    if (!preg_match('/^\w[\w-]{0,79}\.(\w{3,4})$/D', $x, $m) || !isset(KIND[$m[1]]) || !is_file("$cards/$id/$x")) out('-bad');
  }
  if (!is_dir($base) && !@mkdir($base, 0700) && !is_dir($base)) out('-disk');
  $all = glob("$base/*") ?: []; foreach ($all as $i => $x) if (time() - (int) @filemtime($x) > LIVE) { @unlink($x); unset($all[$i]); }
  if (count($all) >= MAX) out('-full');
  $t = bin2hex(random_bytes(16));
  if (@file_put_contents("$base/$t", json_encode([$id, $f[0], $f[1]])) === false) out('-disk');
  out('+' . $t);
}

// Игрок: pass/<пропуск>/v.mp4 и pass/<пропуск>/b.mp3 (правило в .htaccess).
$t = $_GET['t'] ?? ''; $k = $_GET['f'] ?? '';
if (!is_string($t) || !preg_match('/^[0-9a-f]{32}$/D', $t) || ($k !== 'v' && $k !== 'b')) no(404);
$at = @filemtime("$base/$t"); if (!$at || time() - $at > LIVE) no(403);
$d = json_decode((string) @file_get_contents("$base/$t"), true); $n = is_array($d) ? $d[$k === 'v' ? 1 : 2] ?? '' : '';
if ($n === '') no(404);
$path = "$cards/{$d[0]}/$n"; $size = @filesize($path); if (!$size) no(404);
$a = 0; $b = $size - 1; $r = $_SERVER['HTTP_RANGE'] ?? '';
if (preg_match('/^bytes=(\d*)-(\d*)$/D', $r, $m) && ($m[1] !== '' || $m[2] !== '')) { // Safari просит видео только кусками
  if ($m[1] === '') $a = max(0, $size - (int) $m[2]); else { $a = (int) $m[1]; if ($m[2] !== '') $b = min($b, (int) $m[2]); }
  if ($a > $b) { header("Content-Range: bytes */$size"); no(416); }
  http_response_code(206); header("Content-Range: bytes $a-$b/$size");
}
while (ob_get_level()) ob_end_clean();
ini_set('zlib.output_compression', '0'); set_time_limit(0);
header('Content-Type: ' . KIND[pathinfo($n, PATHINFO_EXTENSION)]);
header('Accept-Ranges: bytes'); header('Cache-Control: private, max-age=3600'); header('Content-Length: ' . ($b - $a + 1));
if ($_SERVER['REQUEST_METHOD'] === 'HEAD') exit;
$h = fopen($path, 'rb'); if (!$h) no(404); fseek($h, $a);
for ($left = $b - $a + 1; $left > 0 && !connection_aborted();) { $s = fread($h, min(262144, $left)); if ($s === false || $s === '') break; echo $s; flush(); $left -= strlen($s); }
