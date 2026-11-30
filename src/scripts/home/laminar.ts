/**
 * Laminar flow: the air of a cleanroom falling from its ceiling filters,
 * drawn as streaks of dust and light. Every particle's position is a pure
 * function of time and its seed, so the GPU does all the work and there is
 * no simulation state to keep. The pointer parts the flow the way a hand
 * parts air under a filter unit.
 */
export interface Laminar {
	/** completed top-to-bottom passes since the flow started */
	passes(): number;
	destroy(): void;
}

const VS = `
attribute vec4 a_seed;   // x, phase, speed, kind
attribute vec2 a_corner; // end (0 head, 1 tail), side (-1, 1)
uniform float u_t;
uniform vec2 u_res;
uniform vec3 u_mouse;    // x, y in 0..1, strength
uniform float u_len;
varying float v_a;
varying float v_k;
varying float v_end;

vec2 at(float t, float sp, out float y) {
	y = a_seed.y + t * sp;
	float x = a_seed.x + 0.005 * sin(t * 0.33 + a_seed.w * 41.0 + y * 6.0);
	return vec2(x, y);
}

void main() {
	float sp = mix(0.03, 0.105, a_seed.z);
	float wrapped;
	float yh = fract(a_seed.y + u_t * sp);
	float base = (a_seed.y + u_t * sp) - yh;
	float dt = u_len * (0.35 + a_seed.z * 1.1);
	float tt = u_t - a_corner.x * dt;
	vec2 q = at(tt, sp, wrapped);
	q.y -= base;
	vec2 p = q * u_res;
	vec2 d = p - u_mouse.xy * u_res;
	float r = 150.0;
	float f = exp(-dot(d, d) / (r * r)) * u_mouse.z;
	p.x += sign(d.x + 0.0001) * f * r * 0.85;
	float glint = step(0.93, a_seed.w);
	p.x += a_corner.y * mix(0.55, 0.95, glint);
	vec2 clip = p / u_res * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	v_a = smoothstep(0.0, 0.07, q.y) * (1.0 - smoothstep(0.86, 1.0, q.y));
	v_k = a_seed.w;
	v_end = a_corner.x;
}`;

const FS = `
precision mediump float;
uniform vec3 u_ink;
uniform vec3 u_glint;
uniform float u_alpha;
varying float v_a;
varying float v_k;
varying float v_end;
void main() {
	float glint = step(0.93, v_k);
	vec3 c = mix(u_ink, u_glint, glint);
	float a = v_a * u_alpha * mix(0.2, 0.8, glint) * (1.0 - v_end * 0.92);
	gl_FragColor = vec4(c * a, a);
}`;

