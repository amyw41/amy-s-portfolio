"use client";

import { useEffect, useRef } from "react";

/**
 * Spotify Guessr cover: the "abyss" light (2026-12-07, after Wrapped 2026's
 * Party screens). A canvas laid over the cover's dark background with
 * mix-blend-mode: screen, so it only ever ADDS light: a faint iridescent
 * glow of contour bands that trails the mouse, and on a click a pale mint
 * ripple that spreads out into the dark and fades to nothing.
 *
 * Draws nothing (and costs nothing) while there's no glow or ripple.
 * Half resolution; paused off-screen or in a hidden tab. Touch: no glow, tap
 * ripples. Reduced motion: no drift, frozen grain, and a click only fades a
 * small mint tint in and out where it lands. No WebGL: nothing (the cover
 * already looks finished without it).
 *
 * Values: docs/rebrand/design-system.md "Spotify Guessr cover" > Abyss light.
 * Brief: https://claude.ai/artifact/S4ZaKqSEpqi4bnfxBZfQBJ
 */
const ABYSS = {
  colour: 0.7, // strength of the moving iridescent mass
  drift: 0.05, // how fast it moves on its own
  glow: 0.22, // extra band light under the cursor
  glowRadius: 0.22, // of the cover's short side
  follow: 0.06, // cursor smoothing per frame (lower trails more)
  ripple: 0.35, // peak ripple brightness
  spreadS: 2.4, // ripple reaches the edge
  lifeS: 3.5, // ripple fully gone
  maxRipples: 4, // 2 on touch
  grain: 0.07, // film grain, re-rolled 12 times a second
  scale: 0.5, // render resolution
  maxBuffer: 1600, // widest the drawing buffer gets, in pixels
  fps: 60, // full smoothness (30 made the grain read as TV static)
} as const;

const VS = "attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}";
export const ABYSS_FS = `precision highp float;
uniform vec2 R;uniform float T,C,D,G,GR,RS,N,RMo,SP,LF;uniform vec2 M;uniform vec4 RP[4];
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p*=2.02;a*=.5;}return s;}
vec3 iri(float x){x=fract(x)*4.;
 vec3 c0=vec3(.42,.66,.92),c1=vec3(.55,.50,.90),c2=vec3(.86,.40,.74),c3=vec3(.48,.36,.80);
 vec3 c=x<1.?mix(c0,c1,x):x<2.?mix(c1,c2,x-1.):x<3.?mix(c2,c3,x-2.):mix(c3,c0,x-3.);
 return mix(c,vec3(.6),.12);}
void main(){
 vec2 fc=gl_FragCoord.xy;float s=min(R.x,R.y);vec2 uv=fc/s;vec2 st=fc/R;
 float t=RMo>.5?7.:T*D;
 float rip=0.;vec2 bend=vec2(0.);
 for(int i=0;i<4;i++){vec4 r=RP[i];if(r.w<.5)continue;
  float age=T-r.z;if(age<0.||age>LF)continue;
  float d=distance(fc,r.xy)/s;
  float k=min(age/SP,1.);float rad=(1.-pow(1.-k,3.))*1.8;
  float inside=1.-smoothstep(rad*.7,rad,d);
  float e=(d-rad)*12.;float edge=exp(-e*e);
  float fade=1.-smoothstep(.6,LF,age);
  if(RMo>.5){edge=0.;inside=1.-smoothstep(.05,.25,d);fade=age<.9?sin(age/.9*3.1416)*.6:0.;}
  rip+=(inside*.45+edge*.7)*fade;bend+=normalize(fc-r.xy+.001)*edge*fade*.12;}
 vec2 a=uv*vec2(.55,1.);
 vec2 q=vec2(fbm(a*.9+vec2(t,0.)),fbm(a*.9+vec2(5.2,1.3)-t));
 vec2 w=vec2(fbm(a*.8+1.5*q+vec2(1.7,9.2)+.6*t),fbm(a*.8+1.5*q+vec2(8.3,2.8)-.5*t));
 float f=fbm(a*.7+1.6*w+bend);
 float band=.5+.5*cos(f*3.*6.2832+t*3.);
 vec3 ic=iri(f*2.6+w.x*1.3+t*.15);
 float mass=fbm(uv*.6+vec2(t*.7,-t*.5)+q*.5)+.5*st.y+.2*st.x-.78;
 float m=smoothstep(.0,.16,mass);
 float rim=m*(1.-m)*4.;
 vec3 base=vec3(.07,.07,.075);
 vec3 col=base+ic*(.3+.7*band)*m*C;
 float rimO=smoothstep(-.1,.0,mass)*(1.-smoothstep(.0,.06,mass));
 col+=vec3(.92,.38,.72)*rim*.22*C+vec3(.36,.50,.92)*rimO*.18*C;
 float gd=distance(fc,M)/(s*GR);
 col+=ic*band*exp(-gd*gd)*G;
 col+=vec3(.725,.925,.796)*rip*RS*(.4+.6*band);
 col*=1.-.35*smoothstep(.55,1.15,length((st-.5)*vec2(1.2,1.)));
 col=min(col,vec3(.62));
 float gr=h(fc+mod(floor(T*12.*(1.-RMo)),64.)*vec2(17.,31.))-.5;
 col=max(col+gr*N,0.);
 gl_FragColor=vec4(col,1.);}`;

