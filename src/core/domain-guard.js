/* 域名锁：仅白名单域名运行；其他域名 3 秒后跳转 pipygames.com */
import { PKi18n } from './i18n.js';

export function PKinitDomainGuard() {
  const cfg = window.PK_DOMAINS;
  if (!cfg) return true;
  if (location.protocol === 'file:' && cfg.allowFileProtocol) return true;
  let host = location.hostname.toLowerCase();
  if (host.startsWith('www.')) host = host.slice(4);
  const ok = cfg.whitelist.some((d) => host === d.toLowerCase() || host.endsWith('.' + d.toLowerCase()));
  if (ok) return true;

  const secs = Math.ceil((cfg.redirectDelay || 3000) / 1000);
  const ov = document.createElement('div');
  ov.id = 'domain-block';
  ov.style.cssText = 'position:fixed;inset:0;z-index:99999;background:radial-gradient(circle at 50% 35%,#3b2168,#140a28 70%);display:flex;flex-direction:column;align-items:center;justify-content:center;color:#ffe9b0;font-family:Arial,sans-serif;text-align:center;padding:24px;';
  ov.innerHTML =
    '<div style="font-size:54px;margin-bottom:18px;filter:drop-shadow(0 6px 16px #000)">&#128296;</div>' +
    '<div style="font-size:22px;font-weight:800;margin-bottom:12px">' + PKi18n.t('domainMsg') + '</div>' +
    '<div style="font-size:14px;opacity:.8">' + cfg.redirectUrl + ' &middot; <span id="domain-cd">' + secs + 's</span></div>';
  document.body.appendChild(ov);
  let left = secs;
  const timer = setInterval(() => {
    left--; const n = document.getElementById('domain-cd');
    if (n) n.textContent = left + 's';
    if (left <= 0) clearInterval(timer);
  }, 1000);
  setTimeout(() => {
    try { top.location.href = cfg.redirectUrl; } catch (e) { location.href = cfg.redirectUrl; }
  }, cfg.redirectDelay || 3000);
  return false;
}
