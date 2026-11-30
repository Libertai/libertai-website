/**
 * The light object: a smooth satin ribbon of light with crisp edges, rendered in
 * one fragment shader. Where the ribbon turns edge-on it narrows to a white-hot
 * seam; the pointer bends it toward itself and brightens what it nears.
 * Raw WebGL 1, one full-screen triangle, paused whenever it is off screen.
 */

export interface RibbonPreset {
	/** rotation of the ribbon's axis, radians (positive rises to the right) */
	angle: number;
	/** centre in aspect-corrected screen units (height = 1, origin at the middle) */
	center: [number, number];
	/** overall size of the ribbon */
	scale: number;
	/** length of the visible stretch, in ribbon units */
	len: number;
	/** brightness */
	gain: number;
	/** screen x left of which the light fades out (to keep text clear), or -9 for none */
	fadeL: number;
	/** time offset so the first frame is already a good composition */
	t0: number;
	/** twists per ribbon unit */
	tw: number;
	/** amplitude of the ribbon's slow waves */
	amp: number;
}

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
uniform float uHover;
uniform float uAngle;
uniform vec2 uCenter;
uniform float uScale;
uniform float uLen;
uniform float uGain;
uniform float uFadeL;
uniform float uDpr;
uniform float uTw;
uniform float uAmp;

float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}

vec3 ramp(float t){
  t=clamp(t,0.,1.);
  vec3 a=vec3(.27,.20,.92);
  vec3 b=vec3(.486,.361,1.);
  vec3 c=vec3(1.,.478,.851);
  return t<.5?mix(a,b,t*2.):mix(b,c,(t-.5)*2.);
}

vec2 rot(vec2 v,float a){float c=cos(a),s=sin(a);return vec2(c*v.x+s*v.y,-s*v.x+c*v.y);}

