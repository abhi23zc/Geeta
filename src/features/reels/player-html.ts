export type ReelPlayerEvent = {
  token: string;
  type: "ready" | "playing" | "paused" | "ended" | "blocked" | "error" | "milestone";
  percentage?: 25 | 50 | 75;
  code?: number;
};
export function parseReelPlayerEvent(
  raw: string,
  token: string,
): ReelPlayerEvent | null {
  try {
    if (raw.length > 1000) return null;
    const v = JSON.parse(raw);
    return v.token === token &&
      ["ready", "playing", "paused", "ended", "blocked", "error", "milestone"].includes(
        v.type,
      ) &&
      (v.code === undefined || typeof v.code === "number") &&
      (v.type !== "milestone" || [25, 50, 75].includes(v.percentage))
      ? v
      : null;
  } catch {
    return null;
  }
}
export function reelPlayerHtml(videoId: string, token: string, origin: string, autoPlay = true) {
  if (
    !/^[\w-]{11}$/.test(videoId) ||
    !/^[\w-]+$/.test(token) ||
    !/^https?:\/\/[\w.:-]+$/.test(origin)
  )
    throw Error("Invalid reel player configuration");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><meta name="referrer" content="strict-origin-when-cross-origin"><style>html,body,#player{margin:0;width:100%;height:100%;background:#080b0e;overflow:hidden}iframe{border:0}</style></head><body><div id="player"></div><script>
  var player, finished=false, wantsPlay=${autoPlay ? "true" : "false"};
  function send(type,code,percentage){var msg=JSON.stringify({token:${JSON.stringify(token)},type:type,code:code,percentage:percentage});if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage(msg);else window.parent.postMessage(msg,${JSON.stringify(origin)});}
  window.reelPlay=function(){wantsPlay=true;if(player){finished=false;player.playVideo();}};
  window.reelPause=function(){wantsPlay=false;if(player)player.pauseVideo();};
  window.addEventListener('message',function(e){if(e.source!==window.parent||e.origin!==${JSON.stringify(origin)})return;var v=e.data;if(v&&v.token===${JSON.stringify(token)}){if(v.command==='play')window.reelPlay();if(v.command==='pause')window.reelPause();}});
  function onYouTubeIframeAPIReady(){player=new YT.Player('player',{width:'100%',height:'100%',videoId:${JSON.stringify(videoId)},playerVars:{playsinline:1,controls:1,autoplay:${autoPlay ? 1 : 0},origin:${JSON.stringify(origin)}},events:{onReady:function(){send('ready');if(wantsPlay)player.playVideo();else player.pauseVideo();},onStateChange:function(e){if(e.data===1){finished=false;send('playing');}else if(e.data===2)send('paused');else if(e.data===0&&!finished){finished=true;send('ended');}},onAutoplayBlocked:function(){send('blocked');},onError:function(e){send('error',e.data);}}});}
  var milestones=[25,50,75], sent={};
  setInterval(function(){
    if(!player||!player.getPlayerState||player.getPlayerState()!==1)return;
    var duration=player.getDuration(),time=player.getCurrentTime();
    if(duration<=0)return;
    milestones.forEach(function(mark){if(!sent[mark]&&time/duration>=mark/100){sent[mark]=true;send('milestone',undefined,mark);}});
  },500);
  var script=document.createElement('script');script.src='https://www.youtube.com/iframe_api';script.onerror=function(){send('error',5);};document.head.appendChild(script);
  </script></body></html>`;
}
