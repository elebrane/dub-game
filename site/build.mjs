// Сборка сайта для своего хостинга из репозитория elebrane/dub-game.
// node site/build.mjs <папка репозитория> <новая папка для сайта>
// Кириллические папки получают латинские имена (их портят некоторые архиваторы и FTP), ссылка на комнату берётся из текущего адреса.
import fs from 'node:fs';import path from 'node:path';
const [,,repo,out]=process.argv,here=import.meta.dirname;
if(!repo||!out||fs.existsSync(out))throw new Error('Нужны папка репозитория и ещё не существующая папка для сайта');
const game=path.join(out,'dublyash');fs.mkdirSync(game,{recursive:true});
for(const f of ['index.html','games.js'])fs.copyFileSync(path.join(here,f),path.join(out,f));
for(const d of ['shots','logos'])fs.cpSync(path.join(here,d),path.join(out,d),{recursive:true});
const swap=(s,a,b,n)=>{const k=s.split(a).length-1;if(k!==n)throw new Error(`«${a}»: найдено ${k}, ожидалось ${n}`);return s.replaceAll(a,()=>b)};
let g=fs.readFileSync(path.join(repo,'index.html'),'utf8'),r=fs.readFileSync(path.join(repo,'room.html'),'utf8');
g=swap(g,"ROOM_URL='https://partyv.ru/dublyash/room/'","ROOM_URL=new URL('room/',location.href).href",1);
g=swap(g,"ROOM_LINK='https://partyv.ru/'","ROOM_LINK=new URL('/',location.href).href",1);
g=swap(g,"BASE='контент/'","BASE='content/'",1);
g=swap(g,'src="контент/library.js"','src="content/library.js"',1);
g=swap(g,"WEB?BASE+'_видео/","WEB?BASE+'_video/",1);
g=swap(g,"BASE+'_сеть/","BASE+'_net/",3);
g=swap(g,"BASE+'_лицо/","BASE+'_face/",1);
g=swap(g,"BASE+'_ведущий/'","BASE+'_host/'",1);
g=swap(g,"'_отрывки/'","'_cue/'",1);
// Страница игрока лежит в room/index.html, а по короткой ссылке partyv.ru/KTKB та же страница открывается из корня сайта (root.htaccess): пути к соседним файлам полные.
r=swap(r,'src="контент/_сеть/','src="/dublyash/content/_net/',2);
r=swap(r,'href="icon-','href="/dublyash/icon-',2);
r=swap(r,"frame.src='index.html#studio'","frame.src='/dublyash/#studio'",1);
r=swap(r,"DIRS=['контент/'],PASS='pass/'","DIRS=['/dublyash/friends/','/dublyash/content/'],PASS='/dublyash/pass/'",1);
r=swap(r,"HOME='index.html'","HOME='/dublyash/'",1);
if(/['"](index\.html|icon-|контент\/|content\/)/.test(r))throw new Error('В room/ остался неполный путь');
// Картотека для друзей: лежит в friends/, сервер отдаёт её только с верным кодом (см. friends.htaccess).
const F=f=>fs.readFileSync(path.join(here,f),'utf8');
g=swap(g,"const dir=BASE+c.id+'/'","const dir=dirOf(c)",1);
g=swap(g,"dir=BASE+c.id+'/',key=takeKey","dir=dirOf(c),key=takeKey",1);
g=swap(g,"fetch(BASE+c.id+'/'+n)","fetch(dirOf(c)+n)",2);
g=swap(g,"encodeURI(BASE+c.id+'/'+c.thumb)","encodeURI(dirOf(c)+c.thumb)",2);
g=swap(g,"encodeURI(BASE+c.id+'/'+c.video)","encodeURI(dirOf(c)+c.video)",1);
g=swap(g,"(function loadLib(){",F('promo.js').trimEnd()+"\n(function loadLib(){",1);
g=swap(g,"metaLoad();renderLib()}};","metaLoad();renderLib();promoStart()}};",1);
g=swap(g,"if(!left){renderLib();return}","if(!left){renderLib();promoStart();return}",1);
g=swap(g,'  <!-- сюда сборка сайта вставляет промокод -->',F('promo.html').trimEnd(),1);
// Счётчики роликов (stat.js) оборачивают четыре функции игры, поэтому вставляются последними. Переименовали функцию: сборка остановится здесь.
for(const f of ['async function openClip(','function recordLine(','function setPick(','function makePairs('])if(g.split(f).length!==2)throw new Error('Счётчикам нужна функция: '+f);
g=swap(g,'</body>','<script>\n'+F('stat.js').trimEnd()+'\n</script>\n</body>',1);
if(/BASE\+c\.id/.test(g))throw new Error('Остался путь мимо dirOf');
if(/elebrane\.github\.io/.test(g+r))throw new Error('Остался старый адрес');
for(const f of ['icon-32.png','icon-180.png'])fs.copyFileSync(path.join(repo,f),path.join(game,f));
fs.writeFileSync(path.join(game,'index.html'),g);
fs.mkdirSync(path.join(game,'room'));fs.writeFileSync(path.join(game,'room','index.html'),r);
fs.copyFileSync(path.join(here,'game.htaccess'),path.join(game,'.htaccess'));
fs.copyFileSync(path.join(here,'rele.php'),path.join(game,'rele.php')); // запасная связь комнат, заработает, когда на хостинге включён PHP
fs.copyFileSync(path.join(here,'pass.php'),path.join(game,'pass.php')); // пропуска на закрытые ролики комнаты, тоже через PHP
fs.copyFileSync(path.join(here,'stat.php'),path.join(game,'stat.php')); // счётчики роликов
fs.mkdirSync(path.join(game,'stat'));fs.copyFileSync(path.join(here,'stat.html'),path.join(game,'stat','index.html'));
// Страницы ошибок (root.htaccess): вместо букв логотипа цифры кода, «!» и прыжки мячика берутся из index.html, чтобы анимация была одна.
const cut=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);if(i<0||j<0)throw new Error('Не найдено: '+a);return s.slice(i,j+b.length)};
const digits=JSON.parse(F('digits.json')),anim=cut(g,'function logoMove(','\n}\n')+cut(g,'function logoAnim(','\n}\n'),stick=cut(cut(g,'<path class="lst"','/>'),' d="','"');
const RETRY='<a href="" title="Обновить" aria-label="Обновить"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12a7 7 0 1 0 2-4.9M4.5 4v4.5H9"/></svg></a>';
// Связь с автором: значок и адрес берутся из настроек игры, чтобы были одни и те же.
const TG=cut(g,'<a class="tgl"','</a>').replace('class="tgl"','class="tg"').replace(/<b>.*<\/b>/,'Сообщить о поломке');
fs.mkdirSync(path.join(out,'errors'));
const HOME='<a href="/" id="home" title="Домой" aria-label="Домой"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg></a>';
const ICON=cut(g,'<link rel="icon" type="image/svg+xml"','>'),PAUSE='Небольшой антракт',pages={};
// 502, 503 и 504 сервер сам показать не может, их подставляет браузер (sw.js): без «Домой», потому что лежит весь сайт, зато с повтором.
for(const [code,text,retry,wait] of [['403','Закрытый показ',''],['404','Такой сцены нет',''],['500','Плёнка порвалась',RETRY],['502',PAUSE,RETRY,1],['503',PAUSE,RETRY,1],['504',PAUSE,RETRY,1]]){
  let x=30;const at=[];
  const lt=[...code].map(c=>{const q=digits[c],x0=x;at.push([+(x0+q.x).toFixed(1),q.y]);x+=q.w+10;return `<path d="${q.d.replace(/([ML])([\d.-]+)/g,(_,k,v)=>k+ +(+v+x0).toFixed(1))}"/>`}).join('');
  const bx=+(x+23).toFixed(1),w=+(bx-6.3).toFixed(1); // точка радиусом 23, поле картинки начинается с 30
  let a=swap(anim,'BX=1033.3','BX='+bx,1);
  a=swap(a,'1027/b.width',w+'/b.width',1);
  a=swap(a,'hop(487,TOP,230,{i:3,k:.27});hop(799,TOP,185,{i:5,k:.27});',`hop(${at[0]},230,{i:0,k:.27});hop(${at[2]},185,{i:2,k:.27});`,1);
  const svg=`<svg viewBox="30 122 ${w} 171" fill="currentColor" aria-hidden="true"><defs><clipPath id="lclip"><rect y="-400" width="0" height="1100"/></clipPath></defs><g class="lall"><g class="lt" id="llt">${lt}</g><g class="lred" clip-path="url(#lclip)"><use href="#llt"/></g><path class="lst" transform="translate(${bx} 211.5)"${stick}/><path class="lfx" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" d=""/><circle class="ldot" transform="translate(${bx} 243)" r="23"/></g></svg>`;
  let e=F('error.html');
  for(const [k,v,n] of [['CODE',code,1],['TEXT',text,2],['DIGITS',svg,1],['RETRY',retry,1],['TG',retry&&!wait?TG:'',1],['HOME',wait?'':HOME,1],['ICON',ICON,1],['WAIT',wait?F('wait.js').trimEnd():'',1],['ANIM',a.trimEnd(),1]])e=swap(e,`{{${k}}}`,v,n);
  if(wait)pages[code]=e;else fs.writeFileSync(path.join(out,'errors',code+'.html'),e);
}
// «Танцы с Виской и Севой»: папка идёт как есть, звуки и сборщик видео общие с «Дубляшь!».
const dance=path.join(out,'tancy');fs.cpSync(path.join(repo,'tancy'),dance,{recursive:true});
let d=fs.readFileSync(path.join(dance,'index.html'),'utf8');
d=swap(d,'../контент/_видео/','../dublyash/content/_video/',1);
d=swap(d,'../контент/_ведущий/','../dublyash/content/_host/',2);
if(d.includes('контент/'))throw new Error('В tancy/ остался прежний путь');
fs.writeFileSync(path.join(dance,'index.html'),d);
fs.copyFileSync(path.join(here,'root.htaccess'),path.join(out,'.htaccess'));
fs.writeFileSync(path.join(out,'sw.js'),swap(F('sw.js'),'{{PAGES}}',JSON.stringify(pages),1));
// Подключают его главная, игра и страница игрока. Только на сайте: файлу игры на Mac это не нужно.
for(const f of ['index.html','dublyash/index.html','dublyash/room/index.html','tancy/index.html']){
  const p=path.join(out,f);
  fs.writeFileSync(p,swap(fs.readFileSync(p,'utf8'),'</body>',"<script>if('serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('/sw.js').catch(()=>{}))</script>\n</body>",1));
}
// Прежний адрес из старых ссылок и QR-кодов: переводит на новый, код комнаты после # сохраняется. Превью в мессенджерах остаётся.
const og=r.match(/<meta (?:property="og:|name="twitter:)[^>]*>/g).join('\n');
fs.writeFileSync(path.join(game,'room.html'),`<!doctype html>
<html lang="ru"><head><meta charset="utf-8"><title>Дубляшь! Комната</title>
${og}
<script>location.replace('room/'+location.search+location.hash)</script>
</head><body><a href="room/">Войти в комнату</a></body></html>
`);
// Лёгкие странички для роботов мессенджеров, их подставляет game.htaccess: страница и картинка вместе с шифрованием должны уложиться в 16 КБ каждая.
for(const [dir,f,html,t,small] of [[game,'preview.html',g,'Дубляшь!','dublyash-preview-s.jpg'],[game,'preview-room.html',r,'Дубляшь! Комната','dublyash-preview-s.jpg'],[dance,'preview.html',d,'Танцы с Виской и Севой','tancy-preview-s.jpg']]){
  if(fs.statSync(path.join(here,'shots',small)).size>12e3)throw new Error('Лёгкая картинка превью больше 12 КБ: '+small);
  const m=html.match(/<meta (?:property="og:|name="twitter:)[^>]*>/g).join('\n').replace(/shots\/[^"]+/,'shots/'+small).replace(/(image:width" content=")\d+/,'$1640').replace(/(image:height" content=")\d+/,'$1336');
  if(!m.includes(small))throw new Error('В превью нет картинки');
  fs.writeFileSync(path.join(dir,f),`<!doctype html>\n<html lang="ru"><head><meta charset="utf-8"><title>${t}</title>\n${m}\n</head><body>${t}</body></html>\n`);
}
// Картотека для друзей живёт только на хостинге: обычная сборка папку friends/ не создаёт, поэтому обновление не трогает ни ролики, ни промокоды.
// Для установки с нуля задайте DUB_CODES: файл с кодами, строка «КОД имя». Этот файл и готовую папку friends/ в репозиторий не класть.
if(process.env.DUB_CODES){
const fr=path.join(game,'friends');fs.mkdirSync(fr);
const codes=fs.readFileSync(process.env.DUB_CODES,'utf8').split('\n').map(x=>x.trim()).filter(Boolean).map(l=>{const [c,...n]=l.split(/\s+/);if(!/^[A-Z0-9]{6,}$/.test(c))throw new Error('Плохой код');return `# ${n.join(' ')}\nSetEnvIf Cookie "(^|; *)dub_code=${c}(;|$)" dub_friend`});
fs.writeFileSync(path.join(fr,'.htaccess'),F('friends.htaccess').replace('{{CODES}}',codes.join('\n')));
for(const e of ['txt','json','js','jpg','mp3','mp4'])fs.writeFileSync(path.join(fr,'proverka.'+e),'ok');
}
const src=path.join(repo,'контент'),dst=path.join(game,'content');
for(const d of fs.readdirSync(src)){
  const name={'_видео':'_video','_сеть':'_net','_лицо':'_face','_отрывки':'_cue','_ведущий':'_host'}[d]||d;
  if(/[^\x20-\x7e]/.test(name))throw new Error('Не латиница: '+d);
  fs.cpSync(path.join(src,d),path.join(dst,name),{recursive:true});
}