void main(){
  vec2 p=(gl_FragCoord.xy-.5*uRes)/uRes.y;
  float t=uTime;
  vec2 q=rot(p-uCenter,uAngle)/uScale;
  vec2 m=rot(uMouse-uCenter,uAngle)/uScale;
  float x=q.x;

  // the pointer pulls the ribbon toward itself, locally
  float mx=x-m.x;
  float infl=uHover*exp(-mx*mx*3.5);
  float cy=uAmp*(.10*sin(x*1.3+t*.17)+.045*sin(x*2.7-t*.23+1.7)+.018*sin(x*5.3+t*.31));
  cy+=infl*clamp(m.y-cy,-.3,.3)*.55;

  // twist: the half-width breathes between edge-on and face-on
  float ph=x*uTw-t*.14+.8+infl*1.4;
  float tw=sin(ph);
  float hw=.014+.165*abs(tw);
  float dy=q.y-cy;
  float px=uScale*uRes.y;
  float v=dy/hw;
  float av=abs(v);
  float aav=1.1*uDpr/(hw*px);
  float inside=1.-smoothstep(1.-aav,1.+aav,av);
  float front=step(0.,tw);
  float spec=exp(-abs(tw)*5.5);

  // satin: a smooth body, and a soft highlight that slides across it as it turns
  float sp=cos(ph)*.55*(front*2.-1.);
  float sheen=exp(-pow((v-sp)*1.8,2.));
  float body=mix(.12,.34,abs(tw))*mix(.4,1.,front);
  float surf=inside*(body+sheen*mix(.16,.52,front)*(.55+.45*abs(tw)));

  // two crisp rails at the edges
  float ed=abs(1.-av)*hw*px;
  float rail=exp(-ed*ed/(1.1*uDpr*uDpr));
  float I=surf*(1.+2.4*spec)+rail*(.5+1.5*spec)*mix(.5,1.,front);

  // a finite object: the light fades along its length
  float win=exp(-pow(x/uLen,2.));
  float halo=exp(-abs(dy)/(hw+.06)*1.4)*.13+exp(-abs(dy)*2.6)*.05;

  float lens=uHover*exp(-dot(p-uMouse,p-uMouse)*16.);
  float hue=.52+.42*sin(x*.85+t*.07)+.1*clamp(v,-1.,1.)*(front*2.-1.);
  vec3 col=ramp(hue);
  vec3 c=col*I*(1.+lens*.6);
  c+=vec3(1.)*spec*spec*inside*.85;
  c+=ramp(hue-.15)*halo*(1.+lens*.6+spec*1.6);
  c*=win*uGain;
  c+=ramp(.3)*.03*exp(-length(p-uCenter)*1.6)*uGain;
  c*=smoothstep(uFadeL-.55,uFadeL+.05,p.x);

  c=1.-exp(-c*1.3);
  c+=(hash(gl_FragCoord.xy+fract(t*7.))-.5)/255.;
  float al=clamp(max(c.r,max(c.g,c.b)),0.,1.);
  gl_FragColor=vec4(max(c,0.),al);
}`;

interface Opts {
	still: boolean;
	target: HTMLElement;
	preset: (w: number, h: number) => RibbonPreset;
}

export function ribbon(canvas: HTMLCanvasElement, opts: Opts): { destroy(): void } | null {
	const gl = canvas.getContext("webgl", {
		alpha: true,
		premultipliedAlpha: true,
		antialias: false,
		depth: false,
		stencil: false,
		powerPreference: "high-performance",
	});
	if (!gl) return null;

	const sh = (type: number, src: string): WebGLShader | null => {
		const s = gl.createShader(type);
		if (!s) return null;
		gl.shaderSource(s, src);
		gl.compileShader(s);
		if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
			console.warn("[ribbon]", gl.getShaderInfoLog(s));
			return null;
		}
		return s;
	};
	const vs = sh(gl.VERTEX_SHADER, VERT);
	const fs = sh(gl.FRAGMENT_SHADER, FRAG);
	const prog = gl.createProgram();
	if (!vs || !fs || !prog) return null;
	gl.attachShader(prog, vs);
	gl.attachShader(prog, fs);
	gl.linkProgram(prog);
	if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
	gl.useProgram(prog);

	const buf = gl.createBuffer();
	gl.bindBuffer(gl.ARRAY_BUFFER, buf);
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
	const loc = gl.getAttribLocation(prog, "a");
	gl.enableVertexAttribArray(loc);
	gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

	const U = (n: string) => gl.getUniformLocation(prog, n);
	const u = {
		res: U("uRes"),
		time: U("uTime"),
		mouse: U("uMouse"),
		hover: U("uHover"),
		angle: U("uAngle"),
		center: U("uCenter"),
		scale: U("uScale"),
		len: U("uLen"),
		gain: U("uGain"),
		fadeL: U("uFadeL"),
		dpr: U("uDpr"),
		tw: U("uTw"),
		amp: U("uAmp"),
	};

	let w = 0;
	let h = 0;
	let dpr = 1;
	let preset = opts.preset(1, 1);
	const resize = (): void => {
		const r = canvas.getBoundingClientRect();
		if (!r.width || !r.height) return;
		dpr = Math.min(window.devicePixelRatio || 1, 2);
		// keep the pixel budget sane on very large screens
		const budget = 3.4e6;
		if (r.width * r.height * dpr * dpr > budget) dpr = Math.sqrt(budget / (r.width * r.height));
		w = Math.round(r.width * dpr);
		h = Math.round(r.height * dpr);
		canvas.width = w;
		canvas.height = h;
		gl.viewport(0, 0, w, h);
		preset = opts.preset(r.width, r.height);
		if (opts.still) draw(preset.t0);
	};

	// pointer, eased so the light moves with weight
	const mouse = { x: 0.3, y: 0.1, tx: 0.3, ty: 0.1, hover: 0, th: 0 };
	const onMove = (e: PointerEvent): void => {
		const r = canvas.getBoundingClientRect();
		mouse.tx = (e.clientX - r.left - r.width / 2) / r.height;
		mouse.ty = -(e.clientY - r.top - r.height / 2) / r.height;
		mouse.th = 1;
	};
	const onLeave = (): void => {
		mouse.th = 0;
	};
	if (!opts.still) {
		opts.target.addEventListener("pointermove", onMove, { passive: true });
		opts.target.addEventListener("pointerleave", onLeave);
	}

	function draw(time: number): void {
		gl!.uniform2f(u.res, w, h);
		gl!.uniform1f(u.time, time);
		gl!.uniform2f(u.mouse, mouse.x, mouse.y);
		gl!.uniform1f(u.hover, mouse.hover);
		gl!.uniform1f(u.angle, preset.angle);
		gl!.uniform2f(u.center, preset.center[0], preset.center[1]);
		gl!.uniform1f(u.scale, preset.scale);
		gl!.uniform1f(u.len, preset.len);
		gl!.uniform1f(u.gain, preset.gain);
		gl!.uniform1f(u.fadeL, preset.fadeL);
		gl!.uniform1f(u.dpr, dpr);
		gl!.uniform1f(u.tw, preset.tw);
		gl!.uniform1f(u.amp, preset.amp);
		gl!.drawArrays(gl!.TRIANGLES, 0, 3);
	}

	let visible = false;
	let raf = 0;
	let last = performance.now();
	let clock = 0;
	let shown = false;
	const frame = (now: number): void => {
		raf = 0;
		if (!visible || document.hidden) return;
		const dt = Math.min(0.05, (now - last) / 1000);
		last = now;
		clock += dt;
		const k = 1 - Math.exp(-dt * 3.2);
		mouse.x += (mouse.tx - mouse.x) * k;
		mouse.y += (mouse.ty - mouse.y) * k;
		mouse.hover += (mouse.th - mouse.hover) * (1 - Math.exp(-dt * 2.2));
		draw(preset.t0 + clock);
		if (!shown) {
			shown = true;
			canvas.classList.add("on");
		}
		raf = requestAnimationFrame(frame);
	};
	const start = (): void => {
		if (raf || opts.still) return;
		last = performance.now();
		raf = requestAnimationFrame(frame);
	};

	const ro = new ResizeObserver(resize);
	ro.observe(canvas);
	resize();

	const io = new IntersectionObserver(([e]) => {
		visible = e.isIntersecting;
		if (visible) start();
	});
	io.observe(canvas);
	const onVis = (): void => {
		if (!document.hidden && visible) start();
	};
	document.addEventListener("visibilitychange", onVis);

	if (opts.still) {
		draw(preset.t0);
		canvas.classList.add("on");
	}

	return {
		destroy() {
			ro.disconnect();
			io.disconnect();
			document.removeEventListener("visibilitychange", onVis);
			opts.target.removeEventListener("pointermove", onMove);
			opts.target.removeEventListener("pointerleave", onLeave);
			if (raf) cancelAnimationFrame(raf);
		},
	};
}
