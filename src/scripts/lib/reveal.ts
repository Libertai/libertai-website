/**
 * Shared scroll reveals for the fab system: any `.rv` or `.rv-wipe` element
 * gets `.in` the first time it crosses the viewport. Content is visible by
 * default; the hidden start state only exists once `html.js` is set, and
 * reduced motion skips it in CSS.
 */
export function initReveal(selector = ".rv, .rv-wipe", threshold = 0.18): void {
	const io = new IntersectionObserver(
		(entries) => {
			for (const e of entries) {
				if (!e.isIntersecting) continue;
				e.target.classList.add("in");
				io.unobserve(e.target);
			}
		},
		{ threshold, rootMargin: "0px 0px -6% 0px" },
	);
	document.querySelectorAll(selector).forEach((el) => io.observe(el));
}
