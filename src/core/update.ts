// 새 버전을 다 받으면 새로고침한다. 도구나 쉬는 시간 화면을 쓰는 중이면 첫 화면으로 돌아올 때까지 기다린다
export function reloadOnUpdate(sw: ServiceWorkerContainer | undefined = navigator.serviceWorker, reload = () => location.reload()): void {
  if (!sw?.controller) return; // 처음 온 브라우저는 이미 새 버전이다
  let done = false;
  const tryReload = () => {
    if (done || !/^(#\/?)?$/.test(location.hash) || document.querySelector('.break-overlay, [role="dialog"]')) return;
    done = true;
    reload();
  };
  sw.addEventListener('controllerchange', () => {
    tryReload();
    window.addEventListener('hashchange', tryReload);
  }, { once: true });
}
