if (['spy','player'].includes(new URL(location.href).searchParams.get('view'))) {
  await import('./spy.mjs');
} else {
  await import('./app.mjs');
}
document.body.classList.add('ready');
