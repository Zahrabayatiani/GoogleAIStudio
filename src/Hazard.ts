// Animated hazards: FIRE + TOXIC with auto frame sizing and checkerboard key-out

export type HazardType = "fire" | "toxic";

class AnimatedSprite {
  img: HTMLImageElement;
  sheet?: HTMLCanvasElement; // processed (transparent) sheet to draw from

  frameW = 0;
  frameH = 0;
  frames: number;
  interval: number; // ms per frame

  // sizing
  private targetH?: number; // if set, scale is computed after load
  scale = 1;

  // anim state
  frame = 0;
  timer = 0;
  ready = false;

  // options
  private keyOutChecker: boolean;

  constructor(opts: {
    src: string;
    frames: number;
    interval: number;
    // If you know sizes, you can pass them; else they are auto-filled from the image
    frameW?: number;
    frameH?: number;
    scale?: number;
    targetH?: number;       // preferred on-screen height in px (auto-compute scale)
    keyOutChecker?: boolean; // remove baked checkerboard
  }) {
    this.frames = opts.frames;
    this.interval = opts.interval;
    this.frameW = opts.frameW ?? 0;
    this.frameH = opts.frameH ?? 0;
    this.scale = opts.scale ?? 1;
    this.targetH = opts.targetH;
    this.keyOutChecker = !!opts.keyOutChecker;

    this.img = new Image();
    this.img.onload = () => {
      const natW = this.img.naturalWidth;
      const natH = this.img.naturalHeight;

      if (!this.frameW || this.frameW <= 0) this.frameW = Math.floor(natW / this.frames);
      if (!this.frameH || this.frameH <= 0) this.frameH = natH; // 1 row

      // Build processed sheet (and optionally key-out checker)
      const c = document.createElement("canvas");
      c.width = natW;
      c.height = natH;
      const cx = c.getContext("2d")!;
      cx.imageSmoothingEnabled = true;
      cx.drawImage(this.img, 0, 0);

      if (this.keyOutChecker) {
        const imgData = cx.getImageData(0, 0, natW, natH);
        const d = imgData.data;
        // Remove "checkerboard" squares (two light greys) commonly baked by editors.
        // Any near-neutral gray in [190..235] becomes transparent.
        for (let i = 0; i < d.length; i += 4) {
          const r = d[i], g = d[i + 1], b = d[i + 2];
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const nearNeutral = (max - min) <= 6;
          if (nearNeutral && max >= 190 && max <= 235) {
            d[i + 3] = 0; // alpha
          }
        }
        cx.putImageData(imgData, 0, 0);
      }

      this.sheet = c;

      // compute scale from preferred target height (if provided)
      if (this.targetH && this.frameH > 0) {
        this.scale = this.targetH / this.frameH;
      }

      this.ready = natW > 0 && natH > 0;
      const expected = this.frameW * this.frames;
      if (expected !== natW) {
        console.warn(
          `[AnimatedSprite] Sheet width ${natW}px != frameW(${this.frameW})*frames(${this.frames})=${expected}px. Using auto-sliced frames.`
        );
      }
    };
    this.img.onerror = () => console.error(`[AnimatedSprite] Failed to load: ${opts.src}`);
    this.img.src = opts.src;
  }

  get drawW() { return this.frameW * this.scale; }
  get drawH() { return this.frameH * this.scale; }

  update(dt: number) {
    if (!this.ready) return;
    this.timer += dt;
    if (this.timer >= this.interval) {
      this.timer = 0;
      this.frame = (this.frame + 1) % this.frames;
    }
  }

  draw(ctx: CanvasRenderingContext2D, x: number, yBottom: number, blend?: "normal" | "lighter", alpha = 1) {
    if (!this.ready || !this.sheet) return;

    const sx = this.frame * this.frameW;
    const sy = 0;
    const dx = Math.round(x);
    const dy = Math.round(yBottom - this.drawH);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalAlpha = alpha;
    if (blend === "lighter") ctx.globalCompositeOperation = "lighter";

    ctx.drawImage(this.sheet, sx, sy, this.frameW, this.frameH, dx, dy, this.drawW, this.drawH);
    ctx.restore();
  }
}

export class Hazard {
  type: HazardType;
  x: number;       // world X (left)
  groundY: number; // world Y (bottom)
  damage: number;
  sprite: AnimatedSprite;

  // collision padding so visuals can extend beyond damage box
  private hitpadX: number;
  private hitpadY: number;

  constructor(type: HazardType, x: number, groundY: number, opts?: { src?: string }) {
    this.type = type;
    this.x = x;
    this.groundY = groundY;

    if (type === "fire") {
      // 🔥 Fire: auto-slice 1×8, remove checker, show ~150 px tall
      this.sprite = new AnimatedSprite({
        src: opts?.src ?? "/assets/hazards/fire_sprite.png",
        frames: 8,
        interval: 90,
        targetH: 150,
        keyOutChecker: true,
      });
      this.damage = 20;
      this.hitpadX = 10;
      this.hitpadY = 16;
    } else {
      // ☣️ Toxic: auto-slice 1×8, remove checker, show ~120 px tall, additive blend in draw()
      this.sprite = new AnimatedSprite({
        src: opts?.src ?? "/assets/hazards/toxic_sprite.png",
        frames: 8,
        interval: 120,
        targetH: 120,
        keyOutChecker: true,
      });
      this.damage = 8;
      this.hitpadX = 18;
      this.hitpadY = 22;
    }
  }

  update(dt: number) {
    this.sprite.update(dt);
  }

  draw(ctx: CanvasRenderingContext2D, cameraX: number) {
    const drawX = this.x - cameraX;
    if (this.type === "toxic") this.sprite.draw(ctx, drawX, this.groundY, "lighter", 0.9);
    else this.sprite.draw(ctx, drawX, this.groundY, "normal", 1);
  }

  // AABB vs player rect (px,py bottom), size pw×ph
  intersects(px: number, py: number, pw: number, ph: number): boolean {
    const w = this.sprite.drawW - this.hitpadX * 2;
    const h = this.sprite.drawH - this.hitpadY * 2;
    const hx = this.x + this.hitpadX;
    const hyBottom = this.groundY - this.hitpadY;
    const hyTop = hyBottom - h;
    return px < hx + w && px + pw > hx && py - ph < hyBottom && py > hyTop;
  }
}
