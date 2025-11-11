// src/Obstacle.ts
// Proportional, good-looking obstacles with optional sprite support.
// Now also exposes a precise hitbox for smarter collision.

export type ObstacleKind = "block" | "rock" | "crate";

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export class Obstacle {
  kind: ObstacleKind;
  x: number;           // world X (left)
  groundY: number;     // world Y (bottom sits on ground)

  // visual size
  drawW: number;
  drawH: number;

  // optional sprite
  private img?: HTMLImageElement;
  private imgReady = false;

  // collision padding (so hitbox is forgiving)
  private padX: number;
  private padY: number;

  constructor(args: {
    x: number;
    groundY: number;
    targetH?: number;       // target screen height in px
    widthRatio?: number;    // width = targetH * widthRatio
    kind?: ObstacleKind;
    spriteSrc?: string;
  }) {
    this.kind = args.kind ?? "block";
    this.x = args.x;
    this.groundY = args.groundY;

    const targetH = Math.max(40, Math.floor(args.targetH ?? 120));
    const widthRatio = Math.max(0.35, Math.min(1.2, args.widthRatio ?? 0.6));

    this.drawH = targetH;
    this.drawW = Math.floor(targetH * widthRatio);

    if (args.spriteSrc) {
      this.img = new Image();
      this.img.onload = () => (this.imgReady = this.img!.naturalWidth > 0);
      this.img.src = args.spriteSrc;
    }

    // slightly smaller hitbox than visuals
    this.padX = Math.floor(this.drawW * 0.12);
    this.padY = Math.floor(this.drawH * 0.08);
  }

  // ----- Hitbox helpers (world coordinates) -----
  getHitbox() {
    const hx = this.x + this.padX;
    const hw = this.drawW - this.padX * 2;
    const hyBottom = this.groundY - this.padY;
    const hh = this.drawH - this.padY * 2;
    const hyTop = hyBottom - hh;
    return { x: hx, w: hw, top: hyTop, bottom: hyBottom, h: hh };
  }

  draw(ctx: CanvasRenderingContext2D, cameraX: number) {
    const dx = Math.round(this.x - cameraX);
    const dy = Math.round(this.groundY - this.drawH);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    if (this.img && this.imgReady) {
      // soft drop shadow
      ctx.save();
      ctx.globalAlpha = 0.25;
      roundRect(ctx, dx + 6, dy + 8, this.drawW, this.drawH, 12);
      ctx.fillStyle = "#000";
      ctx.fill();
      ctx.restore();

      ctx.drawImage(this.img, dx, dy, this.drawW, this.drawH);
    } else {
      // nice modern block with gradient + subtle texture
      ctx.save();
      ctx.globalAlpha = 0.25;
      roundRect(ctx, dx + 6, dy + 8, this.drawW, this.drawH, 14);
      ctx.fillStyle = "#000";
      ctx.fill();
      ctx.restore();

      const g = ctx.createLinearGradient(0, dy, 0, dy + this.drawH);
      if (this.kind === "rock") {
        g.addColorStop(0, "#8b8f95");
        g.addColorStop(1, "#676c72");
      } else if (this.kind === "crate") {
        g.addColorStop(0, "#d9a35a");
        g.addColorStop(1, "#9b6c33");
      } else {
        g.addColorStop(0, "#c86f32");
        g.addColorStop(1, "#8a3f1a");
      }

      roundRect(ctx, dx, dy, this.drawW, this.drawH, 14);
      ctx.fillStyle = g;
      ctx.fill();

      // highlight
      ctx.globalAlpha = 0.18;
      roundRect(ctx, dx + 4, dy + 4, this.drawW - 8, Math.floor(this.drawH * 0.45), 10);
      ctx.fillStyle = "#fff";
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.restore();
  }

  // legacy AABB if you still need it somewhere
  intersects(px: number, py: number, pw: number, ph: number): boolean {
    const hb = this.getHitbox();
    return px < hb.x + hb.w && px + pw > hb.x && py - ph < hb.bottom && py > hb.top;
  }
}
