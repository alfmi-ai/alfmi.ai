(function(){
  const DEFAULT_API_BASE='https://code-api.alfmi.ai';
  const apiBase=(window.ALFE_API_BASE||DEFAULT_API_BASE).replace(/\/+$/,'');

  function pathFromUrl(url){
    try{
      const u=new URL(url,window.location.origin);
      return u.pathname+u.search+u.hash;
    }catch(e){
      return typeof url==='string'?url:'';
    }
  }

  function shouldProxy(url){
    if(typeof url!=='string')return false;
    const path=pathFromUrl(url);
    return path.startsWith('/api/')||path==='/api'||path.startsWith('/vm_runs')||path.startsWith('/auth/')||path==='/logout'||path==='/support'||path.startsWith('/support/')||path==='/agent'||path.startsWith('/agent/');
  }

  function rewrite(url){
    if(typeof url!=='string')return url;
    if(!shouldProxy(url))return url;
    const u=new URL(url,window.location.origin);
    return apiBase+u.pathname+u.search+u.hash;
  }

  window.alfeBackendUrl=rewrite;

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

  document.addEventListener('submit',function(ev){
    const form=ev.target;
    if(!form||!form.getAttribute)return;
    const action=form.getAttribute('action')||'';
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
