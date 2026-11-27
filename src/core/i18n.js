/* 多语言：语言由 config/game.config.js 控制，页面内不提供切换按钮 */
export const PKi18n = {
  lang: 'en',
  init() {
    const cfg = window.PK_CONFIG || {};
    this.lang = cfg.language === 'zh' ? 'zh' : 'en';
    document.documentElement.lang = this.lang === 'zh' ? 'zh-CN' : 'en';
  },
  t(key, vars) {
    const cur = window.PK_LOCALES[this.lang] || window.PK_LOCALES.en;
    let s = cur[key] !== undefined ? cur[key] : (window.PK_LOCALES.en[key] !== undefined ? window.PK_LOCALES.en[key] : key);
    if (vars && typeof s === 'string') for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  },
  arr(key) { const cur = window.PK_LOCALES[this.lang] || window.PK_LOCALES.en; return cur[key] || window.PK_LOCALES.en[key]; },
  apply(root) {
    const scope = root || document;
    scope.querySelectorAll('[data-i18n]').forEach((n) => {
      const v = this.t(n.getAttribute('data-i18n'));
      if (Array.isArray(v)) return;
      n.textContent = v;
    });
    scope.querySelectorAll('[data-i18n-ph]').forEach((n) => n.setAttribute('placeholder', this.t(n.getAttribute('data-i18n-ph'))));
  },
  /** 主题名 / 特殊能力名，按当前语言取 */
  themeName(idx) { return this.arr('themes')[idx] || ''; },
  powerName(idx) { return this.arr('powers')[idx] || ''; },
  driverName(idx) { return this.arr('drivers')[idx] || ''; },
};