export default function AbyssLayer({ className }: { className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const cv = ref.current;
    const host = cv?.parentElement;
    if (!cv || !host) return;
    const gl = cv.getContext("webgl", { antialias: false, alpha: false });
    if (!gl) {
      cv.style.display = "none";
      return;
    }
    const mk = (type: number, src: string) => {
      const s = gl.createShader(type)!;
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    };
    const pg = gl.createProgram()!;
    gl.attachShader(pg, mk(gl.VERTEX_SHADER, VS));
    gl.attachShader(pg, mk(gl.FRAGMENT_SHADER, ABYSS_FS));
    gl.linkProgram(pg);
    if (!gl.getProgramParameter(pg, gl.LINK_STATUS)) {
      console.warn("[abyss] shader failed", gl.getProgramInfoLog(pg));
      cv.style.display = "none";
      return;
    }
    gl.useProgram(pg);
    host.dataset.abyss = "";
    // If the GPU drops the context, show the still cover again (no blank).
    const onLost = () => delete host.dataset.abyss;
    cv.addEventListener("webglcontextlost", onLost);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(pg, "p");
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const U: Record<string, WebGLUniformLocation | null> = {};
    for (const k of ["R", "T", "C", "D", "G", "GR", "RS", "N", "RMo", "SP", "LF", "M", "RP"]) U[k] = gl.getUniformLocation(pg, k);

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const touch = !window.matchMedia("(hover: hover)").matches;
    const maxRipples = touch ? 2 : ABYSS.maxRipples;
    let W = 1, H = 1;
    // Where the cover is on screen, measured on resize/scroll (not on every
    // mouse move, which would force layout each time).
    let rect = host.getBoundingClientRect();
    const measure = () => (rect = host.getBoundingClientRect());
    const size = () => {
      measure();
      // Soft gradient: a small buffer scaled up is plenty, and capped so big
      // screens don't cost more.
      let d = Math.min(window.devicePixelRatio || 1, 2) * ABYSS.scale * (touch ? 0.5 : 1);
      d = Math.min(d, ABYSS.maxBuffer / Math.max(rect.width, 1));
      const w = Math.max(1, Math.round(rect.width * d));
      const h = Math.max(1, Math.round(rect.height * d));
      if (w === W && h === H) return;
      W = cv.width = w;
      H = cv.height = h;
      gl.viewport(0, 0, W, H);
      dirty = true;
    };
    let dirty = true;
    const ro = new ResizeObserver(size);
    ro.observe(host);

    const t0 = performance.now();
    const now = () => (performance.now() - t0) / 1000;
    const target = { x: -1e4, y: -1e4 }, m = { x: -1e4, y: -1e4 };
    let hover = false, glow = 0;
    const rips: { x: number; y: number; t: number }[] = [];
    const pos = (e: PointerEvent) => {
      const r = rect;
      return { x: ((e.clientX - r.left) / r.width) * W, y: (1 - (e.clientY - r.top) / r.height) * H };
    };
    const inside = (e: PointerEvent) => {
      const r = rect;
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      if (!inside(e)) {
        hover = false;
        return;
      }
      const p = pos(e);
      target.x = p.x;
      target.y = p.y;
      if (!hover) {
        m.x = p.x;
        m.y = p.y;
        hover = true;
      }
    };
    const onDown = (e: PointerEvent) => {
      if (!inside(e)) return;
      // The phone, links and buttons do their own thing.
      if ((e.target as Element | null)?.closest?.("a,button,input,select,textarea,[role=button]")) return;
      const p = pos(e);
      rips.push({ x: p.x, y: p.y, t: now() });
      if (rips.length > maxRipples) rips.shift();
    };
    const onLeave = () => (hover = false);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    document.documentElement.addEventListener("pointerleave", onLeave);

    let visible = true;
    const io = new IntersectionObserver(([en]) => (visible = en.isIntersecting));
    io.observe(host);

    const arr = new Float32Array(16);
    let raf = 0;
    let last = 0;
    const frame = (ts: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible || document.hidden) return;
      // The motion is slow, so a fixed, lower frame rate looks the same and
      // halves the work (and keeps frames even, so nothing tears).
      if (ts - last < 1000 / ABYSS.fps - 2) return;
      const dt = Math.min((ts - (last || ts)) / 1000, 0.1);
      last = ts;
      const T = now();
      // Smoothing by time, so it trails the same at any frame rate.
      const kf = 1 - Math.pow(1 - ABYSS.follow, dt * 60);
      m.x += (target.x - m.x) * kf;
      m.y += (target.y - m.y) * kf;
      glow += ((hover ? ABYSS.glow : 0) - glow) * (1 - Math.pow(0.95, dt * 60));
      while (rips.length && T - rips[0].t > ABYSS.lifeS) rips.shift();
      // Reduced motion: still, so draw only when something changes.
      const active = !reduced || glow > 0.002 || rips.length > 0;
      if (!active && !dirty) return;
      dirty = active;
      arr.fill(0);
      rips.forEach((r, i) => arr.set([r.x, r.y, r.t, 1], i * 4));
      gl.uniform2f(U.R, W, H);
      gl.uniform1f(U.T, T);
      gl.uniform1f(U.C, ABYSS.colour);
      gl.uniform1f(U.D, ABYSS.drift);
      gl.uniform1f(U.G, glow);
      gl.uniform1f(U.GR, ABYSS.glowRadius);
      gl.uniform1f(U.RS, ABYSS.ripple);
      gl.uniform1f(U.N, ABYSS.grain);
      gl.uniform1f(U.RMo, reduced ? 1 : 0);
      gl.uniform1f(U.SP, ABYSS.spreadS);
      gl.uniform1f(U.LF, reduced ? 0.9 : ABYSS.lifeS);
      gl.uniform2f(U.M, m.x, m.y);
      gl.uniform4fv(U.RP, arr);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    raf = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("scroll", measure);
      window.removeEventListener("pointerdown", onDown);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      // No loseContext(): React dev runs effects twice, and a lost context
      // can't be reused by the second run (that hid the canvas in dev).
      gl.deleteProgram(pg);
      gl.deleteBuffer(buf);
      cv.removeEventListener("webglcontextlost", onLost);
      delete host.dataset.abyss;
    };
  }, []);

  return <canvas ref={ref} className={className} aria-hidden="true" />;
}
