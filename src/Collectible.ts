// src/Collectible.ts
export type CollectibleKind = "squirrel";

export class Collectible {
  kind: CollectibleKind;
  x: number;
  y: number;
  width: number;
  height: number;

  frame = 0;
  timer = 0;
  interval = 110;
  frames = 6;
  row = 0;

  image?: HTMLImageElement;
  frameW = 64;
  frameH = 64;
  scale = 1.8;

  collected = false;
  pulseT = 0;

  constructor(kind: CollectibleKind, x: number, groundY: number, spriteSrc?: string) {
    this.kind = kind;
    this.width = this.frameW * this.scale;
    this.height = this.frameH * this.scale;
    this.x = x;
    this.y = groundY;

    if (spriteSrc) {
      const img = new Image();
      img.src = spriteSrc;
      this.image = img;
    }
  }

  update(dt: number) {
    if (this.collected) return;
    this.timer += dt;
    if (this.timer > this.interval) {
      this.frame = (this.frame + 1) % this.frames;
      this.timer = 0;
    }
    this.pulseT += dt * 0.005;
  }

  draw(ctx: CanvasRenderingContext2D, cameraX: number) {
    if (this.collected) return;
    const dx = Math.round(this.x - cameraX);
    const dy = Math.round(this.y - this.height);

    if (this.image && this.image.complete) {
      const sx = this.frame * this.frameW;
      const sy = this.row * this.frameH;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this.image, sx, sy, this.frameW, this.frameH, dx, dy, this.width, this.height);
      ctx.restore();
    } else {
      const r = (this.width * 0.35) * (1 + 0.07 * Math.sin(this.pulseT));
      ctx.save();
      ctx.translate(dx + this.width / 2, dy + this.height / 2 - 10);
      const grd = ctx.createRadialGradient(0, 0, r * 0.3, 0, 0, r);
      grd.addColorStop(0, "rgba(255,230,120,0.95)");
      grd.addColorStop(1, "rgba(255,170,0,0.8)");
      ctx.fillStyle = grd;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  intersects(px: number, py: number, pw: number, ph: number) {
    return px < this.x + this.width && px + pw > this.x && py - ph < this.y && py > this.y - this.height;
  }
}
