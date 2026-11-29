import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require = createRequire(new URL('../admin/package.json', import.meta.url));
const { build } = require('esbuild'), { chromium } = require('playwright');
const root = resolve(import.meta.dirname, '..');
const mocks = {
  '@react-native-async-storage/async-storage': `export default {getItem:async k=>window.h.data[k]??null,setItem:async(k,v)=>{if(window.h.failSave)throw Error('disk');window.h.data[k]=v;}};`,
  'expo-application': `export const nativeBuildVersion='10';`,
  'expo-router': `export const usePathname=()=>window.h.path;`,
  'react-native-safe-area-context': `export const useSafeAreaInsets=()=>({top:24,bottom:24});`,
  '@/components/animated-splash-policy': `export const startupOverlaySnapshot=()=>window.h.splash,subscribeStartupOverlay=fn=>{window.h.splashRefresh=fn;return()=>{};};`,
  '@/features/onboarding/provider': `export const useOnboarding=()=>({record:{completed:window.h.onboarded,replaying:false},error:null});`,
  '@/i18n/provider': `export const useLanguage=()=>({language:window.h.language});`,
  '@/navigation/alarm-presentation': `export const useAlarmPresentation=()=>({active:window.h.alarm,loading:false});`,
  '@/state/ritual-store': `export const useRitual=()=>({loading:false,loadError:null});`,
  '@/state/music-player-store': `const adapter={getSnapshot:()=>({state:window.h.playing?'playing':'paused'}),pause:()=>{window.h.playing=false;window.h.pauses++;},subscribe:()=>()=>{}};export const useMusicPlayer=()=>({adapter});`,
  'react-native': `import React from 'react';
    export const Platform={OS:'android'}, StyleSheet={create:s=>s};
    export const AppState={currentState:'active',addEventListener:(_,fn)=>{window.h.foreground=fn;return{remove(){}};}};
    export const Linking={openURL:async url=>{window.h.urls.push(url);if(window.h.failStore)throw Error('store');}};
    export const Modal=({children,visible,onRequestClose})=>{window.h.back=onRequestClose;return visible?<div role="dialog" onClick={()=>{}}>{children}</div>:null;};
    export const View=({children})=><div>{children}</div>,ScrollView=({children})=><div>{children}</div>;
    export const Text=({children,accessibilityRole})=><span role={accessibilityRole==='alert'?'alert':undefined}>{children}</span>;
    export const Pressable=({children,onPress,disabled,style})=><button disabled={disabled} onClick={onPress} style={Object.assign({},...style.filter(Boolean))}>{children}</button>;`,
};
const bundle = await build({ stdin: { contents: `import React from 'react';import{createRoot}from'react-dom/client';import{AppUpdateGate}from'./src/features/app-updates/gate';const root=createRoot(document.getElementById('root'));window.h.render=()=>root.render(<AppUpdateGate/>);window.h.render();`, resolveDir: root, loader: 'jsx' }, bundle: true, write: false, format: 'iife', define: { 'process.env.NODE_ENV':'"development"', 'process.env.EXPO_PUBLIC_APP_UPDATES_API_URL':'"https://updates.test/api/app-updates"', 'process.env.EXPO_PUBLIC_CONTENT_API_URL':'""' }, plugins:[{name:'gate-fixtures',setup(b){
  b.onResolve({filter:/.*/},args=>{
    if(Object.hasOwn(mocks,args.path))return{path:args.path,namespace:'mock'};
    if(args.path.startsWith('@/'))return{path:resolve(root,'src',args.path.slice(2)+'.ts')};
    if(args.path==='react'||args.path.startsWith('react/')||args.path==='react-dom/client')return{path:require.resolve(args.path,{paths:[root]})};
  });
  b.onLoad({filter:/.*/,namespace:'mock'},args=>({contents:mocks[args.path],loader:'jsx',resolveDir:root}));
}}] });
let browser;
test.before(async()=>{browser=await chromium.launch({headless:true});});
test.after(async()=>{await browser?.close();});
async function open(t, extra={}) {
  const page=await browser.newPage();t.after(()=>page.close());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.setContent('<div id="root"></div>');
  await page.evaluate(extra=>{
    window.h={data:{},splash:false,onboarded:true,alarm:false,playing:true,pauses:0,urls:[],path:'/',language:'en',offline:false,...extra};
    window.h.settings={schemaVersion:1,revision:1,enabled:true,targetBuild:20,displayVersion:'2.0',title:'Admin title',message:'Admin message'};
    window.fetch=async()=>{if(window.h.offline)throw Error('offline');return new Response(JSON.stringify(window.h.settings));};
  },extra);
  await page.addScriptTag({content:bundle.outputFiles[0].text});
  return page;
}
test('root gate waits for onboarding/splash, pauses media, yields to alarms and rituals, restores and ignores Back/outside taps',async t=>{
  const p=await open(t,{splash:true});await p.waitForTimeout(60);assert.equal(await p.getByRole('dialog').count(),0);
  await p.evaluate(()=>{window.h.splash=false;window.h.splashRefresh();});await p.getByRole('dialog').waitFor();
  assert.equal(await p.evaluate(()=>window.h.playing),false);
  await p.evaluate(()=>window.h.back());await p.getByRole('dialog').click();assert.equal(await p.getByRole('dialog').count(),1);
  for(const patch of [{alarm:true},{alarm:false,path:'/gita'},{path:'/breathe'},{path:'/',onboarded:false}]){
    await p.evaluate(patch=>{Object.assign(window.h,patch);window.h.render();},patch);await p.waitForTimeout(30);assert.equal(await p.getByRole('dialog').count(),0);
  }
  await p.evaluate(()=>{window.h.onboarded=true;window.h.render();});await p.getByRole('dialog').waitFor();
});
test('skip failure stays open, accessible Skip retries, process-session returns stay allowed',async t=>{
  const p=await open(t);const skip=p.getByRole('button',{name:'Skip once',exact:true});await skip.waitFor();
  assert.ok((await skip.boundingBox()).height>=48);
  await p.evaluate(()=>window.h.failSave=true);await skip.click();await p.getByRole('alert').waitFor();assert.equal(await p.getByRole('dialog').count(),1);
  await p.evaluate(()=>window.h.failSave=false);await skip.click();await p.waitForTimeout(30);assert.equal(await p.getByRole('dialog').count(),0);
  await p.evaluate(()=>{window.h.foreground('background');window.h.foreground('active');});await p.waitForTimeout(30);assert.equal(await p.getByRole('dialog').count(),0);
});
test('mandatory offline launch has no Skip, Play failures retain popup, localized controls and long admin text render',async t=>{
  const settings={schemaVersion:1,revision:1,enabled:true,targetBuild:20,displayVersion:'2.0',title:'Admin title',message:'लंबा संदेश। '.repeat(300)};
  const p=await open(t,{offline:true,language:'hi',data:{'aarambh:app-update:v1':JSON.stringify(settings),'aarambh:app-update:skipped:20':'1'}});
  await p.getByRole('dialog').waitFor();assert.equal(await p.getByRole('button',{name:'एक बार छोड़ें'}).count(),0);
  await p.evaluate(()=>window.h.failStore=true);await p.getByRole('button',{name:'अभी अपडेट करें',exact:true}).click();
  await p.waitForFunction(()=>window.h.urls.length===2);assert.equal(await p.getByRole('dialog').count(),1);
  assert.ok((await p.getByRole('dialog').textContent()).includes(settings.message));
  await p.evaluate(()=>{window.h.offline=false;window.h.settings.enabled=false;});await p.getByRole('button',{name:'कनेक्शन फिर जाँचें'}).click();await p.waitForTimeout(40);assert.equal(await p.getByRole('dialog').count(),0);
});
