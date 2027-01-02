// Service worker на приложението imotpoint (PWA).
// Нарочно НЕ пази страници в кеша: обявите и цените се сменят постоянно
// и човек трябва винаги да вижда актуалното. Единствената работа тук е
// без интернет да покаже кратко съобщение вместо грешка на браузъра.
// По-късно тук ще дойдат и известията (push) за оферти и нови имоти.
const OFFLINE = `<!doctype html><html lang="bg"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Няма интернет</title><body style="margin:0;font-family:system-ui,sans-serif;background:#F7F9FC;color:#0F2B47;display:grid;place-items:center;min-height:100vh;text-align:center;padding:24px"><div><div style="font-size:22px;font-weight:700;margin-bottom:8px">Няма връзка с интернет</div><div style="color:#6B7A8C;margin-bottom:20px">Провери връзката и опитай пак.</div><button onclick="location.reload()" style="background:#2BB98C;color:#fff;border:0;border-radius:999px;padding:14px 28px;font-size:16px;font-weight:700">Опитай пак</button></div></body></html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(OFFLINE, {
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    ),
  );
});
