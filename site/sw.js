// Свой экран, когда хостинг не отвечает (502, 503, 504). Такой ответ даёт сам Джино, до .htaccess запрос не доходит, поэтому страницу подставляет браузер.
// Работает у тех, кто уже открывал сайт. Собирает site/build.mjs, страницы сбоя лежат прямо здесь.
// Ничего не хранит и не отдаёт из запаса: страницы всегда идут с сервера, а ролики, промокод и остальные файлы идут мимо.
// Чтобы выключить у всех: отправить на сайт sw.js с одной строкой
// addEventListener('install',()=>skipWaiting());addEventListener('activate',()=>registration.unregister());
const PAGES={{PAGES}};
addEventListener('install',()=>skipWaiting());
addEventListener('fetch',e=>{
  const q=e.request;
  if(q.mode!=='navigate'||q.destination!=='document'||q.method!=='GET')return;
  e.respondWith(fetch(q).then(r=>PAGES[r.status]?new Response(PAGES[r.status],{status:r.status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}}):r));
});
