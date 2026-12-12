import Phaser from 'phaser';
import { DISPLAY } from '../config/game';
import type { GameMap } from '../maps/loader';
import type { FurnitureDef, Rect, RoomDef } from '../maps/types';
import { Rng } from '../sim/rng';
import { FONT } from './ui';

type G = Phaser.GameObjects.Graphics;

/**
 * Draws the static house (floors, furniture, walls, room labels) once into a texture.
 * Returns an Image sized to the map in world units.
 */
export function createMapImage(scene: Phaser.Scene, map: GameMap): Phaser.GameObjects.Image {
  const key = `map-${map.def.id}`;
  if (!scene.textures.exists(key)) bakeMapTexture(scene, map, key);
  const tex = scene.textures.get(key);
  const src = tex.getSourceImage() as { width: number };
  const img = scene.add.image(0, 0, key).setOrigin(0, 0);
  img.setScale(map.width / src.width);
  return img;
}

function bakeMapTexture(scene: Phaser.Scene, map: GameMap, key: string) {
  const s = Math.min(DISPLAY.mapTextureScale, DISPLAY.maxTextureSize / map.width, DISPLAY.maxTextureSize / map.height);
  const w = Math.ceil(map.width * s);
  const h = Math.ceil(map.height * s);
  const dt = scene.textures.addDynamicTexture(key, w, h);
  if (!dt) throw new Error('Could not create map texture');
  const g = scene.make.graphics({}, false);
  g.setScale(s);
  drawMap(g, map);
  dt.draw(g, 0, 0);
  g.destroy();
  // Room labels
  for (const room of map.def.rooms) {
    const lx = room.label?.x ?? room.rect.x + room.rect.w / 2;
    const ly = room.label?.y ?? room.rect.y + room.rect.h / 2;
    const t = scene.make.text(
      {
        x: 0,
        y: 0,
        text: room.name.toUpperCase(),
        style: { fontFamily: FONT, fontSize: `${Math.round(22 * s)}px`, color: '#000000', fontStyle: 'bold' },
      },
      false,
    );
    t.setOrigin(0.5).setAlpha(0.16);
    dt.draw(t, lx * s, ly * s);
    t.destroy();
  }
}

export function drawMap(g: G, map: GameMap) {
  const def = map.def;
  g.fillStyle(def.outsideColor, 1);
  g.fillRect(0, 0, map.width, map.height);
  const rng = new Rng(1234);
  for (const room of def.rooms) drawFloor(g, room, rng);
  // Drop shadows for tall furniture first so they sit under everything.
  for (const f of def.furniture) {
    if (f.blocksVision && f.kind !== 'hedge') {
      g.fillStyle(0x000000, 0.28);
      g.fillRect(f.rect.x + 5, f.rect.y + 6, f.rect.w, f.rect.h);
    }
  }
  for (const f of def.furniture) drawFurniture(g, f, rng);
  // Walls
  for (const r of def.walls) {
    g.fillStyle(0x000000, 0.25);
    g.fillRect(r.x + 3, r.y + 4, r.w, r.h);
  }
  for (const r of def.walls) {
    g.fillStyle(def.wallColor, 1);
    g.fillRect(r.x, r.y, r.w, r.h);
  }
  for (const r of def.walls) {
    g.lineStyle(2, 0x5a6070, 1);
    g.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
  }
}

