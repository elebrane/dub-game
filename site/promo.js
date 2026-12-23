/* Картотека по промокоду: папка friends/. Код проверяет сервер (friends/.htaccess) по cookie dub_code,
   без верного кода он не отдаёт ни ролики, ни их список. Здесь код только запоминается и отправляется. */
const FRIENDS='friends/';
const dirOf=c=>(c.base||BASE)+c.id+'/';
const promoNorm=s=>String(s).toUpperCase().replace(/[^A-Z0-9]/g,'');
function promoCookie(code){document.cookie='dub_code='+code+'; path='+new URL(FRIENDS,location.href).pathname+'; max-age='+(code?31536000:0)+'; SameSite=Strict'+(location.protocol==='https:'?'; Secure':'')}
function promoSay(t){$('promoNote').hidden=!t;$('promoNote').textContent=t||''}
function promoUI(n){$('promo').hidden=!WEB;$('promoOn').hidden=!n;$('promoOpen').hidden=!!n||!$('promoForm').hidden;if(n){$('promoForm').hidden=true;$('promoCount').textContent='Картотека для друзей открыта, роликов: '+n}}
async function promoLoad(code){
  promoCookie(code);let r,list;
  try{r=await fetch(FRIENDS+'list.json',{cache:'no-store'})}catch(e){return 'net'}
  if(r.status===403||r.status===401)return 'code';
  if(!r.ok)return r.status===404?'empty':'net';
  try{list=await r.json()}catch(e){return 'empty'}
  if(!Array.isArray(list)||!list.length)return 'empty';
  const fresh=list.filter(f=>typeof f==='string'&&/^[\w-]+$/.test(f)&&!DUB.folders.includes(f));
  await Promise.all(fresh.map(f=>new Promise(ok=>{const sc=document.createElement('script');sc.src=FRIENDS+f+'/settings.js';sc.onload=sc.onerror=ok;document.head.append(sc)})));
  const got=DUB.clips.filter(c=>fresh.includes(c.id));if(!got.length)return 'empty';
  got.forEach(c=>{c.base=FRIENDS});DUB.folders.push(...fresh);
  DUB.clips.sort((x,y)=>DUB.folders.indexOf(x.id)-DUB.folders.indexOf(y.id));metaLoad();renderLib();promoUI(got.length);return '';
}
const PROMO_ERR={code:'Такой промокод не подходит. Проверьте буквы и цифры.',empty:'Промокод верный, но роликов в картотеке пока нет.',net:'Не получилось проверить промокод. Проверьте интернет и попробуйте ещё раз.'};
async function promoStart(){
  promoUI(0);if(!WEB)return;let code='';try{code=localStorage.getItem('dub:code')||''}catch(e){}
  if(!code)return;const err=await promoLoad(code);
  if(err==='code'){promoCookie('');try{localStorage.removeItem('dub:code')}catch(e){}promoSay('Ваш промокод больше не действует. Попросите новый у того, кто его дал.')}
  else if(err)promoSay(PROMO_ERR[err]);
}
$('promoOpen').addEventListener('click',()=>{$('promoForm').hidden=false;$('promoOpen').hidden=true;$('promoCode').focus()});
$('promoForm').addEventListener('submit',async e=>{
  e.preventDefault();const code=promoNorm($('promoCode').value);if(!code){$('promoCode').focus();return}
  $('promoGo').disabled=true;promoSay('Проверяю…');const err=await promoLoad(code);$('promoGo').disabled=false;
  if(err==='code')promoCookie('');
  if(!err||err==='empty')try{localStorage.setItem('dub:code',code)}catch(x){}
  promoSay(err?PROMO_ERR[err]:'');
});
// После «Убрать промокод» страница открывается заново: так закрытых роликов не остаётся и в памяти.
$('promoOff').addEventListener('click',()=>{if(busy)return;promoCookie('');try{localStorage.removeItem('dub:code')}catch(e){}location.reload()});
