"""Build reusable neural British English MP3s for the entire learning app.
Run on a trusted build machine; no student data or API keys are used."""
from pathlib import Path
import json, subprocess, hashlib, io
import numpy as np
import soundfile as sf
from kokoro import KPipeline
import torch

root=Path(__file__).resolve().parent
js=r"""
const fs=require('fs');
const lessons=new Function(fs.readFileSync('lessons.js','utf8')+'\nreturn lessons')();
const tasks={};
for(const l of lessons){
 for(const g of ['reading','short','vocab','listen']){
  l[g].forEach((row,i)=>tasks[l.id+'/'+g+i+'.mp3']=row[0]);
  if(['reading','short'].includes(g))tasks[l.id+'/'+g+'full.mp3']=l[g].map(row=>row[0]).join(' ');
 }
 l.grammar.forEach((row,i)=>tasks[l.id+'/grammar'+i+'.mp3']=row[1]);
}
const d=fs.readFileSync('1d-future.html','utf8');
const x=d.indexOf('const audio=['),y=d.indexOf('const topics=',x);
const dialog=new Function(d.slice(x,y)+'\nreturn audio')();
dialog.forEach((r,i)=>tasks['future/dialog'+i+'.mp3']=r.text);
const futureStudy=d.match(/^const studyClips=(.+);$/m);
if(futureStudy)JSON.parse(futureStudy[1]).forEach(([en],i)=>tasks['future/study'+i+'.mp3']=en);
const poster=lessons.find(l=>l.id==='1a').poster;
['The fifteenth of April.',poster[1],'Plastic. Glass. Metal. Paper.'].forEach((en,i)=>tasks['1a/poster'+i+'.mp3']=en);
const game=fs.readFileSync('unit1-operation-future.html','utf8');
const a=game.indexOf('const stages='),b=game.indexOf('];',a);
const stages=JSON.parse(game.slice(a+'const stages='.length,b+1));
stages.flatMap(s=>s.rows).filter(r=>r.audio).forEach((r,i)=>tasks['game/listen'+i+'.mp3']=r.audio);
const green=fs.readFileSync('environment-2b.html','utf8');
const greenLines=green.match(/^const voiceLines=(.+);$/m);
if(!greenLines)throw new Error('Missing Unit 2B audio text');
JSON.parse(greenLines[1]).forEach((row,i)=>tasks['2b/line'+i+'.mp3']=row[0]);
const greenStudy=JSON.parse(greenLines[1]);
for (const index of [14,15]){
 const sentences=greenStudy[index][0].match(/[^.!?]+[.!?]?/g).map(s=>s.trim()).filter(Boolean);
 if(sentences.length!==(index===14?4:5))throw new Error('Unexpected Unit 2B sentence count');
 sentences.forEach((text,i)=>tasks['2b/sentence'+index+'-'+i+'.mp3']=text);
}
console.log(JSON.stringify(tasks));
"""
tasks=json.loads(subprocess.check_output(['node','-e',js],cwd=root,text=True))
target=root/'audio'/'neural-v1'
target.mkdir(parents=True,exist_ok=True)
manifest=target/'manifest.json'
old=json.loads(manifest.read_text()) if manifest.exists() else {}
new={}
torch.set_num_threads(2)
pipeline=KPipeline(lang_code='b',repo_id='hexgrad/Kokoro-82M',device='cpu')
for rel, text in tasks.items():
    path=target/rel
    digest=hashlib.sha256(('kokoro-82m-v1|bf_emma|0.9|'+text).encode()).hexdigest()
    new[rel]=digest
    if old.get(rel)==digest and path.is_file() and path.stat().st_size>1000: continue
    path.parent.mkdir(parents=True,exist_ok=True)
    # The source contains explicit pronunciation notation for one example.
    spoken=text.replace('walked /t/, stayed /d/, started /ɪd/','walked, stayed, started')
    chunks=[np.asarray(audio,dtype=np.float32) for _,_,audio in pipeline(spoken,voice='bf_emma',speed=0.9) if audio is not None]
    if not chunks: raise RuntimeError(f'No speech generated for {rel}')
    wave=np.concatenate([x for chunk in chunks for x in (chunk,np.zeros(2400,dtype=np.float32))])
    wav=io.BytesIO()
    sf.write(wav,wave,24000,format='WAV')
    subprocess.run(['ffmpeg','-nostdin','-hide_banner','-loglevel','error','-y','-i','pipe:0','-c:a','libmp3lame','-b:a','64k',str(path)],input=wav.getvalue(),check=True)
    if path.stat().st_size<1000: raise RuntimeError(f'Invalid audio {rel}')
    print(rel,flush=True)
manifest.write_text(json.dumps(new,ensure_ascii=False,indent=2),encoding='utf-8')
print(f'{len(new)} verified audio files')
