// src/Background.ts
//
// Seamless-tiling background with configurable crossfade.
// Each layer can choose its own overlap size and easing curve.

type Ease = "linear" | "easeIn" | "easeOut" | "easeInOut";

export class BackgroundLayer {
  image: HTMLImageElement;
  parallaxFactor: number;
  width: number;
  height: number;

  private ready = false;
  private failed = false;
  private srcPath: string;

  // options
  private overlap: number;
  private ease: Ease;

  // prebuilt buffers
  private bufFadeRight?: HTMLCanvasElement;
  private bufFadeLeft?: HTMLCanvasElement;

  constructor(
    src: string,
    parallaxFactor: number,
    canvasWidth: number,
    canvasHeight: number,
    options?: { overlap?: number; ease?: Ease }
  ) {
    this.srcPath = src;
    this.parallaxFactor = parallaxFactor;
    this.width = canvasWidth;
    this.height = canvasHeight;

    this.overlap = Math.max(40, options?.overlap ?? 160);
    this.ease = options?.ease ?? "linear";

    this.image = new Image();
    this.image.onload = () => {
      if (this.image.naturalWidth > 0) {
        this.ready = true;
        this.buildBuffers();
      } else {
        this.failed = true;
        console.error(`[BackgroundLayer] Loaded but broken image: ${this.srcPath}`);
      }
    };
    this.image.onerror = () => {
      this.failed = true;
      console.error(`[BackgroundLayer] Failed to load: ${this.srcPath}`);
    };
    this.image.src = src;
  }

  private easing(t: number): number {
    // t in [0..1] -> eased alpha
    switch (this.ease) {
      case "easeIn":     return t * t;
      case "easeOut":    return 1 - (1 - t) * (1 - t);
      case "easeInOut":  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      default:           return t;
    }
  }

  private buildBuffers() {
    if (!this.ready || this.failed) return;

    const makeBase = () => {
      const c = document.createElement("canvas");
      c.width = this.width;
      c.height = this.height;
      const cx = c.getContext("2d")!;
      cx.imageSmoothingEnabled = true;
      cx.drawImage(this.image, 0, 0, this.width, this.height);
      return c;
    };

    // Helper to apply a LEFT→RIGHT alpha mask with easing
    const applyMask = (ctx: CanvasRenderingContext2D, fadeLeft: boolean) => {
      const g = ctx.createLinearGradient(0, 0, this.width, 0);
      const steps = 12; // more steps = smoother curve
      for (let i = 0; i <= steps; i++) {
        const raw = i / steps;
        // map only inside the overlap band
        const x = raw * this.overlap;
        const pos = fadeLeft ? x / this.width : (this.width - this.overlap + x) / this.width;

        // fadeLeft: 0→overlap goes 0→1 ; fadeRight: width-overlap→width goes 1→0
        const t = this.easing(raw);
        const alpha = fadeLeft ? t : 1 - t;

        g.addColorStop(Math.min(1, Math.max(0, pos)), `rgba(0,0,0,${alpha})`);
      }
      // outside the band, keep fully opaque
      if (!fadeLeft) g.addColorStop((this.width - this.overlap - 1) / this.width, "rgba(0,0,0,1)");
      if (fadeLeft)  g.addColorStop((this.overlap + 1) / this.width, "rgba(0,0,0,1)");

      ctx.globalCompositeOperation = "destination-in";
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, this.width, this.height);
      ctx.globalCompositeOperation = "source-over";
    };

    // A) right edge fades OUT
    {
      const c = makeBase();
      const cx = c.getContext("2d")!;
      applyMask(cx, false);
      this.bufFadeRight = c;
    }

    // B) left edge fades IN
    {
      const c = makeBase();
      const cx = c.getContext("2d")!;
      applyMask(cx, true);
      this.bufFadeLeft = c;
    }
  }

  private stepWidth() {
    return this.width - this.overlap;
  }

  draw(ctx: CanvasRenderingContext2D, cameraX: number) {
    if (!this.ready || this.failed || !this.bufFadeRight || !this.bufFadeLeft) return;

    const step = this.stepWidth();
    const baseOffset = -(cameraX * this.parallaxFactor);
    let start = ((baseOffset % step) + step) % step;
    start -= step;

    for (let x = start; x < ctx.canvas.width + step; x += step) {
      try {
        ctx.drawImage(this.bufFadeRight, Math.round(x), 0);
        ctx.drawImage(this.bufFadeLeft, Math.round(x + step), 0);
      } catch (e) {
        console.error(`[BackgroundLayer] draw failed for ${this.srcPath}`, e);
      }
    }
  }
}