export function laminar(
	canvas: HTMLCanvasElement,
	opts: { density?: number; alpha?: number; still?: boolean; pointerTarget?: HTMLElement } = {},
): Laminar | null {
	const gl = canvas.getContext("webgl", { premultipliedAlpha: true, antialias: true, alpha: true });
	if (!gl) return null;

	const compile = (type: number, src: string): WebGLShader => {
		const s = gl.createShader(type)!;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
		return s;
	};
	const prog = gl.createProgram()!;
	try {
		gl.attachShader(prog, compile(gl.VERTEX_SHADER, VS));
		gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FS));
	} catch {
		return null;
	}
	gl.linkProgram(prog);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
	gl.useProgram(prog);

	const area = canvas.clientWidth * canvas.clientHeight;
	const n = Math.round(Math.min(1800, Math.max(500, (area / 1000) * (opts.density ?? 1.15))));
	// each particle is a quad: 4 corners sharing one seed
	const seeds = new Float32Array(n * 4 * 4);
	const corners = new Float32Array(n * 4 * 2);
	const idx = new Uint16Array(n * 6);
	const speeds = new Float32Array(n);
	const phases = new Float32Array(n);
	for (let i = 0; i < n; i++) {
		const s = [Math.random(), Math.random(), Math.random() ** 1.6, Math.random()];
		phases[i] = s[1];
		speeds[i] = 0.03 + (0.105 - 0.03) * s[2];
		const cs = [
			[0, -1],
			[0, 1],
			[1, -1],
			[1, 1],
		];
		for (let c = 0; c < 4; c++) {
			seeds.set(s, (i * 4 + c) * 4);
			corners.set(cs[c], (i * 4 + c) * 2);
		}
		const v = i * 4;
		idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6);
	}
	const buf = (data: Float32Array, name: string, size: number): void => {
		const b = gl.createBuffer();
		gl.bindBuffer(gl.ARRAY_BUFFER, b);
		gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
		const loc = gl.getAttribLocation(prog, name);
		gl.enableVertexAttribArray(loc);
		gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
	};
	buf(seeds, "a_seed", 4);
	buf(corners, "a_corner", 2);
	const ib = gl.createBuffer();
	gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
	gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);

	const u = (name: string) => gl.getUniformLocation(prog, name);
	const uT = u("u_t");
	const uRes = u("u_res");
	const uMouse = u("u_mouse");
	gl.uniform1f(u("u_len"), 1.35);
	gl.uniform3f(u("u_ink"), 21 / 255, 18 / 255, 12 / 255);
	gl.uniform3f(u("u_glint"), 1, 0.97, 0.88);
	gl.uniform1f(u("u_alpha"), opts.alpha ?? 1);
	gl.enable(gl.BLEND);
	gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

	let w = 0;
	let h = 0;
	const resize = (): void => {
		const dpr = Math.min(devicePixelRatio || 1, 2);
		w = canvas.clientWidth;
		h = canvas.clientHeight;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		gl.viewport(0, 0, canvas.width, canvas.height);
		gl.uniform2f(uRes, w, h);
	};
	resize();
	const ro = new ResizeObserver(resize);
	ro.observe(canvas);

	// pointer parting, eased in and out so the flow closes behind the hand
	const mouse = { x: 0.5, y: 0.5, s: 0, target: 0 };
	const target = opts.pointerTarget ?? canvas.parentElement ?? canvas;
	const onMove = (e: PointerEvent): void => {
		const r = canvas.getBoundingClientRect();
		mouse.x = (e.clientX - r.left) / r.width;
		mouse.y = (e.clientY - r.top) / r.height;
		mouse.target = e.pointerType === "touch" ? 0.7 : 1;
	};
	const onLeave = (): void => {
		mouse.target = 0;
	};
	target.addEventListener("pointermove", onMove, { passive: true });
	target.addEventListener("pointerleave", onLeave);

	const t0 = performance.now();
	let time = opts.still ? 37 : 0;
	let raf = 0;
	let visible = true;
	let last = t0;
	const frame = (now: number): void => {
		raf = 0;
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		if (!opts.still) time += dt;
		mouse.s += (mouse.target - mouse.s) * Math.min(1, dt * 4);
		gl.uniform1f(uT, time);
		gl.uniform3f(uMouse, mouse.x, mouse.y, mouse.s);
		gl.clearColor(0, 0, 0, 0);
		gl.clear(gl.COLOR_BUFFER_BIT);
		gl.drawElements(gl.TRIANGLES, n * 6, gl.UNSIGNED_SHORT, 0);
		if (visible && !opts.still && !document.hidden) raf = requestAnimationFrame(frame);
	};
	const kick = (): void => {
		if (!raf && visible && !document.hidden) {
			last = performance.now();
			raf = requestAnimationFrame(frame);
		}
	};
	const io = new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) kick();
	});
	io.observe(canvas);
	const onVis = (): void => kick();
	document.addEventListener("visibilitychange", onVis);
	if (opts.still) requestAnimationFrame(frame);
	else kick();

	return {
		passes() {
			let total = 0;
			for (let i = 0; i < n; i++) total += Math.floor(phases[i] + time * speeds[i]);
			return total;
		},
		destroy() {
			cancelAnimationFrame(raf);
			ro.disconnect();
			io.disconnect();
			document.removeEventListener("visibilitychange", onVis);
			target.removeEventListener("pointermove", onMove);
			target.removeEventListener("pointerleave", onLeave);
		},
	};
}
