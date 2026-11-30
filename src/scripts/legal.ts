/**
 * Legal pages: the contents rail marks the section being read, and on narrow
 * screens folds away behind its summary until it is asked for. Without JS the
 * rail is simply an open list of anchors.
 */
const toc = document.querySelector<HTMLDetailsElement>(".lp-toc");

if (toc) {
	const sections = [...toc.querySelectorAll<HTMLAnchorElement>('a[href^="#"]')]
		.map((a) => ({ a, el: document.getElementById(decodeURIComponent(a.hash.slice(1))) }))
		.filter((s): s is { a: HTMLAnchorElement; el: HTMLElement } => s.el !== null);

	const narrow = matchMedia("(max-width: 960px)");
	const summary = toc.querySelector("summary");
	const fold = (): void => {
		toc.open = !narrow.matches;
		// on desktop the rail is always out, so its summary is only a label
		if (summary) summary.tabIndex = narrow.matches ? 0 : -1;
	};
	fold();
	narrow.addEventListener("change", fold);
	toc.addEventListener("toggle", () => {
		if (!narrow.matches && !toc.open) toc.open = true;
	});

	// on a phone the rail closes again once a section has been picked
	toc.addEventListener("click", (e) => {
		if (narrow.matches && (e.target as HTMLElement).closest("a")) toc.open = false;
	});

	const doc = document.querySelector<HTMLElement>(".lp-doc");
	let current: HTMLAnchorElement | null = null;
	let ticking = false;
	const mark = (): void => {
		ticking = false;
		// a section is current once its heading has passed the upper third
		const line = Math.min(innerHeight * 0.32, 280);
		let hit: HTMLAnchorElement | null = sections[0]?.a ?? null;
		for (const s of sections) {
			if (s.el.getBoundingClientRect().top <= line) hit = s.a;
			else break;
		}
		// a short closing section never reaches the line; once the end of the
		// document is on screen, it is the one being read
		if (doc && doc.getBoundingClientRect().bottom <= innerHeight) hit = sections[sections.length - 1]?.a ?? hit;
		if (hit === current) return;
		current?.classList.remove("on");
		current?.removeAttribute("aria-current");
		hit?.classList.add("on");
		hit?.setAttribute("aria-current", "location");
		current = hit;
	};
	addEventListener(
		"scroll",
		() => {
			if (!ticking) {
				ticking = true;
				requestAnimationFrame(mark);
			}
		},
		{ passive: true },
	);
	addEventListener("resize", mark, { passive: true });
	mark();
}
