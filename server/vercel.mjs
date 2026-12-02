/** Restore the public URL after the Vercel rewrite, retaining query/body/cookies. */
export function applicationRequest(request){
  const url=new URL(request.url),paths=url.searchParams.getAll('__campus_path');
  if(!paths.length)return request;
  const path=paths[0];
  if(paths.length!==1||!path.startsWith('/')||path.startsWith('//')||/[\\?#\u0000-\u001f]/.test(path))throw new TypeError('Chemin de requête invalide.');
  url.pathname=path;url.searchParams.delete('__campus_path');
  return new Request(url,{
    method:request.method,headers:request.headers,signal:request.signal,
    ...(!['GET','HEAD'].includes(request.method)&&request.body?{body:request.body,duplex:'half'}:{})
  });
}

export function createVercelHandler(worker,environment=()=>process.env){
  return {
    async fetch(request){
      let incoming;
      try{incoming=applicationRequest(request)}catch{
        return Response.json({error:'Chemin de requête invalide.'},{status:400,headers:{'Cache-Control':'no-store'}});
      }
      return worker.fetch(incoming,environment());
    }
  };
}
