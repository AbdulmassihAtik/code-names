if (new URL(location.href).searchParams.get('view')==='spy') {
  await import('./spy.mjs');
} else {
  await import('./app.mjs');
}
document.body.classList.add('ready');
