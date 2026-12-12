import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { emptyReels } from '../shared/reels.ts';
const require = createRequire(new URL('../admin/package.json', import.meta.url));
const { build } = require('esbuild');
const { chromium } = require('playwright');
const root = resolve(import.meta.dirname, '..');
const harness = 'const h=window.reelsHarness;';
const mocks = {
  '@/analytics/events': `${harness}let id=0;export const analyticsAttemptId=()=>String(++id);export const track=(event,properties)=>h.analytics.push({event,properties});export const trackControl=()=>{};`,
  '@/features/screen-tour': "import React from 'react'; export const TourTarget=({children})=>children, TourHelpButton=()=>null, useScreenTour=()=>({active:false});",
  '@/features/reels/share-card': `import React from 'react';${harness}
    export function ReelShareCard({request,onReady,onError}){React.useLayoutEffect(()=>{h.card={request,ready:uri=>onReady(uri),fail:()=>onError(Error('capture failed'))};h.cards.push(request);},[request]);return null;}`,
  './sharing': `${harness}export async function shareReelCard(uri){h.shares.push(uri);if(h.holdShare)await new Promise((resolve,reject)=>{h.resolveShare=resolve;h.rejectShare=reject;});if(h.shareFailure)throw Error('sharing failed');}export async function cleanupReelShares(){}`,
  'react-native': `import React from 'react'; ${harness}
    export const View=({children,onLayout})=>{React.useLayoutEffect(()=>{onLayout?.({nativeEvent:{layout:{height:640}}});},[]);return <div>{children}</div>;};
    export const FlatList=React.forwardRef(function List({initialScrollIndex,data,renderItem,onScroll},ref){
      React.useImperativeHandle(ref,()=>({scrollToOffset({offset}){onScroll({nativeEvent:{contentOffset:{y:offset}}});}}));
      React.useLayoutEffect(()=>{h.webScroll=offset=>onScroll({nativeEvent:{contentOffset:{y:offset}}});});
      React.useEffect(()=>{h.initialPages.push(initialScrollIndex);},[]);
      return <div>{data.map(item=><React.Fragment key={item}>{renderItem({item})}</React.Fragment>)}</div>;
    });
    export const Pressable=({children,onPress,accessibilityLabel,disabled})=><button aria-label={accessibilityLabel} onClick={onPress} disabled={disabled}>{children}</button>;
    export const Modal=({children,visible})=>visible?<div>{children}</div>:null;
    export const Image=()=>null, ActivityIndicator=()=>null;
    export const StyleSheet={create:v=>v,absoluteFill:{}};
    export const AppState={currentState:'active',addEventListener:(_,fn)=>{h.appState=fn;return{remove(){}}}};
    export const Share={share:async()=>{}};`,
  'expo-router': `import React from 'react'; ${harness}
    export const useRouter=()=>({canGoBack:()=>true,back:()=>h.focus(false),replace:()=>h.focus(false)});
    export function useFocusEffect(fn){const focused=React.useSyncExternalStore(h.subscribe,()=>h.focused);React.useEffect(()=>focused?fn():undefined,[fn,focused]);}`,
  'expo-status-bar': 'export const StatusBar=()=>null;',
  'expo-haptics': 'export const ImpactFeedbackStyle={Light:1,Medium:2};export const impactAsync=async()=>{};',
  'react-native-safe-area-context': 'export const useSafeAreaInsets=()=>({top:0,bottom:0});',
  'react-native-svg': "export default ()=>null;export const Defs=()=>null,LinearGradient=()=>null,Rect=()=>null,Stop=()=>null;",
  'lucide-react-native': 'export const ArrowLeft=()=>null,Bookmark=()=>null,Check=()=>null,ChevronDown=()=>null,ChevronUp=()=>null,Play=()=>null,RotateCw=()=>null,Share2=()=>null,SlidersHorizontal=()=>null,Sparkles=()=>null,X=()=>null;',
  '@/components/ritual-ui': "import React from 'react';export const TextR=({children})=><span>{children}</span>;export const useDockHeight=()=>0;",
  '@/components/animated-splash-policy': 'export const startupOverlaySnapshot=()=>false,subscribeStartupOverlay=()=>()=>{};',
  '@/i18n/provider': 'export const useLanguage=()=>({text:v=>v});',
  '@/navigation/alarm-presentation': 'export const useAlarmPresentation=()=>({active:false});',
  '@/state/music-player-store': 'const adapter={pause(){}};export const useMusicPlayer=()=>({adapter,closeFullPlayer(){}});',
  '@react-native-async-storage/async-storage': `${harness} export default {getItem:async key=>{if(key.includes('checkpoint')&&h.delayRead)await new Promise(r=>h.releaseRead=r);return h.data[key]??null;},setItem:async(key,value)=>{h.writes.push([key,value]);if(key.includes('checkpoint')&&h.failWrites)throw Error('disk full');h.data[key]=value;}};`,
  'react-native-pager-view': `import React from 'react';${harness}
    export default React.forwardRef(function Pager({initialPage,children,onPageSelected,onPageScrollStateChanged},ref){
      React.useImperativeHandle(ref,()=>({setPage(index){h.pendingPage=index;onPageScrollStateChanged({nativeEvent:{pageScrollState:'settling'}});}}));
      React.useLayoutEffect(()=>{h.pager={selected:index=>onPageSelected({nativeEvent:{position:index}}),moving:state=>onPageScrollStateChanged({nativeEvent:{pageScrollState:state}})};});
      React.useEffect(()=>{h.initialPages.push(initialPage);},[]);
      return <div>{children}</div>;
    });`,
  './youtube-player': `import React from 'react';${harness}
    export const YouTubePlayer=React.forwardRef(function Player({videoId,token,onEvent},ref){
      React.useImperativeHandle(ref,()=>({play(){onEvent({token,type:'playing'});},pause(){}}));
      React.useLayoutEffect(()=>{const player={videoId,send:type=>onEvent({token,type})};h.players.push(player);h.player=player;return()=>{if(h.player===player)h.player=null;};},[]);
      return <div data-player={videoId}/>;
    });`,
};
async function bundleFor(platform) { return build({ entryPoints: ['tests/fixtures/reels-screen.jsx'], absWorkingDir: root, bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"', 'process.env.EXPO_PUBLIC_REELS_API_URL': '"https://reels.test"' }, plugins: [{ name: 'screen-platform-fixtures', setup(b) {
  b.onResolve({ filter: /.*/ }, args => {
    if (Object.hasOwn(mocks,args.path)) return { path: args.path, namespace:'fixture' };
    if(args.path === '@/features/reels/pager' && platform === 'web') return {path:resolve(root,'src/features/reels/pager.web.tsx')};
    if(args.path.startsWith('@/')) return {path:resolve(root,'src',args.path.slice(2)+ (['/pager','/active-player'].some(s=>args.path.endsWith(s))?'.tsx':'.ts'))};
    if(args.path==='react'||args.path.startsWith('react/'))return {path:require.resolve(args.path,{paths:[root]})};
    if(args.path==='react-dom/client')return {path:require.resolve(args.path,{paths:[root]})};
  });
  b.onLoad({filter:/.*/,namespace:'fixture'},args=>({contents:mocks[args.path],loader:'jsx',resolveDir:root}));
} }] }); }
const code = (await bundleFor('native')).outputFiles[0].text;
const webCode = (await bundleFor('web')).outputFiles[0].text;
const ids=['M7lc1UVf-VE','abcdefghijk','12345678901'];
const reels=ids.map((videoId,i)=>({id:`reel-${i}`,videoId,categoryId:i===0?'gita':'stories',visible:true,summary:'An admin reflection',youtube:{videoId,title:`Wisdom ${i}`,channel:'Teacher',thumbnail:`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,durationSeconds:60,embeddable:true,fetchedAt:new Date().toISOString()}}));
const catalog={...emptyReels(),reels};
const KEY='@aarambh_reels_checkpoint_v1';
const cp=(i,feed='all',completed=false)=>({version:1,reelId:`reel-${i}`,videoId:ids[i],index:i,feed,completed});
let browser;
test.before(async()=>{browser=await chromium.launch({headless:true});});
test.after(async()=>{await browser?.close();});
async function open(t, checkpoint=cp(1), extra={}, platform='native'){
  const page=await browser.newPage();t.after(()=>page.close());
  const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
  await page.setContent('<div id="root"></div>');
  await page.evaluate(({catalog,checkpoint,extra,KEY})=>{Math.random=()=>0.99;window.reelsHarness={data:{'@aarambh_reels_v1':JSON.stringify(catalog),'@aarambh_reels_saved_v1':'["reel-1","reel-2"]',[KEY]:JSON.stringify(checkpoint)},writes:[],players:[],initialPages:[],cards:[],shares:[],analytics:[],...extra};window.fetch=async()=>new Response(JSON.stringify(catalog));},{catalog,checkpoint,extra,KEY});
  await page.addScriptTag({content:platform==='web'?webCode:code});return page;
}
async function waitPlayer(page,videoId){await page.waitForFunction(id=>window.reelsHarness.player?.videoId===id,videoId);}
async function settle(page,index){await page.evaluate(i=>{window.reelsHarness.pager.selected(i);window.reelsHarness.pager.moving('idle');},index);}
async function remembered(page){return page.evaluate(KEY=>JSON.parse(window.reelsHarness.data[KEY]),KEY);}

test('delayed hydration never mounts first player; unfinished navigation survives leaving and re-entry',async t=>{
  const page=await open(t,cp(1),{delayRead:true});
  await page.waitForFunction(()=>!!window.reelsHarness.releaseRead);
  assert.deepEqual(await page.evaluate(()=>window.reelsHarness.players),[]);
  assert.deepEqual(await page.evaluate(()=>window.reelsHarness.initialPages),[]);
  await page.evaluate(()=>window.reelsHarness.releaseRead());await waitPlayer(page,ids[1]);
  assert.deepEqual(await page.evaluate(()=>window.reelsHarness.initialPages),[0]);
  await page.getByRole('button',{name:'Next',exact:true}).click();
  assert.equal((await remembered(page)).reelId,'reel-1');
  await settle(page,1);await waitPlayer(page,ids[0]);
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).reelId==='reel-0',KEY);
  await page.evaluate(()=>window.reelsHarness.focus(false));
  await page.waitForFunction(()=>!window.reelsHarness.player);
  await page.evaluate(()=>window.reelsHarness.focus(true));await waitPlayer(page,ids[0]);
  assert.equal((await remembered(page)).completed,false);
});
test('autoplay remembers the next reel and continues into a fresh round with backward history',async t=>{
  const page=await open(t);await waitPlayer(page,ids[1]);
  await page.evaluate(()=>{const h=window.reelsHarness;h.player.send('playing');h.player.send('ended');h.appState('background');});
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).reelId==='reel-0',KEY);
  await settle(page,1);await page.evaluate(()=>window.reelsHarness.appState('active'));await waitPlayer(page,ids[0]);
  await settle(page,2);await waitPlayer(page,ids[2]);
  await page.evaluate(()=>{window.reelsHarness.player.send('playing');window.reelsHarness.player.send('ended');});
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).reelId==='reel-1',KEY);
  await settle(page,3);await waitPlayer(page,ids[1]);
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  await settle(page,2);await waitPlayer(page,ids[2]);
});
test('a single-reel category ends at Replay and restores that state',async t=>{
  const page=await open(t,cp(0,'gita'));await waitPlayer(page,ids[0]);
  assert.equal(await page.getByRole('button',{name:'Next',exact:true}).isDisabled(),true);
  await page.evaluate(()=>{window.reelsHarness.player.send('playing');window.reelsHarness.player.send('ended');});
  await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
  assert.equal(await page.locator('[data-player]').count(),0);
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).completed,KEY);
  await page.evaluate(()=>window.reelsHarness.focus(false));await page.waitForTimeout(20);
  await page.evaluate(()=>window.reelsHarness.focus(true));
  await page.getByRole('button',{name:'Replay',exact:true}).waitFor();
  assert.equal(await page.locator('[data-player]').count(),0);
  await page.getByRole('button',{name:'Replay',exact:true}).click();await waitPlayer(page,ids[0]);
  await page.waitForFunction(KEY=>!JSON.parse(window.reelsHarness.data[KEY]).completed,KEY);
});
test('rapid swipe saves settled page only and rejects stale playback and pager callbacks',async t=>{
  const page=await open(t,cp(0));await waitPlayer(page,ids[0]);
  await page.evaluate(()=>{const h=window.reelsHarness;h.stale=h.player;h.stalePager=h.pager;h.player.send('playing');h.pager.moving('dragging');h.pager.selected(1);h.pager.selected(2);h.stale.send('ended');});
  assert.equal((await remembered(page)).reelId,'reel-0');
  await settle(page,2);await waitPlayer(page,ids[2]);
  await page.evaluate(()=>window.reelsHarness.stale.send('ended'));
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).reelId==='reel-2',KEY);
  await page.getByRole('button',{name:'Select Category',exact:true}).click();
  await page.getByRole('button',{name:'Spiritual Stories 2',exact:true}).click();await waitPlayer(page,ids[1]);
  await page.evaluate(()=>window.reelsHarness.stalePager.selected(0));
  assert.equal((await remembered(page)).feed,'stories');
});
test('manual swipes cross and return from a round boundary inside the selected category',async t=>{
  const page=await open(t,cp(1,'stories'));await waitPlayer(page,ids[1]);
  await settle(page,1);await waitPlayer(page,ids[2]);
  await settle(page,2);await waitPlayer(page,ids[1]);
  await settle(page,1);await waitPlayer(page,ids[2]);
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).reelId==='reel-2',KEY);
  assert.equal((await remembered(page)).feed,'stories');
});
test('Saved restoration, live refresh preservation, changed video and storage recovery',async t=>{
  const page=await open(t,cp(2,'saved'));await waitPlayer(page,ids[2]);
  assert.equal((await remembered(page)).feed,'saved');
  await page.evaluate(()=>{const h=window.reelsHarness;h.failWrites=true;});
  await page.getByRole('button',{name:'Next',exact:true}).click();
  await settle(page,1);await waitPlayer(page,ids[1]);
  await page.getByText('Could not remember your place in Reels on this device.',{exact:true}).waitFor();
  await page.evaluate(()=>{window.reelsHarness.failWrites=false;});
  await page.getByRole('button',{name:'Previous',exact:true}).click();
  await settle(page,0);await waitPlayer(page,ids[2]);
  await page.waitForFunction(()=>window.reelsHarness.repository.reelsSnapshot().checkpointError===null);
  // A changed video under the same stable ID clears completed state and starts a new session.
  await page.evaluate(async()=>{const h=window.reelsHarness;const c=h.repository.reelsSnapshot().catalog;const changed={...c,reels:c.reels.map(r=>r.id==='reel-2'?{...r,videoId:'ZYXWVUTSRQP',youtube:{...r.youtube,videoId:'ZYXWVUTSRQP'}}:r)};window.fetch=async()=>new Response(JSON.stringify(changed));await h.repository.refreshReels();});
  await waitPlayer(page,'ZYXWVUTSRQP');
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).videoId==='ZYXWVUTSRQP',KEY);
  assert.equal((await remembered(page)).completed,false);
});


test('web pager debounces swipes and autoplays across the round boundary',async t=>{
  const page=await open(t,cp(1),{},'web');await waitPlayer(page,ids[1]);
  assert.deepEqual(await page.evaluate(()=>window.reelsHarness.initialPages),[0]);
  await page.evaluate(()=>{const h=window.reelsHarness;h.player.send('playing');h.webScroll(0);h.webScroll(1280);});
  assert.equal((await remembered(page)).reelId,'reel-1');
  await waitPlayer(page,ids[2]);
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).reelId==='reel-2',KEY);
  await page.evaluate(()=>{window.reelsHarness.player.send('playing');window.reelsHarness.player.send('ended');});
  await waitPlayer(page,ids[1]);
  await page.evaluate(()=>window.reelsHarness.webScroll(1280));
  await waitPlayer(page,ids[2]);
});
test('refresh preserves current selection instead of older checkpoint; reordering and removal reconcile the pager',async t=>{
  const page=await open(t,cp(1));await waitPlayer(page,ids[1]);
  await page.evaluate(async()=>{const h=window.reelsHarness;await h.repository.saveReelsCheckpoint({...h.repository.reelsSnapshot().checkpoint,reelId:'reel-0',videoId:'M7lc1UVf-VE',index:0});await h.repository.refreshReels();});
  assert.equal(await page.locator('[data-player]').getAttribute('data-player'),ids[1]);
  await page.evaluate(async()=>{const h=window.reelsHarness,c=h.repository.reelsSnapshot().catalog;window.fetch=async()=>new Response(JSON.stringify({...c,reels:[c.reels[1],c.reels[2],c.reels[0]]}));await h.repository.refreshReels();});
  await page.waitForFunction(KEY=>JSON.parse(window.reelsHarness.data[KEY]).reelId==='reel-1'&&JSON.parse(window.reelsHarness.data[KEY]).index===0,KEY);
  assert.equal(await page.locator('[data-player]').getAttribute('data-player'),ids[1]);
  await page.evaluate(async()=>{const h=window.reelsHarness,c=h.repository.reelsSnapshot().catalog;window.fetch=async()=>new Response(JSON.stringify({...c,reels:c.reels.filter(r=>r.id!=='reel-1')}));await h.repository.refreshReels();});
  await waitPlayer(page,ids[0]);
});
test('empty catalog keeps checkpoint until refresh, and missing checkpoint starts a fresh shuffle',async t=>{
  const page=await open(t,cp(2),{delayRead:true});
  await page.waitForFunction(()=>!!window.reelsHarness.releaseRead);
  await page.evaluate(()=>{const h=window.reelsHarness;const empty={...h.repository.reelsSnapshot().catalog,reels:[]};window.fetch=async()=>new Response(JSON.stringify(empty));h.releaseRead();});
  // Cached usable catalog can restore before the empty network refresh arrives.
  await page.getByText('No reels available yet',{exact:true}).waitFor();
  assert.equal((await remembered(page)).reelId,'reel-2');
  await page.evaluate(async catalog=>{window.fetch=async()=>new Response(JSON.stringify(catalog));await window.reelsHarness.repository.refreshReels();},catalog);
  await waitPlayer(page,ids[2]);
  const corrupt=await open(t,null);await waitPlayer(corrupt,ids[0]);
});


test('footer retains source and reflection but removes channel and title; share freezes thumbnail and pauses until Play',async t=>{
  const page=await open(t);await waitPlayer(page,ids[1]);
  assert.equal(await page.getByText('Teacher',{exact:true}).count(),0);
  assert.equal(await page.getByText('Wisdom 1',{exact:true}).count(),0);
  assert.equal(await page.getByText('YouTube',{exact:true}).count(),1);
  assert.equal(await page.getByText('An admin reflection',{exact:true}).count(),1);
  await page.getByRole('button',{name:'Share',exact:true}).click();
  await page.waitForFunction(()=>window.reelsHarness.cards.length===1);
  assert.equal(await page.locator('[data-player]').count(),1);
  assert.equal(await page.getByRole('button',{name:'Share',exact:true}).isDisabled(),true);
  await page.evaluate(()=>window.reelsHarness.card.ready('file:///card.png'));
  await page.waitForFunction(()=>window.reelsHarness.shares.length===1);
  assert.equal(await page.locator('[data-player]').count(),1);
  const request=await page.evaluate(()=>window.reelsHarness.cards[0]);
  assert.equal(request.thumbnail,reels[1].youtube.thumbnail);
  assert.equal(JSON.stringify(request).includes('Teacher'),false);
  await page.getByRole('button',{name:'Play',exact:true}).click();await waitPlayer(page,ids[1]);
  assert.deepEqual(await remembered(page),{...cp(1),index:0});
});
test('rapid Share taps, stale capture after paging, and leaving during preparation cannot open a stale sheet',async t=>{
  const page=await open(t);await waitPlayer(page,ids[1]);
  await page.getByRole('button',{name:'Share',exact:true}).evaluate(button=>{button.click();button.click();});
  await page.waitForFunction(()=>window.reelsHarness.cards.length===1);
  await page.evaluate(()=>window.reelsHarness.oldCard=window.reelsHarness.card);
  await settle(page,2);
  await page.evaluate(()=>window.reelsHarness.oldCard.ready('file:///stale.png'));
  assert.deepEqual(await page.evaluate(()=>window.reelsHarness.shares),[]);
  await page.getByRole('button',{name:'Share',exact:true}).click();
  await page.waitForFunction(()=>window.reelsHarness.cards.length===2);
  await page.evaluate(()=>window.reelsHarness.focus(false));
  await page.evaluate(()=>window.reelsHarness.card.ready('file:///left.png'));
  assert.deepEqual(await page.evaluate(()=>window.reelsHarness.shares),[]);
});
test('share failure stays separate from playback, cancellation is normal and retry works',async t=>{
  const page=await open(t,cp(1),{holdShare:true});await waitPlayer(page,ids[1]);
  await page.getByRole('button',{name:'Share',exact:true}).click();
  await page.evaluate(()=>window.reelsHarness.card.ready('file:///card.png'));
  await page.waitForFunction(()=>!!window.reelsHarness.rejectShare);
  await page.evaluate(()=>window.reelsHarness.rejectShare(new DOMException('cancelled','AbortError')));
  await page.getByRole('button',{name:'Play',exact:true}).waitFor();
  assert.equal(await page.getByText('Could not share this reel.',{exact:true}).count(),0);
  await page.getByRole('button',{name:'Share',exact:true}).click();
  await page.evaluate(()=>window.reelsHarness.card.fail());
  await page.getByText('Could not share this reel.',{exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Retry',exact:true}).count(),0);
  await page.getByRole('button',{name:'Share',exact:true}).click();
  await page.evaluate(()=>window.reelsHarness.card.ready('file:///retry.png'));
  await page.waitForFunction(()=>window.reelsHarness.shares.length===2);
  await page.evaluate(()=>window.reelsHarness.rejectShare(Error('delivery failed')));
  await page.getByText('Could not share this reel.',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Play',exact:true}).click();await waitPlayer(page,ids[1]);
});
