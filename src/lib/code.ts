/**
 * Code samples and the one-line migration diff, highlighted at build time.
 * The homepage, the API page and the event page all render from here, so a
 * change to the endpoint or the SDK snippet lands everywhere at once.
 */

export const esc = (s: string): string => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const KW = /\b(from|import|const|await|new|True|curl|export)\b/;
const TOKEN =
	/(#[^\n]*|(?<!:)\/\/[^\n]*)|("(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*')|\b(from|import|const|await|new|True|curl|export)\b|(\$[A-Z_]+|-[HdX]\b)/g;

/** A small highlighter: comments, strings, keywords and shell flags/variables. */
export const hl = (src: string): string => {
	let out = "";
	let last = 0;
	for (const m of src.matchAll(TOKEN)) {
		out += esc(src.slice(last, m.index));
		const [whole, com, str, kw, flag] = m;
		const cls = com ? "c" : str ? "s" : kw && KW.test(kw) ? "k" : flag ? "v" : "";
		out += cls ? `<span class="t-${cls}">${esc(whole)}</span>` : esc(whole);
		last = (m.index ?? 0) + whole.length;
	}
	return out + esc(src.slice(last));
};

export interface Sample {
	id: string;
	label: string;
	file: string;
	code: string;
	html: string;
}

/** The same chat completion in Python, TypeScript and cURL. */
export const chatSamples = (model: string): Sample[] =>
	[
		{
			id: "py",
			label: "Python",
			file: "main.py",
			code: `from openai import OpenAI
import os

client = OpenAI(
    base_url="https://api.libertai.io/v1",
    api_key=os.environ["LIBERTAI_API_KEY"],
)

stream = client.chat.completions.create(
    model="${model}",
    messages=[{"role": "user", "content": "Hello"}],
    stream=True,
)`,
		},
		{
			id: "ts",
			label: "TypeScript",
			file: "main.ts",
			code: `import OpenAI from "openai";

const client = new OpenAI({
  baseURL: "https://api.libertai.io/v1",
  apiKey: process.env.LIBERTAI_API_KEY,
});

const res = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "Hello" }],
});`,
		},
		{
			id: "sh",
			label: "cURL",
			file: "terminal",
			code: `curl https://api.libertai.io/v1/chat/completions \\
  -H "Authorization: Bearer $LIBERTAI_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "model": "${model}",
    "messages": [{"role": "user", "content": "Hello"}]
  }'`,
		},
	].map((s) => ({ ...s, html: hl(s.code) }));

/** Tool calling, for the agent builders. */
export const toolSample = (model: string, prompt: string): Sample => {
	const code = `const res = await client.chat.completions.create({
  model: "${model}",
  messages: [{ role: "user", content: "${prompt}" }],
  tools: [{
    type: "function",
    function: {
      name: "web_search",
      parameters: {
        type: "object",
        properties: { query: { type: "string" } },
      },
    },
  }],
});`;
	return { id: "tools", label: "Tools", file: "agent.ts", code, html: hl(code) };
};

// ---- the migration: one line per language ----------------------------------
const DIFFS = [
	{
		id: "py",
		label: "Python",
		file: "client.py",
		ctxA: ["import os", "from openai import OpenAI", "", "client = OpenAI("],
		del: `    base_url="https://api.openai.com/v1",`,
		add: [`    base_url="`, "https://api.libertai.io/v1", `",`],
		ctxB: [`    api_key=os.environ["LIBERTAI_API_KEY"],`, ")"],
	},
	{
		id: "ts",
		label: "TypeScript",
		file: "client.ts",
		ctxA: [`import OpenAI from "openai";`, "", "const client = new OpenAI({"],
		del: `  baseURL: "https://api.openai.com/v1",`,
		add: [`  baseURL: "`, "https://api.libertai.io/v1", `",`],
		ctxB: ["  apiKey: process.env.LIBERTAI_API_KEY,", "});"],
	},
	{
		id: "sh",
		label: "cURL",
		file: "request.sh",
		ctxA: [],
		del: "curl https://api.openai.com/v1/chat/completions \\",
		add: ["curl ", "https://api.libertai.io/v1", "/chat/completions \\"],
		ctxB: [`  -H "Authorization: Bearer $LIBERTAI_API_KEY" \\`, `  -d @request.json`],
	},
];

const line = (cls: string, g: string, html: string): string =>
	`<span class="dl${cls ? ` ${cls}` : ""}"><span class="g">${g}</span>${html || " "}</span>`;

export interface DiffPane {
	id: string;
	label: string;
	file: string;
	html: string;
}

/** Each language's diff, with the new address marked for the typing effect. */
export const migrationDiffs = (): DiffPane[] =>
	DIFFS.map((d) => ({
		id: d.id,
		label: d.label,
		file: d.file,
		html: [
			...d.ctxA.map((l) => line("", " ", esc(l))),
			line("del", "-", esc(d.del)),
			line(
				"add",
				"+",
				`${esc(d.add[0])}<span class="typed" data-type="${esc(d.add[1])}">${esc(d.add[1])}</span>${esc(d.add[2])}`,
			),
			...d.ctxB.map((l) => line("", " ", esc(l))),
		].join(""),
	}));
