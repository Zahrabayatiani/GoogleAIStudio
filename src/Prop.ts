// src/Prop.ts
// Simple “scene props” to make hazards and rescues feel grounded in the world.

export type PropType = "barrel" | "campfire" | "dangerSign" | "stump" | "cage";

export class Prop {
  type: PropType;
  x: number;        // world x (left)
  groundY: number;  // world y (bottom sits on ground)
  w: number;
  h: number;

  // only for cages
  opened?: boolean;

  constructor(type: PropType, x: number, groundY: number, options?: { w?: number; h?: number; opened?: boolean }) {
    this.type = type;
    this.x = x;
    this.groundY = groundY;
    const defaults: Record<PropType, { w: number; h: number }> = {
      barrel:     { w: 48,  h: 64  },
      campfire:   { w: 70,  h: 40  },
      dangerSign: { w: 50,  h: 60  },
      stump:      { w: 80,  h: 40  },
      cage:       { w: 72,  h: 88  },
    };
    const d = defaults[type];
    this.w = Math.floor(options?.w ?? d.w);
    this.h = Math.floor(options?.h ?? d.h);
    if (type === "cage") this.opened = options?.opened ?? false;
  }

  get top() { return this.groundY - this.h; }
  get centerX() { return this.x + this.w / 2; }

  draw(ctx: CanvasRenderingContext2D, cameraX: number) {
    const dx = Math.round(this.x - cameraX);
    const dy = Math.round(this.groundY - this.h);

    ctx.save();
    ctx.imageSmoothingEnabled = false;

    // common shadow
    ctx.save();
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = "#000";
    ctx.beginPath();
    ctx.ellipse(dx + this.w / 2, dy + this.h, this.w * 0.45, this.h * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    switch (this.type) {
      case "barrel": {
        // metal barrel with toxic leak
        const r = 10;
        const g = ctx.createLinearGradient(0, dy, 0, dy + this.h);
        g.addColorStop(0, "#6f7a85");
        g.addColorStop(1, "#3a434a");
        // body
        ctx.fillStyle = g;
        roundRect(ctx, dx, dy, this.w, this.h, r);
        ctx.fill();
        // bands
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.fillRect(dx, dy + this.h * 0.25, this.w, 5);
        ctx.fillRect(dx, dy + this.h * 0.55, this.w, 5);
        // small green leak
        ctx.globalAlpha = 0.65;
        ctx.fillStyle = "rgba(80, 255, 120, 0.6)";
        ctx.beginPath();
        ctx.ellipse(dx + this.w * 0.7, dy + this.h * 0.65, 10, 14, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        break;
      }
      case "campfire": {
        // stones ring + logs (the flame itself is the hazard sprite)
        ctx.fillStyle = "#6b4a2d";
        ctx.fillRect(dx + this.w * 0.25, dy + this.h * 0.45, this.w * 0.5, 10);
        ctx.fillStyle = "#888";
        for (let i = 0; i < 5; i++) {
          const cx = dx + this.w * (0.2 + i * 0.15);
          const cy = dy + this.h * 0.8;
          ctx.beginPath();
          ctx.arc(cx, cy, 6 + (i % 2), 0, Math.PI * 2);
          ctx.fill();
        }
        break;
      }
      case "dangerSign": {
        // triangle warning sign
        ctx.fillStyle = "#f9d34a";
        ctx.beginPath();
        ctx.moveTo(dx + this.w / 2, dy);
        ctx.lineTo(dx + this.w, dy + this.h * 0.85);
        ctx.lineTo(dx, dy + this.h * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = "#6b4b00";
        ctx.lineWidth = 3;
        ctx.stroke();
        // exclamation
        ctx.fillStyle = "#6b4b00";
        ctx.fillRect(dx + this.w / 2 - 3, dy + this.h * 0.35, 6, 18);
        ctx.fillRect(dx + this.w / 2 - 3, dy + this.h * 0.60, 6, 6);
        // pole
        ctx.fillStyle = "#8b6a35";
        ctx.fillRect(dx + this.w / 2 - 3, dy + this.h * 0.85, 6, this.h * 0.3);
        break;
      }
      case "stump": {
        // tree stump
        const g = ctx.createLinearGradient(0, dy, 0, dy + this.h);
        g.addColorStop(0, "#c08a4a");
        g.addColorStop(1, "#8a5a2a");
        ctx.fillStyle = g;
        roundRect(ctx, dx, dy, this.w, this.h, 8);
        // rings
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = "#fff";
        ctx.fillRect(dx + 6, dy + 6, this.w - 12, 4);
        ctx.globalAlpha = 1;
        break;
      }
      case "cage": {
        // metal cage with bars; opened shows door bent
        ctx.strokeStyle = "#88909a";
        ctx.lineWidth = 3;
        roundRectPath(ctx, dx, dy, this.w, this.h, 8);
        ctx.stroke();
        // bars
        for (let i = 1; i <= 4; i++) {
          const bx = dx + (this.w * i) / 5;
          ctx.beginPath();
          ctx.moveTo(bx, dy + 6);
          ctx.lineTo(bx, dy + this.h - 6);
          ctx.stroke();
        }
        // door
        ctx.beginPath();
        if (this.opened) {
          // bent open to the right
          ctx.moveTo(dx + this.w - 8, dy + 10);
          ctx.lineTo(dx + this.w + 18, dy + this.h * 0.6);
          ctx.lineTo(dx + this.w - 8, dy + this.h - 10);
        } else {
          // closed door
          ctx.moveTo(dx + this.w - 8, dy + 10);
          ctx.lineTo(dx + this.w - 8, dy + this.h - 10);
        }
        ctx.stroke();
        break;
      }
    }

    ctx.restore();
  }
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  roundRectPath(ctx, x, y, w, h, r);
  // don't fill/stroke here; the caller handles it
}

function roundRectPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
