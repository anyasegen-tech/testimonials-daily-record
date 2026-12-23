export default {
  async fetch(request,env) {
    try {
      const url=new URL(request.url);
      if(url.pathname.startsWith('/api/'))return await api(request,env);
      const common={'cache-control':'no-store','x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin','content-security-policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'self'; object-src 'none'; base-uri 'none'; form-action 'self'"};
      if(url.pathname==='/sync.js')return new Response(syncScript,{headers:{...common,'content-type':'text/javascript; charset=utf-8'}});
      if(url.pathname==='/'&&['GET','HEAD'].includes(request.method))return new Response(request.method==='HEAD'?null:page,{headers:{...common,'content-type':'text/html; charset=utf-8'}});
      return new Response('Not found',{status:404});
    } catch(error) {console.error('Request failed',error.message);return new Response(JSON.stringify({error:'Shared storage is temporarily unavailable. Your unsaved edits remain on this device.'}),{status:503,headers:{'content-type':'application/json','cache-control':'no-store'}});}
  }
};
