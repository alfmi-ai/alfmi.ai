(function(){
  const DEFAULT_API_BASE='https://chat-api.alfmir.net';
  const apiBase=(window.AURORA_API_BASE||DEFAULT_API_BASE).replace(/\/+$/,'');

  function stringUrl(value){
    if(typeof value==='string')return value;
    if(value&&typeof value.url==='string')return value.url;
    return '';
  }

  function pathFromUrl(url){
    try{
      const u=new URL(url,window.location.origin);
      return u.pathname+u.search+u.hash;
    }catch(e){
      return typeof url==='string'?url:'';
    }
  }

  function shouldProxy(url){
    const raw=stringUrl(url);
    if(!raw)return false;
    if(/^https?:\/\//i.test(raw)){
      try{return new URL(raw).origin===apiBase;}catch(e){return false;}
    }
    const path=pathFromUrl(raw);
    return path.startsWith('/api/')||path==='/api'||
      path.startsWith('/auth/')||path==='/logout'||
      path==='/new'||path.startsWith('/new?')||
      path==='/search'||path.startsWith('/search?')||
      path==='/aurora-config.js'||path==='/session.js'||
      path.startsWith('/ProjectView/api/');
  }

  function rewrite(url){
    if(typeof url!=='string')return url;
    if(!shouldProxy(url))return url;
    const u=new URL(url,window.location.origin);
    return apiBase+u.pathname+u.search+u.hash;
  }

  window.auroraBackendUrl=rewrite;

  const originalFetch=window.fetch;
  if(typeof originalFetch==='function'){
    window.fetch=function(input,init){
      if(typeof input==='string'){
        const proxied=shouldProxy(input);
        return originalFetch.call(this,rewrite(input),proxied?{...(init||{}),mode:'cors',credentials:'include'}:init);
      }
      if(input&&typeof input.url==='string'&&shouldProxy(input.url)){
        const next=new Request(rewrite(input.url),input);
        return originalFetch.call(this,next,{...(init||{}),credentials:'include',mode:'cors'});
      }
      return originalFetch.call(this,input,init);
    };
  }

  const OriginalXHR=window.XMLHttpRequest;
  if(OriginalXHR){
    window.XMLHttpRequest=function(){
      const xhr=new OriginalXHR();
      const open=xhr.open;
      xhr.open=function(method,url){
        const proxied=shouldProxy(url);
        arguments[1]=rewrite(url);
        const result=open.apply(xhr,arguments);
        if(proxied) xhr.withCredentials=true;
        return result;
      };
      return xhr;
    };
  }

  const OriginalEventSource=window.EventSource;
  if(OriginalEventSource){
    window.EventSource=function(url,config){
      if(shouldProxy(url)){
        return new OriginalEventSource(rewrite(url),{...(config||{}),withCredentials:true});
      }
      return new OriginalEventSource(url,config);
    };
    window.EventSource.prototype=OriginalEventSource.prototype;
  }

  document.addEventListener('submit',function(ev){
    const form=ev.target;
    if(!form||!form.getAttribute)return;
    const action=form.getAttribute('action')||window.location.pathname;
    if(shouldProxy(action))form.setAttribute('action',rewrite(action));
  },true);

  document.addEventListener('click',function(ev){
    const a=ev.target&&ev.target.closest?ev.target.closest('a[href]'):null;
    if(!a)return;
    const href=a.getAttribute('href')||'';
    if(!shouldProxy(href))return;
    ev.preventDefault();
    window.location.href=rewrite(href);
  },true);
})();
