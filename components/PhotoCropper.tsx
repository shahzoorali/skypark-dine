'use client';

import { useEffect, useRef, useState } from 'react';

const MAX_ZOOM = 4;
/** Saved photo, in pixels. It lives in localStorage, so keep it small. */
const OUT = 320;
/** Big camera pictures are shrunk to this first, so dragging stays smooth. */
const WORK = 1600;

/** Reads a picked picture, right way up. Rejects if the browser can't open it. */
export function loadPhoto(file: File): Promise<HTMLCanvasElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      const { naturalWidth: w, naturalHeight: h } = img;
      if (!w || !h) return reject(new Error('empty image'));
      const k = Math.min(1, WORK / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * k));
      canvas.height = Math.max(1, Math.round(h * k));
      canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
      resolve(canvas);
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('bad image')); };
    img.src = url;
  });
}

/**
 * How the photo sits in the circle. x and y are along the photo's own sides, with
 * the circle's width as 1, so turning always pivots on the middle of the circle.
 */
interface Place { x: number; y: number; zoom: number; turn: number; tilt: number }
const START: Place = { x: 0, y: 0, zoom: 1, turn: 0, tilt: 0 };

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
/** At zoom 1 the photo's short side is exactly the circle's width. */
const scaleOf = (photo: HTMLCanvasElement, zoom: number) => zoom / Math.min(photo.width, photo.height);
const angleOf = (p: Place) => ((p.turn + p.tilt) * Math.PI) / 180;

/** Keeps the whole circle covered by the photo. */
function fit(photo: HTMLCanvasElement, p: Place): Place {
  const zoom = clamp(p.zoom, 1, MAX_ZOOM);
  const s = scaleOf(photo, zoom);
  const mx = (photo.width * s - 1) / 2, my = (photo.height * s - 1) / 2;
  return { ...p, zoom, x: clamp(p.x, -mx, mx), y: clamp(p.y, -my, my) };
}
const zoomTo = (p: Place, zoom: number): Place => {
  const z = clamp(zoom, 1, MAX_ZOOM);
  return { ...p, zoom: z, x: p.x * (z / p.zoom), y: p.y * (z / p.zoom) };
};
/** Moves by a distance on screen, whichever way the photo is turned. */
const move = (p: Place, dx: number, dy: number): Place => {
  const a = angleOf(p), cos = Math.cos(a), sin = Math.sin(a);
  return { ...p, x: p.x + dx * cos + dy * sin, y: p.y - dx * sin + dy * cos };
};

function draw(canvas: HTMLCanvasElement, photo: HTMLCanvasElement, p: Place) {
  const size = canvas.width, ctx = canvas.getContext('2d')!;
  const s = scaleOf(photo, p.zoom) * size;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, size, size);
  ctx.imageSmoothingQuality = 'high';
  ctx.translate(size / 2, size / 2);
  ctx.rotate(angleOf(p));
  ctx.translate(p.x * size, p.y * size);
  ctx.scale(s, s);
  ctx.drawImage(photo, -photo.width / 2, -photo.height / 2);
}

/** Pop-up to move, zoom and turn a picked photo before it goes on the card. */
export function PhotoCropper({ photo, onDone, onCancel }: { photo: HTMLCanvasElement; onDone: (dataUrl: string) => void; onCancel: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const view = useRef<HTMLCanvasElement>(null);
  const fingers = useRef(new Map<number, { x: number; y: number }>());
  const [place, setPlace] = useState<Place>(START);
  const change = (fn: (p: Place) => Place) => setPlace(p => fit(photo, fn(p)));

  useEffect(() => { if (!dialog.current?.open) dialog.current?.showModal(); }, []);
  useEffect(() => { if (view.current) draw(view.current, photo, place); }, [photo, place]);

  function onMove(e: React.PointerEvent<HTMLCanvasElement>) {
    const old = fingers.current.get(e.pointerId);
    if (!old) return;
    const now = { x: e.clientX, y: e.clientY };
    const other = [...fingers.current].find(([id]) => id !== e.pointerId)?.[1];
    fingers.current.set(e.pointerId, now);
    const width = e.currentTarget.getBoundingClientRect().width;
    // With two fingers the photo follows the point between them.
    const share = other ? 2 : 1;
    const dx = (now.x - old.x) / width / share, dy = (now.y - old.y) / width / share;
    const before = other ? Math.hypot(old.x - other.x, old.y - other.y) : 0;
    const ratio = other && before > 0 ? Math.hypot(now.x - other.x, now.y - other.y) / before : 1;
    change(p => move(zoomTo(p, p.zoom * ratio), dx, dy));
  }
  const lift = (e: React.PointerEvent) => { fingers.current.delete(e.pointerId); };

  function onKey(e: React.KeyboardEvent) {
    const step = { ArrowLeft: [-0.03, 0], ArrowRight: [0.03, 0], ArrowUp: [0, -0.03], ArrowDown: [0, 0.03] }[e.key];
    if (!step) return;
    e.preventDefault();
    change(p => move(p, step[0], step[1]));
  }

  function done() {
    const out = document.createElement('canvas');
    out.width = out.height = OUT;
    draw(out, photo, place);
    onDone(out.toDataURL('image/jpeg', 0.85));
  }

  return (
    <dialog ref={dialog} className="crop" aria-labelledby="crop-title" onClose={onCancel}>
      <h2 id="crop-title" className="crop__title">Adjust your photo</h2>
      <p className="crop__hint">Drag to move. Pinch or use the slider to zoom.</p>
      <div className="crop__frame">
        <canvas
          ref={view}
          width={640}
          height={640}
          tabIndex={0}
          role="img"
          aria-label="Your photo. Use the arrow keys to move it."
          onPointerDown={e => {
            if (fingers.current.size >= 2) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            fingers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
          }}
          onPointerMove={onMove}
          onPointerUp={lift}
          onPointerCancel={lift}
          onLostPointerCapture={lift}
          onKeyDown={onKey}
        />
      </div>
      <div className="crop__row">
        <span>Zoom</span>
        <button type="button" aria-label="Zoom out" disabled={place.zoom <= 1} onClick={() => change(p => zoomTo(p, p.zoom - 0.25))}>−</button>
        <input type="range" aria-label="Zoom" min={1} max={MAX_ZOOM} step={0.01} value={place.zoom} onChange={e => { const z = Number(e.target.value); change(p => zoomTo(p, z)); }} />
        <button type="button" aria-label="Zoom in" disabled={place.zoom >= MAX_ZOOM} onClick={() => change(p => zoomTo(p, p.zoom + 0.25))}>+</button>
      </div>
      <div className="crop__row">
        <span>Rotate</span>
        <button type="button" aria-label="Turn left" onClick={() => change(p => ({ ...p, turn: (p.turn + 270) % 360 }))}>↺</button>
        <input type="range" aria-label="Straighten" min={-45} max={45} step={1} value={place.tilt} aria-valuetext={`${place.tilt} degrees`} onChange={e => { const tilt = Number(e.target.value); change(p => ({ ...p, tilt })); }} />
        <button type="button" aria-label="Turn right" onClick={() => change(p => ({ ...p, turn: (p.turn + 90) % 360 }))}>↻</button>
      </div>
      <button type="button" className="chat__link crop__reset" onClick={() => setPlace(START)}>Reset</button>
      <div className="consent__actions">
        <button type="button" className="btn-primary" onClick={done}>Use photo</button>
        <button type="button" className="btn-outline" onClick={onCancel}>Cancel</button>
      </div>
    </dialog>
  );
}
