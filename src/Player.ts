// src/Player.ts

export type PlayerState = "idle" | "run" | "jump";

// 64x64 frames, 3 rows (idle/run/jump)
const FRAME_WIDTH = 64;
const FRAME_HEIGHT = 64;
const DRAW_SCALE = 2; // 128px tall on screen

// columns per row (helps avoid blank frames)
const COLS_PER_ROW: number[] = [
  4, // row 0: idle (4 frames)
  6, // row 1: run  (6 frames)
  1, // row 2: jump (1 frame)
];

const ANIM_DEF: Record<
  PlayerState,
  { row: number; start: number; count: number; interval: number }
> = {
  idle: { row: 0, start: 0, count: 4, interval: 200 },
  run:  { row: 1, start: 0, count: 6, interval: 90  },
  jump: { row: 2, start: 0, count: 1, interval: 400 },
};

export class Player {
  x: number;
  y: number;
  width: number;
  height: number;

  vx = 0;
  vy = 0;
  speed = 0.35;
  maxSpeed = 4;
  jumpStrength = 10;
  gravity = 0.5;
  onGround = false;

  facing: 1 | -1 = 1;

  state: PlayerState = "idle";
  frameIndex = 0;
  frameTimer = 0;

  health = 100;
  maxHealth = 100;
  invincible = 0;

  image: HTMLImageElement;

  constructor(x: number, y: number, spriteSrc: string) {
    this.x = x;
    this.y = y;
    this.width = FRAME_WIDTH * DRAW_SCALE;
    this.height = FRAME_HEIGHT * DRAW_SCALE;

    this.image = new Image();
    this.image.src = spriteSrc;
  }

  private pickState() {
    if (!this.onGround) this.state = "jump";
    else if (Math.abs(this.vx) > 0.25) this.state = "run";
    else this.state = "idle";
  }

  takeDamage(amount: number) {
    if (this.invincible > 0) return;
    this.health -= amount;
    if (this.health < 0) this.health = 0;
    this.invincible = 600; // ms
  }

  update(dt: number, keys: Set<string>, groundY: number) {
    const right = keys.has("ArrowRight") || keys.has("d") || keys.has("D");
    const left  = keys.has("ArrowLeft")  || keys.has("a") || keys.has("A");

    if (right) { this.vx += this.speed * dt; this.facing = 1; }
    else if (left) { this.vx -= this.speed * dt; this.facing = -1; }
    else this.vx *= 0.9;

    if (this.vx > this.maxSpeed) this.vx = this.maxSpeed;
    if (this.vx < -this.maxSpeed) this.vx = -this.maxSpeed;

    const wantJump = keys.has(" ") || keys.has("Space") || keys.has("ArrowUp") || keys.has("w") || keys.has("W");
    if (wantJump && this.onGround) { this.vy = -this.jumpStrength; this.onGround = false; }

    this.vy += this.gravity;

    this.x += (this.vx * dt) / 16.67;
    this.y += (this.vy * dt) / 16.67;

    if (this.y >= groundY) { this.y = groundY; this.vy = 0; this.onGround = true; }

    this.pickState();
    const def = ANIM_DEF[this.state];
    const rowCols = COLS_PER_ROW[def.row] ?? def.count;

    this.frameTimer += dt;
    if (this.frameTimer > def.interval) {
      this.frameIndex = (this.frameIndex + 1) % Math.max(1, Math.min(def.count, rowCols - def.start));
      this.frameTimer = 0;
    }

    if (this.invincible > 0) this.invincible -= dt;
  }

  draw(ctx: CanvasRenderingContext2D, cameraX: number) {
    if (!this.image.complete) return;

    const def = ANIM_DEF[this.state];
    const col = def.start + this.frameIndex;
    const sx = col * FRAME_WIDTH;
    const sy = def.row * FRAME_HEIGHT;

    const dx = Math.round(this.x - cameraX);
    const dy = Math.round(this.y - this.height);

    ctx.save();
    if (this.facing === -1) {
      ctx.translate(dx + this.width / 2, 0);
      ctx.scale(-1, 1);
      ctx.translate(-(dx + this.width / 2), 0);
    }

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      this.image,
      sx, sy, FRAME_WIDTH, FRAME_HEIGHT,
      this.facing === -1 ? -dx - this.width : dx,
      dy,
      this.width, this.height
    );
    ctx.restore();
  }
}