function drawFloor(g: G, room: RoomDef, rng: Rng) {
  const r = room.rect;
  g.fillStyle(room.floor, 1);
  g.fillRect(r.x, r.y, r.w, r.h);
  g.fillStyle(room.floorAlt, 1);
  g.lineStyle(1.5, room.floorAlt, 1);
  switch (room.pattern) {
    case 'wood': {
      const plank = 18;
      for (let y = r.y, row = 0; y < r.y + r.h; y += plank, row++) {
        g.lineBetween(r.x, y, r.x + r.w, y);
        const off = (row * 53) % 120;
        for (let x = r.x + off; x < r.x + r.w; x += 120) g.lineBetween(x, y, x, Math.min(y + plank, r.y + r.h));
      }
      break;
    }
    case 'tile': {
      const t = 32;
      for (let x = r.x; x <= r.x + r.w; x += t) g.lineBetween(x, r.y, x, r.y + r.h);
      for (let y = r.y; y <= r.y + r.h; y += t) g.lineBetween(r.x, y, r.x + r.w, y);
      break;
    }
    case 'checker': {
      const t = 32;
      for (let y = r.y, j = 0; y < r.y + r.h; y += t, j++)
        for (let x = r.x, i = 0; x < r.x + r.w; x += t, i++)
          if ((i + j) % 2 === 0) g.fillRect(x, y, Math.min(t, r.x + r.w - x), Math.min(t, r.y + r.h - y));
      break;
    }
    case 'carpet': {
      const n = Math.floor((r.w * r.h) / 260);
      for (let i = 0; i < n; i++) g.fillRect(r.x + rng.next() * r.w, r.y + rng.next() * r.h, 2, 2);
      break;
    }
    case 'concrete': {
      const n = Math.floor((r.w * r.h) / 400);
      for (let i = 0; i < n; i++) g.fillRect(r.x + rng.next() * r.w, r.y + rng.next() * r.h, 3, 3);
      g.lineStyle(2, 0x45484d, 0.8);
      for (let x = r.x + 128; x < r.x + r.w; x += 128) g.lineBetween(x, r.y, x, r.y + r.h);
      for (let y = r.y + 128; y < r.y + r.h; y += 128) g.lineBetween(r.x, y, r.x + r.w, y);
      break;
    }
    case 'stripes': {
      for (let k = -r.h; k < r.w; k += 22) {
        const x0 = r.x + Math.max(0, k);
        const y0 = r.y + Math.max(0, -k);
        const len = Math.min(r.w - Math.max(0, k), r.h - Math.max(0, -k));
        if (len > 0) g.lineBetween(x0, y0, x0 + len, y0 + len);
      }
      break;
    }
    case 'plain':
      break;
  }
}

function box(g: G, r: Rect, fill: number, stroke = 0x000000, strokeAlpha = 0.45, radius = 3) {
  g.fillStyle(fill, 1);
  g.fillRoundedRect(r.x, r.y, r.w, r.h, radius);
  g.lineStyle(2, stroke, strokeAlpha);
  g.strokeRoundedRect(r.x, r.y, r.w, r.h, radius);
}

function inset(r: Rect, d: number): Rect {
  return { x: r.x + d, y: r.y + d, w: Math.max(1, r.w - d * 2), h: Math.max(1, r.h - d * 2) };
}

