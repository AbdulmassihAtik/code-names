export function newToken(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('');
}

export async function roomRequest(token,data){
  const response=await fetch('/api/codenames/room',{
    method:'POST',headers:{'Content-Type':'application/json','X-Room-Token':token},
    body:JSON.stringify(data),signal:AbortSignal.timeout(8000)
  });
  const result=await response.json().catch(()=>null);
  if(!response.ok || !result)throw Object.assign(new Error('Room request failed'),{
    status:response.status,code:result?.error
  });
  return result;
}
