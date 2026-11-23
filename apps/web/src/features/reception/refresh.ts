const eventName = "rms-reception-refresh";
export function subscribeReceptionRefresh(refresh: () => Promise<unknown>) {
  const listener = (event: Event) => {
    const tasks = (event as CustomEvent<Promise<unknown>[]>).detail;
    tasks.push(refresh());
  };
  window.addEventListener(eventName, listener);
  return () => window.removeEventListener(eventName, listener);
}
export async function refreshReception() {
  const tasks: Promise<unknown>[] = [];
  window.dispatchEvent(new CustomEvent(eventName, { detail: tasks }));
  await Promise.allSettled(tasks);
}