function drawFurniture(g: G, f: FurnitureDef, rng: Rng) {
  const r = f.rect;
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2;
  const horizontal = r.w >= r.h;
  switch (f.kind) {
    case 'fridge':
      box(g, r, 0xe8ecef, 0x1a1a1a, 0.8);
      g.lineStyle(2, 0x9aa3ab, 1);
      g.lineBetween(r.x + 4, r.y + r.h * 0.35, r.x + r.w - 4, r.y + r.h * 0.35);
      g.fillStyle(0x9aa3ab, 1);
      g.fillRect(r.x + r.w - 10, r.y + r.h * 0.5, 4, r.h * 0.3);
      break;
    case 'shelf':
    case 'bookcase': {
      box(g, r, 0x6b4a2f, 0x1a1a1a, 0.9);
      const colors = [0xc0392b, 0x2e86c1, 0xf1c40f, 0x27ae60, 0x8e44ad, 0xe67e22, 0xecf0f1];
      const inner = inset(r, 4);
      if (horizontal) {
        for (let x = inner.x; x < inner.x + inner.w - 4; x += 7) {
          g.fillStyle(colors[rng.int(0, colors.length - 1)], 1);
          g.fillRect(x, inner.y, 5, inner.h);
        }
      } else {
        for (let y = inner.y; y < inner.y + inner.h - 4; y += 7) {
          g.fillStyle(colors[rng.int(0, colors.length - 1)], 1);
          g.fillRect(inner.x, y, inner.w, 5);
        }
      }
      break;
    }
    case 'wardrobe':
    case 'cabinet':
      box(g, r, f.kind === 'wardrobe' ? 0x5a3d26 : 0x7a5535, 0x1a1a1a, 0.9);
      g.lineStyle(2, 0x2d1d12, 1);
      if (horizontal) g.lineBetween(cx, r.y + 3, cx, r.y + r.h - 3);
      else g.lineBetween(r.x + 3, cy, r.x + r.w - 3, cy);
      g.fillStyle(0xd4b26a, 1);
      g.fillCircle(horizontal ? cx - 5 : cx, horizontal ? cy : cy - 5, 2.5);
      g.fillCircle(horizontal ? cx + 5 : cx, horizontal ? cy : cy + 5, 2.5);
      break;
    case 'car': {
      const c = f.color ?? 0x3d6fb6;
      g.fillStyle(0x111111, 1);
      const wheel = 14;
      g.fillRect(r.x - 4, r.y + 40, 8, wheel * 3);
      g.fillRect(r.x + r.w - 4, r.y + 40, 8, wheel * 3);
      g.fillRect(r.x - 4, r.y + r.h - 40 - wheel * 3, 8, wheel * 3);
      g.fillRect(r.x + r.w - 4, r.y + r.h - 40 - wheel * 3, 8, wheel * 3);
      g.fillStyle(c, 1);
      g.fillRoundedRect(r.x, r.y, r.w, r.h, 26);
      g.lineStyle(2, 0x000000, 0.7);
      g.strokeRoundedRect(r.x, r.y, r.w, r.h, 26);
      g.fillStyle(0x223344, 1);
      g.fillRoundedRect(r.x + 14, r.y + r.h * 0.22, r.w - 28, r.h * 0.16, 8);
      g.fillRoundedRect(r.x + 16, r.y + r.h * 0.66, r.w - 32, r.h * 0.12, 8);
      g.fillStyle(lighten(c, 0.15), 1);
      g.fillRoundedRect(r.x + 18, r.y + r.h * 0.4, r.w - 36, r.h * 0.24, 6);
      g.fillStyle(0xfff3b0, 1);
      g.fillRect(r.x + 14, r.y + 4, 22, 6);
      g.fillRect(r.x + r.w - 36, r.y + 4, 22, 6);
      break;
    }
    case 'counter':
      box(g, r, 0xe9e4da, 0x6b6357, 0.8, 2);
      g.fillStyle(0xd0c8b8, 1);
      for (let i = 0; i < 6; i++) g.fillCircle(r.x + rng.next() * r.w, r.y + rng.next() * r.h, 2);
      break;
    case 'stove':
      box(g, r, 0x2b2b2b, 0x000000, 0.9, 2);
      g.lineStyle(2, 0x777777, 1);
      g.strokeCircle(r.x + r.w * 0.3, r.y + r.h * 0.3, 7);
      g.strokeCircle(r.x + r.w * 0.7, r.y + r.h * 0.3, 7);
      g.strokeCircle(r.x + r.w * 0.3, r.y + r.h * 0.72, 7);
      g.strokeCircle(r.x + r.w * 0.7, r.y + r.h * 0.72, 7);
      break;
    case 'sink':
      box(g, r, 0xd6dde2, 0x555, 0.8);
      g.fillStyle(0x9fb0bb, 1);
      g.fillRoundedRect(r.x + 6, r.y + 6, r.w - 12, r.h - 12, 8);
      break;
    case 'table': {
      box(g, r, f.color ?? 0x8b5a33, 0x2a1a0e, 0.8, 6);
      g.fillStyle(0xffffff, 0.85);
      const n = Math.max(2, Math.floor((r.w * r.h) / 6000));
      for (let i = 0; i < n; i++) g.fillCircle(r.x + 16 + rng.next() * (r.w - 32), r.y + 14 + rng.next() * (r.h - 28), 7);
      break;
    }
    case 'bed': {
      box(g, r, 0x5c3b22, 0x1a1a1a, 0.8, 6);
      const blanket = f.color ?? 0x4f7fd6;
      const pillowSide = r.h >= r.w ? 'top' : 'left';
      g.fillStyle(blanket, 1);
      if (pillowSide === 'top') g.fillRoundedRect(r.x + 4, r.y + r.h * 0.3, r.w - 8, r.h * 0.68, 6);
      else g.fillRoundedRect(r.x + r.w * 0.3, r.y + 4, r.w * 0.68, r.h - 8, 6);
      g.fillStyle(0xf5f5f0, 1);
      if (pillowSide === 'top') {
        const pw = r.w > 130 ? (r.w - 20) / 2 : r.w - 16;
        g.fillRoundedRect(r.x + 8, r.y + 8, pw, r.h * 0.18, 6);
        if (r.w > 130) g.fillRoundedRect(r.x + 12 + pw, r.y + 8, pw, r.h * 0.18, 6);
      } else g.fillRoundedRect(r.x + 8, r.y + 8, r.w * 0.18, r.h - 16, 6);
      break;
    }
    case 'couch':
    case 'chair': {
      const c = f.color ?? 0x7a4a6b;
      box(g, r, darken(c, 0.25), 0x111111, 0.8, 8);
      g.fillStyle(c, 1);
      if (horizontal) {
        const n = f.kind === 'couch' ? 3 : 1;
        const cw = (r.w - 20) / n;
        for (let i = 0; i < n; i++) g.fillRoundedRect(r.x + 10 + i * cw + 2, r.y + r.h * 0.35, cw - 4, r.h * 0.55, 5);
      } else g.fillRoundedRect(r.x + r.w * 0.35, r.y + 10, r.w * 0.55, r.h - 20, 5);
      break;
    }
    case 'tub':
      box(g, r, 0xf4f7f9, 0x6b7a85, 0.8, 16);
      g.fillStyle(0xa7d3ea, 1);
      g.fillRoundedRect(r.x + 8, r.y + 10, r.w - 16, r.h - 20, 14);
      break;
    case 'toilet':
      g.fillStyle(0xf4f7f9, 1);
      g.fillRoundedRect(r.x, r.y, r.w, r.h * 0.35, 4);
      g.fillEllipse(cx, r.y + r.h * 0.65, r.w * 0.85, r.h * 0.7);
      g.lineStyle(2, 0x6b7a85, 0.8);
      g.strokeEllipse(cx, r.y + r.h * 0.65, r.w * 0.85, r.h * 0.7);
      break;
    case 'desk':
      box(g, r, 0x9b7048, 0x2a1a0e, 0.8);
      g.fillStyle(0x222831, 1);
      g.fillRect(cx - 16, r.y + 6, 32, 6);
      g.fillStyle(0xdddddd, 1);
      g.fillRect(cx - 12, r.y + r.h - 16, 24, 9);
      break;
    case 'dresser':
      box(g, r, 0x7d5535, 0x2a1a0e, 0.8);
      g.lineStyle(1.5, 0x3a2414, 1);
      for (let k = 1; k < 3; k++) g.lineBetween(r.x + (r.w * k) / 3, r.y + 3, r.x + (r.w * k) / 3, r.y + r.h - 3);
      break;
    case 'tv':
      box(g, r, 0x111317, 0x000000, 1, 2);
      g.fillStyle(0x2b4a6b, 1);
      g.fillRect(r.x + 10, r.y + 4, r.w - 20, r.h - 8);
      break;
    case 'washer':
      box(g, r, 0xf0f2f4, 0x555, 0.8, 4);
      g.lineStyle(3, 0x8899aa, 1);
      g.strokeCircle(cx, cy + 3, Math.min(r.w, r.h) * 0.3);
      break;
    case 'workbench':
      box(g, r, 0xa07a50, 0x2a1a0e, 0.8, 2);
      g.fillStyle(0x666b72, 1);
      g.fillRect(r.x + 10, r.y + 10, 30, 8);
      g.fillStyle(0xc0392b, 1);
      g.fillRect(r.x + 60, r.y + 18, 24, 10);
      break;
    case 'plant':
      g.fillStyle(0x8a4b2a, 1);
      g.fillCircle(cx, cy, Math.min(r.w, r.h) * 0.35);
      g.fillStyle(0x2f8f3a, 1);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        g.fillEllipse(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9, 14, 10);
      }
      break;
    case 'hedge': {
      // A clipped hedge row: dark base with overlapping leafy blobs.
      g.fillStyle(0x000000, 0.25);
      g.fillRoundedRect(r.x + 3, r.y + 4, r.w, r.h, Math.min(r.w, r.h) / 2);
      g.fillStyle(f.color ?? 0x356b30, 1);
      g.fillRoundedRect(r.x, r.y, r.w, r.h, Math.min(r.w, r.h) / 2);
      const step = Math.min(r.w, r.h) * 0.55;
      const len = horizontal ? r.w : r.h;
      for (let d = step * 0.6; d < len - step * 0.4; d += step) {
        const bx = horizontal ? r.x + d : cx;
        const by = horizontal ? cy : r.y + d;
        g.fillStyle(0x4f9a45, 1);
        g.fillCircle(bx + rng.range(-2, 2), by + rng.range(-3, 1), step * 0.62);
        g.fillStyle(0x6fbf5f, 0.8);
        g.fillCircle(bx - step * 0.18, by - step * 0.2, step * 0.25);
      }
      return; // rounded outline instead of the square "tall" outline
    }
    case 'bench': {
      // Weight bench seen from above: padded seat on a steel frame, barbell with plates across the head end.
      // Drawn in local (along, across) coordinates so it works in either orientation.
      const L = horizontal ? r.w : r.h;
      const W = horizontal ? r.h : r.w;
      const rectAt = (u: number, v: number, lu: number, lv: number) =>
        horizontal ? { x: r.x + u, y: r.y + v, w: lu, h: lv } : { x: r.x + v, y: r.y + u, w: lv, h: lu };
      const at = (u: number, v: number) => (horizontal ? { x: r.x + u, y: r.y + v } : { x: r.x + v, y: r.y + u });
      // shadow + frame
      g.fillStyle(0x000000, 0.22);
      const sh = rectAt(4, W * 0.22 + 3, L * 0.78, W * 0.56);
      g.fillRect(sh.x + 2, sh.y, sh.w, sh.h);
      const frame = rectAt(2, W * 0.42, L * 0.78, W * 0.16);
      g.fillStyle(0x3a3d42, 1);
      g.fillRect(frame.x, frame.y, frame.w, frame.h);
      // feet
      g.fillStyle(0x2a2c30, 1);
      for (const u of [4, L * 0.7]) {
        const foot = rectAt(u, W * 0.2, 6, W * 0.6);
        g.fillRect(foot.x, foot.y, foot.w, foot.h);
      }
      // padded seat with stitching
      const pad = rectAt(6, W * 0.2, L * 0.66, W * 0.6);
      g.fillStyle(f.color ?? 0x8a1f24, 1);
      g.fillRoundedRect(pad.x, pad.y, pad.w, pad.h, 5);
      g.lineStyle(1.5, 0x000000, 0.35);
      g.strokeRoundedRect(pad.x, pad.y, pad.w, pad.h, 5);
      g.lineStyle(1, 0xffffff, 0.18);
      const s0 = at(L * 0.3, W * 0.22);
      const s1 = at(L * 0.3, W * 0.78);
      g.lineBetween(s0.x, s0.y, s1.x, s1.y);
      // uprights holding the bar
      g.fillStyle(0x55595f, 1);
      for (const v of [W * 0.14, W * 0.78]) {
        const up = rectAt(L * 0.76, v, 7, W * 0.08);
        g.fillRect(up.x, up.y, up.w, up.h);
      }
      // barbell across the head end + plates
      const bar = rectAt(L * 0.8, 0, 3, W);
      g.fillStyle(0xb8bec7, 1);
      g.fillRect(bar.x, bar.y, bar.w, bar.h);
      g.fillStyle(0x1c1d20, 1);
      for (const v of [0, W - 7]) {
        const plate = rectAt(L * 0.8 - 6, v, 15, 7);
        g.fillRoundedRect(plate.x, plate.y, plate.w, plate.h, 2);
      }
      break;
    }
    case 'rack': {
      box(g, r, 0x50555c, 0x1a1a1a, 0.9);
      const n = Math.max(2, Math.floor((horizontal ? r.w : r.h) / 34));
      for (let i = 0; i < n; i++) {
        const t = (i + 0.5) / n;
        const px = horizontal ? r.x + r.w * t : cx;
        const py = horizontal ? cy : r.y + r.h * t;
        g.fillStyle(0x1c1d20, 1);
        g.fillCircle(px, py, Math.min(r.w, r.h) * 0.38);
        g.fillStyle(0x8a8f96, 1);
        g.fillCircle(px, py, Math.min(r.w, r.h) * 0.12);
      }
      break;
    }
    case 'crate':
      box(g, r, 0xb08850, 0x3a2414, 0.9, 2);
      g.lineStyle(3, 0x7a5a30, 1);
      g.lineBetween(r.x + 4, r.y + 4, r.x + r.w - 4, r.y + r.h - 4);
      g.lineBetween(r.x + r.w - 4, r.y + 4, r.x + 4, r.y + r.h - 4);
      break;
  }
  if (f.blocksVision) {
    // A bold outline marks tall furniture (it blocks sight).
    g.lineStyle(2.5, 0x0b0c10, 0.9);
    g.strokeRect(r.x, r.y, r.w, r.h);
  }
}

function lighten(c: number, t: number) {
  const r = (c >> 16) & 255,
    g = (c >> 8) & 255,
    b = c & 255;
  return (
    (Math.round(r + (255 - r) * t) << 16) | (Math.round(g + (255 - g) * t) << 8) | Math.round(b + (255 - b) * t)
  );
}

function darken(c: number, t: number) {
  const r = (c >> 16) & 255,
    g = (c >> 8) & 255,
    b = c & 255;
  return (Math.round(r * (1 - t)) << 16) | (Math.round(g * (1 - t)) << 8) | Math.round(b * (1 - t));
}
