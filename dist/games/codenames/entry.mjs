const view=new URL(location.href).searchParams.get('view');
if(view==='room'){
  await import('./join.mjs');
}else if (['spy','player'].includes(view)) {
  await import('./spy.mjs');
} else {
  await import('./app.mjs');
}
document.body.classList.add('ready');
