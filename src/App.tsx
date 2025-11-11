// src/App.tsx
import React, { useEffect, useRef } from "react";
import "./index.css";
import { BackgroundLayer } from "./Background";
import { Player } from "./Player";
import { Obstacle } from "./Obstacle";
import { Hazard } from "./Hazard";
import { Collectible } from "./Collectible";
import { Prop } from "./Prop";

const GROUND_MARGIN = 50; // physics ground offset (not drawn)

type Particle = { x: number; y: number; vx: number; vy: number; life: number; max: number };

type CagePair = { cage: Prop; squirrel: Collectible };

const App: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const playerRef = useRef<Player | null>(null);
  const backgroundLayers = useRef<BackgroundLayer[]>([]);
  const obstacles = useRef<Obstacle[]>([]);
  const hazards = useRef<Hazard[]>([]);
  const collectibles = useRef<Collectible[]>([]);
  const particles = useRef<Particle[]>([]);
  const propsRef = useRef<Prop[]>([]);
  const cagesRef = useRef<CagePair[]>([]);

  const pressedKeys = useRef<Set<string>>(new Set());

  const cameraX = useRef(0);
  const shake = useRef(0);
  const score = useRef(0);
  const rescued = useRef(0);

  const checkpointX = useRef(80);

  const message = useRef<string>("");
  const messageTimer = useRef(0);

  const lastTime = useRef(0);
  const animId = useRef<number | null>(null);

  const resize = () => {
    const canvas = canvasRef.current!;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;

    // Seamless (cross-faded) parallax layers
    backgroundLayers.current = [
      new BackgroundLayer("/assets/sky_bg.png", 0.1, canvas.width, canvas.height, { overlap: 160, ease: "easeInOut" }),
      new BackgroundLayer("/assets/forest_mid.png", 0.3, canvas.width, canvas.height, { overlap: 280, ease: "easeInOut" }),
      new BackgroundLayer("/assets/forest_front.png", 0.6, canvas.width, canvas.height, { overlap: 160, ease: "easeInOut" }),
    ];
  };

  useEffect(() => {
    const canvas = canvasRef.current!;
    resize();
    window.addEventListener("resize", resize);

    const groundY = canvas.height - GROUND_MARGIN;

    // ---- PLAYER ----
    playerRef.current = new Player(checkpointX.current, groundY, "/assets/player_sprite.png");

    // ---- SCENE PROPS (make world believable) ----
    propsRef.current = [];
    // a stump you can hop over
    propsRef.current.push(new Prop("stump", 650, groundY, { w: 85, h: 42 }));
    // leaking barrel + danger sign → toxic gas makes sense
    const barrelX = 1680;
    propsRef.current.push(new Prop("barrel", barrelX, groundY, { w: 54, h: 70 }));
    propsRef.current.push(new Prop("dangerSign", barrelX - 90, groundY, { w: 50, h: 60 }));
    // campfire → flame makes sense
    const fireX = 2480;
    propsRef.current.push(new Prop("campfire", fireX, groundY, { w: 70, h: 40 }));
    // cage → squirrel rescue requires interaction
    const cageX = 3200;
    const cage = new Prop("cage", cageX, groundY, { w: 76, h: 92, opened: false });
    propsRef.current.push(cage);

    // ---- SMALL, PROPORTIONAL OBSTACLES ----
    const ph = playerRef.current!.height;
    obstacles.current = [
      new Obstacle({ x: 900,  groundY, targetH: Math.round(ph * 0.45), widthRatio: 0.40, kind: "rock" }),
      new Obstacle({ x: 1150, groundY, targetH: Math.round(ph * 0.50), widthRatio: 0.42, kind: "crate" }),
      new Obstacle({ x: 1950, groundY, targetH: Math.round(ph * 0.55), widthRatio: 0.45, kind: "block" }),
    ];

    // ---- ANIMATED HAZARDS (now aligned with props) ----
    hazards.current = [
      new Hazard("toxic", barrelX + 10, groundY),  // gas rising from the leaking barrel
      new Hazard("fire", fireX + 4, groundY),      // fire on the campfire
    ];

    // ---- COLLECTIBLES ----
    // Squirrel is inside the cage → cannot collect until cage is opened with 'E'
    collectibles.current = [];
    const squirrel = new Collectible("squirrel", cageX + 6, groundY);
    cagesRef.current = [{ cage, squirrel }];
    collectibles.current.push(squirrel);

    // ---- INPUT ----
    const onKeyDown = (e: KeyboardEvent) => {
      pressedKeys.current.add(e.key);
      if (e.code === "Space") e.preventDefault();
    };
    const onKeyUp = (e: KeyboardEvent) => {
      pressedKeys.current.delete(e.key);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);

    // ---- GAME LOOP ----
    const loop = (time: number) => {
      const dt = lastTime.current ? time - lastTime.current : 16.67;
      lastTime.current = time;

      const canvas = canvasRef.current!;
      const ctx = canvas.getContext("2d")!;
      const groundY = canvas.height - GROUND_MARGIN;
      const player = playerRef.current!;

      const prevY = player.y;

      // UPDATE
      player.update(dt, pressedKeys.current, groundY);
      hazards.current.forEach(h => h.update(dt));
      collectibles.current.forEach(c => c.update(dt));

      // Camera follow (soft)
      const desired = player.x - canvas.width * 0.3;
      cameraX.current += (desired - cameraX.current) * 0.1;
      if (cameraX.current < 0) cameraX.current = 0;

      // Score from distance
      score.current = Math.floor(cameraX.current / 10);

      // ----- COLLISION: land on top / head bump -----
      for (const obs of obstacles.current) {
        const hb = obs.getHitbox();

        const playerLeft = player.x;
        const playerRight = player.x + player.width;
        const horizontalOverlap = playerRight > hb.x && playerLeft < hb.x + hb.w;

        const prevBottom = prevY;
        const currBottom = player.y;
        const prevTop = prevY - player.height;
        const currTop = player.y - player.height;

        // Land on top
        const crossedTop = prevBottom <= hb.top && currBottom >= hb.top && player.vy >= 0;
        if (horizontalOverlap && crossedTop) {
          player.y = hb.top;
          player.vy = 0;
          player.onGround = true;
        }

        // Head bump
        const crossedBottom = prevTop >= hb.bottom && currTop <= hb.bottom && player.vy < 0;
        if (horizontalOverlap && crossedBottom) {
          player.y = hb.bottom + player.height + 0.01;
          player.vy = 0.1;
        }
      }

      // ----- Sideways collision only when feet are not clearly above top -----
      for (const obs of obstacles.current) {
        const hb = obs.getHitbox();
        const playerLeft = player.x, playerRight = player.x + player.width;
        const playerTop = player.y - player.height, playerBottom = player.y;

        const horizontalOverlap = playerRight > hb.x && playerLeft < hb.x + hb.w;
        const verticalOverlap = playerTop < hb.bottom && playerBottom > hb.top;
        const sideRelevant = playerBottom > hb.top + 2;

        if (horizontalOverlap && verticalOverlap && sideRelevant) {
          const fromLeft = (player.x + player.width / 2) < (hb.x + hb.w / 2);
          player.x = fromLeft ? hb.x - player.width - 0.5 : hb.x + hb.w + 0.5;
          player.vx = 0;
        }
      }

      // Hazards: damage
      for (const h of hazards.current) {
        if (h.intersects(player.x, player.y, player.width, player.height)) {
          player.takeDamage(h.damage);
          shake.current = 10;
        }
      }

      // ----- Cage interaction: press E to open, then rescue squirrel -----
      for (const pair of cagesRef.current) {
        const { cage, squirrel } = pair;
        const near = Math.abs((player.x + player.width / 2) - cage.centerX) < 70 && Math.abs(player.y - cage.groundY) < 60;
        const wantsOpen = pressedKeys.current.has("e") || pressedKeys.current.has("E");

        if (!cage.opened && near && wantsOpen) {
          cage.opened = true;
          message.current = "Cage opened!";
          messageTimer.current = 1200;
        }

        // If cage not opened, squirrel cannot be collected
        if (!cage.opened) {
          // block pickup by moving squirrel slightly "inside"
          // (we don't change its draw, only disable pickup below)
        }
      }

      // Death → respawn at checkpoint
      if (player.health <= 0) {
        player.health = player.maxHealth;
        player.x = checkpointX.current;
        player.y = groundY;
        player.vx = 0;
        player.vy = 0;
        shake.current = 0;
      }

      // Collectible pickup (respect cage lock)
      for (const c of collectibles.current) {
        // Is this squirrel paired with a closed cage?
        const pair = cagesRef.current.find(p => p.squirrel === c);
        const locked = pair ? !pair.cage.opened : false;

        if (!c.collected && !locked && c.intersects(player.x, player.y, player.width, player.height)) {
          c.collected = true;
          rescued.current += 1;
          score.current += 150;

          message.current = "Rescued a squirrel! +150";
          messageTimer.current = 1800;

          // particle burst
          const cx = c.x;
          const cy = c.y - c.height * 0.6;
          for (let i = 0; i < 24; i++) {
            const a = (Math.PI * 2 * i) / 24;
            particles.current.push({
              x: cx,
              y: cy,
              vx: Math.cos(a) * (2 + Math.random() * 3),
              vy: Math.sin(a) * (2 + Math.random() * 3) - 1.5,
              life: 400 + Math.random() * 300,
              max: 700,
            });
          }
        }
      }

      // particles update
      particles.current = particles.current.filter(p => (p.life -= dt) > 0);
      for (const p of particles.current) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.02;
      }

      if (messageTimer.current > 0) messageTimer.current -= dt;
      if (messageTimer.current < 0) messageTimer.current = 0;

      // DRAW
      const ctx2 = ctx;
      ctx2.clearRect(0, 0, canvas.width, canvas.height);

      // Screen shake
      if (shake.current > 0) {
        const dx = (Math.random() - 0.5) * shake.current;
        const dy = (Math.random() - 0.5) * shake.current;
        ctx2.save();
        ctx2.translate(dx, dy);
        shake.current -= 0.5;
      }

      // Parallax background
      backgroundLayers.current.forEach(layer => layer.draw(ctx2, cameraX.current));

      // Props first (behind hazards/collectibles where needed)
      propsRef.current.forEach(p => p.draw(ctx2, cameraX.current));

      // Obstacles / Hazards / Collectibles
      obstacles.current.forEach(o => o.draw(ctx2, cameraX.current));
      hazards.current.forEach(h => h.draw(ctx2, cameraX.current));
      collectibles.current.forEach(c => c.draw(ctx2, cameraX.current));

      // particles
      for (const p of particles.current) {
        const alpha = Math.max(0, p.life / p.max);
        ctx2.fillStyle = `rgba(255,255,255,${alpha})`;
        ctx2.fillRect(Math.round(p.x - cameraX.current), Math.round(p.y), 3, 3);
      }

      // Player
      player.draw(ctx2, cameraX.current);

      // HUD
      ctx2.fillStyle = "rgba(0,0,0,0.6)";
      ctx2.fillRect(20, 20, 320, 140);
      ctx2.fillStyle = "white";
      ctx2.font = "24px sans-serif";
      ctx2.fillText("Score: " + score.current, 35, 55);
      ctx2.fillText("Health: " + player.health, 35, 85);
      ctx2.fillText("Rescued: " + rescued.current, 35, 115);

      // Context prompt near cage
      for (const pair of cagesRef.current) {
        const cage = pair.cage;
        const near = Math.abs((player.x + player.width / 2) - cage.centerX) < 70 && Math.abs(player.y - cage.groundY) < 60;
        if (!cage.opened && near) {
          const msg = "Press E to open cage";
          ctx2.save();
          ctx2.font = "22px sans-serif";
          const w = ctx2.measureText(msg).width + 24;
          const x = Math.round((cage.centerX - cameraX.current) - w / 2);
          const y = Math.round(cage.top - 18);
          ctx2.fillStyle = "rgba(0,0,0,0.6)";
          ctx2.fillRect(x, y - 26, w, 32);
          ctx2.fillStyle = "#fff";
          ctx2.fillText(msg, x + 12, y - 6);
          ctx2.restore();
        }
      }

      // pickup / status messages
      if (messageTimer.current > 0 && message.current) {
        const t = messageTimer.current / 1800;
        const alpha = Math.min(1, t * 2);
        ctx2.save();
        ctx2.globalAlpha = alpha;
        const msg = message.current;
        ctx2.font = "28px sans-serif";
        const w = ctx2.measureText(msg).width + 40;
        const x = (canvas.width - w) / 2;
        ctx2.fillStyle = "rgba(0,0,0,0.6)";
        ctx2.fillRect(x, 30, w, 52);
        ctx2.fillStyle = "white";
        ctx2.fillText(msg, x + 20, 65);
        ctx2.restore();
      }

      if (shake.current > 0) ctx2.restore();

      animId.current = requestAnimationFrame(loop);
    };

    animId.current = requestAnimationFrame(loop);

    return () => {
      if (animId.current) cancelAnimationFrame(animId.current);
      window.removeEventListener("resize", resize);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
    };
  }, []);

  return <canvas ref={canvasRef} style={{ display: "block" }} />;
};

export default App;
