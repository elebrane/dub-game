// Короткие копии ключевых фраз для карточек: контент/_отрывки/<ролик>-<начало>-<конец>.mp4, время в сотых долях секунды.
// node tools/cues.mjs <папка «контент»>   нужен ffmpeg в PATH (или путь в переменной FFMPEG)
// Фразу и имя файла берёт из самой игры (index.html рядом с папкой tools или путь в DUB_HTML). Готовые не трогает, устаревшие удаляет.
// Копии не обязательны: без них карточка играет целый ролик, только дольше открывается.
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {execFileSync} from 'node:child_process';
const [,,base]=process.argv;if(!base)throw new Error('Укажите папку «контент»');
const html=fs.readFileSync(process.env.DUB_HTML||path.join(import.meta.dirname,'..','index.html'),'utf8');
const take=re=>{const m=html.match(re);if(!m)throw new Error('В игре не найдено: '+re);return m[0]};
const {cueOf,cueName}=vm.runInNewContext(take(/^const CUE_MIN=.*$/m)+take(/^const cueKey=.*$/m)+take(/^function cueOf[\s\S]*?^}/m)+take(/^const cueName=.*$/m).replace(/,cueMiss=.*/,'')+';({cueOf,cueName})',{});
const out=path.join(base,'_отрывки'),keep=new Set();fs.mkdirSync(out,{recursive:true});let made=0;
for(const id of fs.readdirSync(base)){
  const f=path.join(base,id,'settings.js');if(id[0]==='_'||!fs.existsSync(f))continue;
  const txt=fs.readFileSync(f,'utf8'),c=JSON.parse(txt.slice(txt.indexOf('DUB.add(')+8,txt.lastIndexOf(')')));
  const r=cueOf(c);if(!r)continue;const n=cueName(c,r),to=path.join(out,n);keep.add(n);if(fs.existsSync(to))continue;
  const a=Math.max(0,r[0]-.06),len=r[1]+.15-a+.25; // те же a и конец, что в peekPlay, и небольшой запас
  const tmp=path.join(out,'.new.mp4');
  execFileSync(process.env.FFMPEG||'ffmpeg',['-nostdin','-v','error','-y','-ss',a.toFixed(3),'-i',path.join(base,id,c.video),'-t',len.toFixed(3),'-map','0:v:0','-map','0:a:0?','-vf',"scale=-2:'2*trunc(min(480,ih)/2)'",'-c:v','libx264','-preset','slow','-crf','24','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-map_metadata','-1','-movflags','+faststart',tmp],{stdio:['ignore','ignore','inherit']});
  fs.renameSync(tmp,to);made++;console.log(n,Math.round(fs.statSync(to).size/1024)+' КБ');
}
for(const n of fs.readdirSync(out))if(n.endsWith('.mp4')&&!keep.has(n)){fs.unlinkSync(path.join(out,n));console.log('устарела:',n)}
console.log('Новых:',made,'всего:',keep.size);
