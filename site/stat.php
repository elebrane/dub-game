<?php
// Счётчики роликов «Дубляшь!»: сколько раз ролик открыли и записали. Шлёт их site/stat.js, показывает страница stat/ (site/stat.html).
// Хранятся только числа по дням: ни адресов, ни имён, ни меток посетителя. Без PHP на хостинге сервер отдаёт этот текст как есть, и страница видит, что ответ не начинается с ST1.
const KEYS = ['o', 'r', 'p', 'q']; // что значат, написано в stat.js
ini_set('display_errors', '0');
date_default_timezone_set('Europe/Moscow');
header('Cache-Control: no-store');
header('Content-Type: text/plain; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('X-Robots-Tag: noindex, nofollow');
$base = __DIR__ . '/stat-data'; // снаружи закрыта в .htaccess
$dirs = [__DIR__ . '/friends', __DIR__ . '/content'];
function out(string $s): void { echo 'ST1', $s; exit; }
function post(string $n): string { return is_string($_POST[$n] ?? null) ? $_POST[$n] : ''; }
// Та же проверка, что в pass.php: коды лежат только в friends/.htaccess.
function known(string $code, string $cards): bool {
  if (!preg_match('/^[A-Z0-9]{6,64}$/D', $code)) return false;
  foreach (@file("$cards/.htaccess") ?: [] as $l) if (preg_match('/^\s*SetEnvIf\s+Cookie\s.*dub_code=([A-Z0-9]+)\(/', $l, $m) && hash_equals($m[1], $code)) return true;
  return false;
}
if ($_SERVER['REQUEST_METHOD'] !== 'POST') out('-bad');

if (post('k') !== '') { // игра: плюс один
  if (!in_array($_SERVER['HTTP_SEC_FETCH_SITE'] ?? 'same-origin', ['same-origin', 'none'], true)) out('-bad');
  $k = post('k'); $id = post('id');
  if (!in_array($k, KEYS, true) || !preg_match('/^\w[\w-]{0,119}$/D', $id)) out('-bad');
  if (!array_filter($dirs, fn($d) => is_file("$d/$id/settings.js"))) out('-bad'); // только ролики картотеки
  if (!is_dir($base) && !@mkdir($base, 0700) && !is_dir($base)) out('-disk');
  $h = @fopen("$base/" . date('Y-m-d') . '.json', 'c+'); if (!$h || !flock($h, LOCK_EX)) out('-disk');
  $was = (string) stream_get_contents($h); $all = $was === '' ? [] : json_decode($was, true);
  if (!is_array($all)) out('-disk'); // файл испорчен: не затираем
  $all[$id][$k] = ($all[$id][$k] ?? 0) + 1;
  $s = json_encode($all); rewind($h); if (fwrite($h, $s) !== strlen($s)) out('-disk'); ftruncate($h, strlen($s)); fflush($h);
  out('+');
}

// Страница с числами: любой действующий промокод. days: за сколько последних дней, 0 за всё время.
if (!known(post('code'), $dirs[0])) { usleep(300000); out('-code'); }
$days = min(3650, (int) post('days')); $from = $days > 0 ? date('Y-m-d', strtotime('-' . ($days - 1) . ' days')) : '';
$sum = []; $since = '';
foreach (glob("$base/????-??-??.json") ?: [] as $f) {
  $d = basename($f, '.json'); if ($since === '') $since = $d;
  if ($d < $from) continue;
  foreach (json_decode((string) @file_get_contents($f), true) ?: [] as $id => $c) foreach (KEYS as $i => $k) $sum[$id][$i] = ($sum[$id][$i] ?? 0) + (int) ($c[$k] ?? 0);
}
$rows = [];
foreach ($dirs as $d) foreach (glob("$d/*/settings.js") ?: [] as $f) {
  $id = basename(dirname($f)); $s = (string) @file_get_contents($f, false, null, 0, 6000); $v = [];
  foreach (['title', 'scene'] as $k) $v[] = preg_match('/^\s*"?' . $k . '"?\s*:\s*("(?:[^"\\\\]|\\\\.)*")/m', $s, $m) ? (string) json_decode($m[1]) : '';
  $rows[$id] = ['id' => $id, 'title' => $v[0] ?: $id, 'scene' => $v[1], 'n' => $sum[$id] ?? [0, 0, 0, 0]];
}
foreach ($sum as $id => $n) if (!isset($rows[$id])) $rows[$id] = ['id' => $id, 'title' => (string) $id, 'scene' => 'ролик убран', 'n' => $n];
out('+' . json_encode(['since' => $since, 'rows' => array_values($rows)], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE));
