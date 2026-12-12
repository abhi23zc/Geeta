import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { expiredShareFile, SHARE_CACHE_MAX_AGE, REEL_SHARE_MESSAGE } from '../src/features/reels/share-model.ts';
const require = createRequire(new URL('../admin/package.json', import.meta.url));
const { build } = require('esbuild');
const mocks = {
  'expo-file-system': 'export const {File,Directory,Paths}=globalThis.shareHarness;',
  'react-native-view-shot': 'export const captureRef=(...args)=>globalThis.shareHarness.capture(...args);export const releaseCapture=uri=>globalThis.shareHarness.released.push(uri);',
  'react-native-share': 'export default {open:options=>globalThis.shareHarness.open(options)};',
  'react-native': 'export const Share={share:options=>globalThis.shareHarness.text(options)};',
};
async function service(platform='native') {
  const {outputFiles}=await build({entryPoints:[resolve(`src/features/reels/sharing${platform==='web'?'.web':''}.ts`)],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'share-fixtures',setup(b){
    b.onResolve({filter:/.*/},args=>Object.hasOwn(mocks,args.path)?{path:args.path,namespace:'fixture'}:undefined);
    b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:mocks[args.path]}));
  }}]});
  const module={exports:{}};new Function('module','exports',outputFiles[0].text)(module,module.exports);return module.exports;
}
function setup() {
  const entries=new Map();
  class File {
    constructor(base,name){this.uri=name?`${base.uri}/${name}`:base;this.name=this.uri.split('/').at(-1);}
    copy(file){entries.set(file.uri,file);}
    delete(){entries.delete(this.uri);}
  }
  class Directory {
    constructor(base,name){this.uri=`${base}/${name}`;this.exists=true;}
    create(){}
    list(){return [...entries.values()];}
  }
  const h={File,Directory,Paths:{cache:'file:///cache'},entries,released:[],opened:[],texts:[],capture:async()=> 'file:///raw.png',open:async options=>{h.opened.push(options);},text:async options=>{h.texts.push(options);}};
  globalThis.shareHarness=h;return h;
}
test('24-hour eviction recognizes only owned card filenames and keeps future/fresh files',()=>{
  const now=2*SHARE_CACHE_MAX_AGE;
  assert.equal(expiredShareFile(`aarambh-${now-SHARE_CACHE_MAX_AGE}-abc.png`,now),true);
  for(const name of [`aarambh-${now-1}-abc.png`,`aarambh-${now+1}-abc.png`,'other.png','aarambh-invalid-abc.png'])assert.equal(expiredShareFile(name,now),false);
});
test('native capture copies into cache, releases raw image, and sends exact image-plus-Play-Store payload',async()=>{
  const h=setup(),s=await service();
  const uri=await s.captureShareCard({current:{}});
  assert.match(uri,/^file:\/\/\/cache\/aarambh-reel-shares\/aarambh-\d+-\w+\.png$/);
  assert.deepEqual(h.released,['file:///raw.png']);
  await s.shareReelCard(uri);
  assert.deepEqual(h.opened,[{url:uri,type:'image/png',message:'Discover spiritual wisdom on Aarambh. Download the app: https://play.google.com/store/apps/details?id=com.zrf.aarambh',failOnCancel:false}]);
  assert.equal(h.entries.has(uri),true);
});
test('cleanup never deletes an active share, even after 24 hours; abandoned files clear on next launch',async()=>{
  const h=setup(),s=await service();const uri=await s.captureShareCard({current:{}});
  let finish;h.open=()=>new Promise(resolve=>finish=resolve);
  const sharing=s.shareReelCard(uri);await new Promise(resolve=>setImmediate(resolve));
  await s.cleanupReelShares(Date.now()+2*SHARE_CACHE_MAX_AGE);
  assert.equal(h.entries.has(uri),true);
  finish({dismissedAction:true});await sharing;
  await s.cleanupReelShares(Date.now()+2*SHARE_CACHE_MAX_AGE);
  assert.equal(h.entries.has(uri),false);
});
test('capture failures release raw files and native delivery failures propagate',async()=>{
  const h=setup(),s=await service();
  h.File.prototype.copy=()=>{throw Error('disk full');};
  await assert.rejects(s.captureShareCard({current:{}}),/disk full/);
  assert.deepEqual(h.released,['file:///raw.png']);
  h.open=async()=>{throw Error('native failure');};
  await assert.rejects(s.shareReelCard('file:///cache/card.png'),/native failure/);
});
test('web shares a PNG and exact message when supported, otherwise uses existing text sharing',async()=>{
  const h=setup(),s=await service('web');const original=Object.getOwnPropertyDescriptor(globalThis,'navigator');
  const shared=[];
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{canShare:()=>true,share:async data=>{shared.push(data);}}});
  try {
    await s.shareReelCard('data:image/png;base64,aGVsbG8=');
    assert.equal(shared[0].text,REEL_SHARE_MESSAGE);assert.equal(shared[0].files[0].type,'image/png');
    assert.equal(shared[0].files[0].name,'aarambh.png');
    navigator.canShare=()=>false;
    assert.equal(await s.captureShareCard({current:{}}),null);
    await s.shareReelCard(null);assert.deepEqual(h.texts,[{message:REEL_SHARE_MESSAGE}]);
    navigator.canShare=()=>true;navigator.share=async()=>{throw new DOMException('cancel','AbortError');};
    await s.shareReelCard('data:image/png;base64,aGVsbG8=');assert.equal(h.texts.length,1);
    navigator.share=async()=>{throw Error('unsupported');};
    await s.shareReelCard('data:image/png;base64,aGVsbG8=');assert.equal(h.texts.length,2);
  } finally {Object.defineProperty(globalThis,'navigator',original);}
});

test('paused player remount never autoplays; an early pause also suppresses a late YouTube ready event',async()=>{
  const {reelPlayerHtml}=await import('../src/features/reels/player-html.ts');
  const {runInNewContext}=await import('node:vm');
  for(const initiallyPlaying of [true,false]){
    let options,plays=0;
    const window={addEventListener(){},ReactNativeWebView:{postMessage(){}}};
    const context={window,setInterval(){},document:{createElement:()=>({}),head:{appendChild(){}}},YT:{Player:function(_,value){options=value;return {playVideo(){plays++;},pauseVideo(){}};}}};
    const html=reelPlayerHtml('abcdefghijk','test_token','https://com.zrf.aarambh',initiallyPlaying);
    runInNewContext(html.match(/<script>([\s\S]*?)<\/script>/)[1],context);
    context.onYouTubeIframeAPIReady();
    if(initiallyPlaying)window.reelPause();
    options.events.onReady();assert.equal(plays,0);assert.equal(options.playerVars.autoplay,initiallyPlaying?1:0);
    window.reelPlay();assert.equal(plays,1);
  }
});
