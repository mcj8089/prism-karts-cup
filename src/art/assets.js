/* 美术资源加载器：把 assets/images 下的透明 PNG / 材质图统一成 THREE 纹理
 * single.html 打包模式从 window.PK_IMG_DATA（base64）读取，完全离线可用 */
import * as THREE from 'three';

export const PKArt = {
  images: new Map(),
  textures: new Map(),
  list: [],

  /** 依据 index.html 中 PK_ASSET_LIST 或自动清单加载 */
  async init(names) {
    this.list = names.slice();
    const jobs = names.map((n) => this.load(n));
    await Promise.allSettled(jobs);
    return this;
  },
  load(name) {
    return new Promise((resolve) => {
      const embedded = window.PK_IMG_DATA && window.PK_IMG_DATA[name];
      const src = embedded || ('assets/images/' + name + '.png');
      const img = new Image();
      img.onload = () => { this.images.set(name, img); resolve(img); };
      img.onerror = () => resolve(null);
      img.src = src;
    });
  },
  get(name) { return this.images.get(name) || null; },

  /** 供 DOM <img> 使用：单文件打包模式取内嵌 base64，开发版取相对路径 */
  src(name, ext) {
    const embedded = window.PK_IMG_DATA && window.PK_IMG_DATA[name];
    return embedded || ('assets/images/' + name + (ext || '.png'));
  },
  /** 根目录素材（例如 post.jpg）的 src */
  rootSrc(file) {
    const embedded = window.PK_IMG_DATA && window.PK_IMG_DATA['root:' + file];
    return embedded || file;
  },
  /** 按 assets/images 下的名字加载，自动取内嵌数据或相对路径 */
  loadName(name, ext) {
    return new Promise((resolve) => {
      const embedded = window.PK_IMG_DATA && window.PK_IMG_DATA[name];
      const img = new Image();
      img.onload = () => { this.images.set(name, img); resolve(img); };
      img.onerror = () => resolve(null);
      img.src = embedded || ('assets/images/' + name + '.' + (ext || 'png'));
    });
  },
  loadRaw(key, url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => { this.images.set(key, img); resolve(img); };
      img.onerror = () => resolve(null);
      img.src = this.rootSrc(url);
    });
  },

  /** 取得可复用纹理；opts: { repeat:[x,y], srgb:true, flipY:false } */
  tex(name, opts) {
    const key = name + '|' + JSON.stringify(opts || {});
    if (this.textures.has(key)) return this.textures.get(key);
    const img = this.get(name);
    if (!img) return null;
    const t = new THREE.Texture(img);
    t.needsUpdate = true;
    t.colorSpace = THREE.SRGBColorSpace;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.anisotropy = 4;
    if (opts && opts.repeat) {
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(opts.repeat[0], opts.repeat[1]);
    } else {
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    }
    t.generateMipmaps = true;
    this.textures.set(key, t);
    return t;
  },
  /** 序列帧纹理数组，例如 fx_blast_0..4 */
  frames(prefix) {
    const out = [];
    for (let i = 0; i < 24; i++) {
      const n = prefix + '_' + i;
      if (!this.images.has(n)) break;
      const t = this.tex(n);
      if (t) out.push(t);
    }
    return out;
  },
  /** 生成一张纯色/渐变 canvas 纹理（用于光晕、阴影等程序化合成层） */
  canvasTexture(canvas) {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  },
};
