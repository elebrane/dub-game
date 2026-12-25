// Приметы голоса героя для оценки дубля: поле voice в settings.js роликов.
// node tools/voice.mjs <папка «контент»> [--all]   нужен ffmpeg в PATH (или путь в переменной FFMPEG)
// Считает теми же функциями, что и игра (index.html рядом с папкой tools или путь в DUB_HTML), меняет только поле voice.
// Без --all пропускает ролики, у которых voice уже есть. Поле не обязательно: на сайте игра посчитает его сама, но дольше.
import fs from 'node:fs';import path from 'node:path';import vm from 'node:vm';import {execFileSync} from 'node:child_process';
const [,,base,flag]=process.argv;if(!base)throw new Error('Укажите папку «контент»');
const html=fs.readFileSync(process.env.DUB_HTML||path.join(import.meta.dirname,'..','index.html'),'utf8');
const {voiceOf,voicePack,minusBg}=vm.runInNewContext(html.slice(html.indexOf('/*PURE*/'),html.indexOf('/*END*/'))+html.match(/^function minusBg[\s\S]*?^}/m)[0]+';({voiceOf,voicePack,minusBg})',{});
// rematrix_maxval=1: среднее каналов, как считает и сама игра. Простой -ac 1 даёт на 3 дБ громче.
const SR=16000,pcm=f=>{const b=execFileSync(process.env.FFMPEG||'ffmpeg',['-nostdin','-v','error','-i',f,'-vn','-af','aresample=ochl=mono:rematrix_maxval=1','-ar',String(SR),'-f','f32le','-'],{maxBuffer:1<<30});return new Float32Array(b.buffer.slice(b.byteOffset,b.byteOffset+b.length-b.length%4))};
for(const id of fs.readdirSync(base)){
  const f=path.join(base,id,'settings.js');if(id[0]==='_'||!fs.existsSync(f))continue;
  const txt=fs.readFileSync(f,'utf8'),i=txt.indexOf('DUB.add('),j=txt.lastIndexOf(')');if(i<0||j<i){console.log(id,'непонятный settings.js');continue}
  const d=JSON.parse(txt.slice(i+8,j));if(d.voice&&flag!=='--all')continue;
  const x=pcm(path.join(base,id,d.video)),b=d.bg?pcm(path.join(base,id,d.bg)):null,line=' "voice": '+JSON.stringify(voicePack(voiceOf(b?minusBg(x,b,SR):x,SR)));
  // Остальной текст файла не трогаем: поле дописывается последней строкой, старое убирается.
  let body=txt.slice(i+8,j).replace(/,\n "voice": \{[^\n]*\}(?=\n\}\s*$)/,'');body=body.replace(/\s*\}\s*$/,'')+',\n'+line+'\n}';
  const back=JSON.parse(body);delete back.voice;delete d.voice;if(JSON.stringify(back)!==JSON.stringify(d))throw new Error(id+': файл изменился бы лишним');
  fs.writeFileSync(f+'.new',txt.slice(0,i+8)+body+txt.slice(j));fs.renameSync(f+'.new',f);console.log(id,Math.round(line.length/1024)+' КБ');
}
