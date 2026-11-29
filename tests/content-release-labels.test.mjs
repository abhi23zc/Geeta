import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {teachingTitle,releaseTitle,releaseDateLabel,releasePublishedLabel,releaseLabel}=require('../shared/content.ts');
const practice={kind:'gita',chapter:10,verse:'20',theme:'The Self Within'};
test('teaching labels use references, retain Hindi and keep long text compact',()=>{
 assert.equal(teachingTitle(practice),'Geeta 10.20 · The Self Within');
 assert.equal(teachingTitle({...practice,referenceLabel:'भगवद्गीता १०.२०',theme:'आत्मा'}),'भगवद्गीता १०.२० · आत्मा');
 assert.equal(teachingTitle({...practice,kind:'mantra',theme:'Peace'}),'Mantra · Peace');
 assert.ok(teachingTitle({...practice,theme:'word '.repeat(100)}).length<110);
});
test('legacy releases are described as snapshots without inventing their original action',()=>{
 assert.match(releaseTitle({schedule:{'2026-11-19':practice}}),/Geeta 10.20.*Saved snapshot/);
 assert.equal(releaseTitle({schedule:{'2026-11-19':practice,'2026-11-20':practice}}),'2 teachings · Saved snapshot');
 assert.equal(releaseTitle({alarms:[{}]}),'Alarm music · Saved snapshot');
 assert.equal(releaseTitle({}),'Saved publication');
});
test('scheduled dates remain distinct from publication time and use explicit Indian timezone',()=>{
 const release={publishedAt:'2026-11-19T20:00:00Z',schedule:{'2026-11-25':practice},publication:{kind:'teaching',title:teachingTitle(practice),dates:['2026-11-21']}};
 assert.equal(releaseDateLabel(release),'For 21 Nov 2026');
 assert.match(releasePublishedLabel(release),/20 Nov 2026/);assert.match(releasePublishedLabel(release),/IST$/);
 assert.match(releaseLabel(release),/Geeta 10.20.*For 21 Nov 2026.*Published/);
 assert.equal(releasePublishedLabel({publishedAt:'invalid'}),'Publication time unavailable');
 assert.equal(releaseDateLabel({schedule:{invalid:practice}}),'');
 assert.equal(releaseDateLabel({schedule:{'2026-11-25':practice,'2026-11-19':practice}}),'For 19 Nov 2026 – 25 Nov 2026');
});
