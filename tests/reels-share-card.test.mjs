import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
const require=createRequire(new URL('../admin/package.json',import.meta.url));
const {build}=require('esbuild');const {chromium}=require('playwright');
const root=resolve(import.meta.dirname,'..');
const capturePath=resolve(root,'node_modules/react-native-view-shot/src/RNViewShot.web.ts');
const {outputFiles}=await build({stdin:{contents:`import React from 'react';import {createRoot} from 'react-dom/client';import {ReelShareCard} from './src/features/reels/share-card';createRoot(document.getElementById('root')).render(<ReelShareCard request={window.request} onReady={uri=>window.card=uri} onError={error=>window.failure=String(error)}/>);`,resolveDir:root,loader:'jsx'},bundle:true,write:false,format:'iife',jsx:'automatic',define:{'process.env.NODE_ENV':'"production"'},plugins:[{name:'card-web',setup(b){
  b.onResolve({filter:/^react-native$/},()=>({path:require.resolve('react-native-web',{paths:[root]})}));
  b.onResolve({filter:/^\.\/sharing$/},()=>({path:'capture',namespace:'fixture'}));
  b.onLoad({filter:/.*/,namespace:'fixture'},()=>({contents:`import capture from ${JSON.stringify(capturePath)};export const captureShareCard=ref=>capture.captureRef(ref.current,{format:'png',result:'data-uri'});`,resolveDir:root}));
  b.onResolve({filter:/^react($|\/)|^react-dom\//},args=>({path:require.resolve(args.path,{paths:[root]})}));
}}]});
let browser;
test.before(async()=>browser=await chromium.launch({headless:true}));test.after(async()=>browser?.close());
for(const kind of ['landscape','portrait','unavailable','broken','timeout','long-copy'])test(`card captures ${kind} thumbnail and complete text without cropping`,async t=>{
  const page=await browser.newPage({viewport:{width:500,height:1100}});t.after(()=>page.close());
  await page.route('https://thumbnail.test/**', route => kind === 'broken' ? route.abort() : undefined);
  await page.setContent('<div id="root"></div>');
  await page.evaluate(kind=>{
    const canvas=document.createElement('canvas');canvas.width=kind==='portrait'?180:480;canvas.height=kind==='portrait'?320:270;
    const c=canvas.getContext('2d');c.fillStyle='#146561';c.fillRect(0,0,canvas.width,canvas.height);
    c.fillStyle='#ffb36d';c.fillRect(0,0,canvas.width,12);c.fillRect(0,canvas.height-12,canvas.width,12);
    c.fillStyle='white';c.font='20px sans-serif';c.fillText('Official thumbnail',8,55);
    window.request={token:1,thumbnail:kind==='unavailable'?'':['broken','timeout'].includes(kind)?'https://thumbnail.test/image.png':canvas.toDataURL(),tagline:kind==='long-copy'?'आरंभ पर आध्यात्मिक ज्ञान खोजें। अपने जीवन में शांति और प्रेरणा पाएँ। Discover spiritual wisdom on Aarambh. A daily moment of reflection, connection and wisdom.':'Discover spiritual wisdom on Aarambh.',unavailable:'Thumbnail unavailable'};
  },kind);
  await page.addScriptTag({content:outputFiles[0].text});
  await page.waitForFunction(()=>window.card||window.failure,null,{timeout:15000});
  assert.equal(await page.evaluate(()=>window.failure),undefined);
  const dimensions=await page.evaluate(async()=>{
    const image=new Image();image.id='preview';image.src=window.card;await image.decode();document.body.append(image);return {width:image.naturalWidth,height:image.naturalHeight};
  });
  assert.equal(dimensions.width,360);assert.ok(dimensions.height>=480);assert.ok(dimensions.height>dimensions.width);
  await page.locator('#preview').screenshot({path:`/private/tmp/geeta-reel-card-${kind}.png`});
  const source=await page.getByText('Source: YouTube',{exact:true}).count();assert.equal(source,1);
  if(['unavailable','broken','timeout'].includes(kind))assert.equal(await page.getByText('Thumbnail unavailable',{exact:true}).count(),1);
  if(kind==='long-copy')assert.ok(dimensions.height>550);
});
