/**
 * Every user-facing string on the Search API page, in both languages. The
 * page component renders one structure from whichever table it is handed, so
 * the English and French pages cannot drift apart in layout or behaviour.
 */
export interface SearchCtx {
	/** cheapest engine, per 1,000 queries: "$2" / "2 $" */
	from1k: string;
	/** cheapest engine, per query: "$0.002" / "0,002 $" */
	fromQ: string;
}

/** Example results in the hero instrument. Ids are shared with the lane data in Search.astro. */
export type ResultId = "api" | "docs" | "news" | "seo" | "forum" | "wiki";

const en = (c: SearchCtx) => ({
	meta: {
		title: "Private Web Search API",
		description:
			"Privacy-preserving web search API for AI agents. Multi-engine consensus results from Google, Bing, and DuckDuckGo, priced from $2 per 1,000 queries. No profiling, no stored history.",
	},
	hero: {
		h1: ["Private web search", "for your agents."],
		sub: `Query Google, Bing and DuckDuckGo in parallel and get one deduplicated, consensus-ranked answer. From <b>${c.from1k} per 1,000 queries</b>, with no profiling and no search history tied to you.`,
		key: "Get an API key",
		docs: "Read the docs",
		types: ["Web", "News", "Images", "Academic"],
		typesNote: "One response shape",
	},
	cx: {
		title: "Consensus comparator",
		example: "Example query",
		query: "best private inference API 2026",
		parallel: "3 engines in parallel",
		running: "Querying",
		done: "Settled",
		waiting: "Waiting",
		returned: "Returned",
		consensus: "Consensus",
		byAgreement: "Ranked by agreement",
		found: "Found by",
		price: "Price of this query",
		priceNote: "Charged per engine that returns results",
		rerun: "Run again",
		engines: "Engines queried",
		unique: "Unique results",
		of: "of",
		caption: "Example query and results, for illustration. The price uses the live per-engine rates.",
	},
	results: {
		api: { u: "libertai.io/api", t: "LibertAI · The private inference API" },
		docs: { u: "docs.libertai.io/apis", t: "OpenAI-compatible API reference" },
		news: { u: "news.example.com/private-ai", t: "Confidential inference goes mainstream" },
		seo: { u: "blog.example.com/seo-post", t: "Top 10 AI APIs (sponsored)" },
		forum: { u: "forum.example.org/t/inference", t: "Which inference API do you use?" },
		wiki: { u: "wiki.example.org/confidential", t: "Confidential computing" },
	} satisfies Record<ResultId, { u: string; t: string }>,
	why: {
		h2: "Search that respects the person asking.",
		lead: "The same privacy guarantees as LibertAI inference, applied to web search. Geo-distributed workers do the searching, consensus does the ranking, and you keep your queries to yourself.",
	},
	rank: {
		h3: "Three engines agree, so you don't get gamed.",
		p: "Every query fans out to Google, Bing and DuckDuckGo in parallel. Results are deduplicated by URL and ranked by cross-engine agreement, so a link all three surface outranks one engine's SEO-gamed top hit.",
		link: "How ranking works",
		title: "Agreement scale",
		rows: [
			{ n: 3, t: "All three engines agree", d: "Ranks first" },
			{ n: 2, t: "Two of three", d: "Ranks next" },
			{ n: 1, t: "Single-engine SEO hit", d: "Ranks last, wherever one engine placed it" },
		],
	},
	priv: {
		h3: "Nothing ties the query to you.",
		p: "Your query reaches the engines from rotating workers spread across three continents, with nothing linking it to your identity. No profiling, no ads, no search history attached to a person.",
		link: "See how privacy works",
		checks: ["No profiling, no ads", "Rotated every 12 hours", "No history tied to a person"],
		infraH: "Infrastructure that stays fresh",
		infraP: "Search workers run as short-lived VMs on Aleph Cloud, health-checked every 30 seconds and rotated every 12 hours for IP diversity and reliability.",
		tl: {
			title: "Worker rotation",
			rows: ["Continent 1", "Continent 2", "Continent 3"],
			serving: "Serving",
			retired: "Retired",
			queued: "Queued",
			caption: "Illustration of the rotation schedule. Each bar is one short-lived worker VM.",
			now: "Now",
		},
		readouts: [
			{ k: "Health check", v: "30", u: "s" },
			{ k: "Worker lifetime", v: "12", u: "h" },
			{ k: "Continents", v: "3", u: "" },
		],
	},
	price: {
		h2: "Priced per query, per engine.",
		lead: "Billed on the same credits as the inference API. You choose which engines to query, and only engines that return results are charged.",
		meter: "Query meter",
		choose: "Choose engines",
		perQuery: "Per query",
		per1k: "Per 1,000 queries",
		unitQ: "per query",
		unit1k: "/ 1,000",
		queried: "Queried",
		skipped: "Skipped",
		minOne: "At least one engine",
		note: "A full consensus query combines the per-engine prices. Page fetches and x402 are documented in the developer docs. Rates are read from the same Aleph aggregate the console bills from.",
		x402H: "Pay per query with x402",
		x402P: `From ${c.fromQ} per query on the same credits as inference. With x402 micropayments an agent can pay for a single search, with no account, no card and no key.`,
		x402Link: "x402 payments",
	},
	dev: {
		h2: "One POST, structured results.",
		agentsH: "Clean JSON, ready to ground an LLM.",
		agentsP: "One POST returns structured, deduplicated results. A companion fetch endpoint returns the readable text of any page, so your agent can cite sources without touching HTML.",
		typesH: "One endpoint, four search types.",
		typesP: "Four search types behind one endpoint. Switch with a single request parameter and keep the same unified response shape.",
		typesHead: ["Type", "search_type", "Engines"],
		types: ["Web", "News", "Images", "Academic"],
		fetchH: "Readable text of any page",
		ref: "API reference",
		key: "Get an API key",
		reqTitle: "Request",
		resTitle: "Response",
		comment: "# fan out to all three engines, get one ranked list",
		snippet: "Private inference on open models, behind one OpenAI-compatible endpoint.",
		code: "Request and response",
		copy: "Copy",
		copied: "Copied",
		copyCode: "Copy code",
	},
	final: {
		h2: ["Search, without", "the surveillance."],
		sub: "Grounding for your agents, priced per query, private by design.",
		note: "No profiling, no stored history, three engines in one response.",
	},
});

export type SearchCopy = ReturnType<typeof en>;

const fr = (c: SearchCtx): SearchCopy => ({
	meta: {
		title: "API de recherche web privée",
		description:
			"API de recherche web respectueuse de la vie privée pour agents IA. Résultats par consensus multi-moteurs issus de Google, Bing et DuckDuckGo, à partir de $2 les 1 000 requêtes. Aucun profilage, aucun historique conservé.",
	},
	hero: {
		h1: ["Recherche web privée", "pour vos agents."],
		sub: `Interrogez Google, Bing et DuckDuckGo en parallèle et obtenez une réponse unique, dédoublonnée et classée par consensus. À partir de <b>${c.from1k} les 1 000 requêtes</b>, sans profilage ni historique de recherche lié à votre identité.`,
		key: "Obtenir une clé API",
		docs: "Lire la documentation",
		types: ["Web", "Actualités", "Images", "Académique"],
		typesNote: "Un format de réponse unique",
	},
	cx: {
		title: "Comparateur de consensus",
		example: "Requête d'exemple",
		query: "meilleure API d'inférence privée 2026",
		parallel: "3 moteurs en parallèle",
		running: "Requête en cours",
		done: "Stabilisé",
		waiting: "En attente",
		returned: "Renvoyé",
		consensus: "Consensus",
		byAgreement: "Classé par concordance",
		found: "Trouvé par",
		price: "Prix de cette requête",
		priceNote: "Facturé par moteur qui renvoie des résultats",
		rerun: "Relancer",
		engines: "Moteurs interrogés",
		unique: "Résultats uniques",
		of: "sur",
		caption: "Requête et résultats d'exemple, à titre d'illustration. Le prix applique les tarifs actuels par moteur.",
	},
	results: {
		api: { u: "libertai.io/api", t: "LibertAI · L'API d'inférence privée" },
		docs: { u: "docs.libertai.io/apis", t: "Référence de l'API OpenAI-compatible" },
		news: { u: "news.example.com/private-ai", t: "L'inférence confidentielle se généralise" },
		seo: { u: "blog.example.com/seo-post", t: "Top 10 des API d'IA (sponsorisé)" },
		forum: { u: "forum.example.org/t/inference", t: "Quelle API d'inférence utilisez-vous ?" },
		wiki: { u: "wiki.example.org/confidential", t: "Informatique confidentielle" },
	},
	why: {
		h2: "Une recherche qui respecte la personne derrière la requête.",
		lead: "Les mêmes garanties de confidentialité que l'inférence LibertAI, appliquées à la recherche web. Des workers répartis géographiquement effectuent les recherches, le consensus établit le classement, et vos requêtes restent les vôtres.",
	},
	rank: {
		h3: "Trois moteurs concordent, le classement ne se manipule pas.",
		p: "Chaque requête part en parallèle vers Google, Bing et DuckDuckGo. Les résultats sont dédoublonnés par URL et classés selon la concordance entre moteurs : un lien remonté par les trois passe devant le premier résultat d'un seul moteur, obtenu à coups de SEO.",
		link: "Fonctionnement du classement",
		title: "Échelle de concordance",
		rows: [
			{ n: 3, t: "Les trois moteurs concordent", d: "Passe en tête" },
			{ n: 2, t: "Deux sur trois", d: "Passe ensuite" },
			{ n: 1, t: "Résultat SEO d'un seul moteur", d: "Passe en dernier, quel que soit son rang chez ce moteur" },
		],
	},
	priv: {
		h3: "Rien ne vous relie à la requête.",
		p: "Votre requête atteint les moteurs depuis des workers renouvelés, répartis sur trois continents, sans aucun lien avec votre identité. Aucun profilage, aucune publicité, aucun historique de recherche rattaché à une personne.",
		link: "Comprendre notre modèle de confidentialité",
		checks: ["Ni profilage, ni publicité", "Renouvelés toutes les 12 heures", "Aucun historique lié à une personne"],
		infraH: "Une infrastructure toujours renouvelée",
		infraP: "Les workers de recherche tournent sur des VM éphémères sur Aleph Cloud, contrôlées toutes les 30 secondes et renouvelées toutes les 12 heures, pour la diversité des adresses IP et la fiabilité.",
		tl: {
			title: "Rotation des workers",
			rows: ["Continent 1", "Continent 2", "Continent 3"],
			serving: "En service",
			retired: "Retiré",
			queued: "En file",
			caption: "Illustration du calendrier de rotation. Chaque barre est une VM de worker éphémère.",
			now: "Maintenant",
		},
		readouts: [
			{ k: "Contrôle de santé", v: "30", u: "s" },
			{ k: "Durée de vie d'un worker", v: "12", u: "h" },
			{ k: "Continents", v: "3", u: "" },
		],
	},
	price: {
		h2: "Facturé par requête, par moteur.",
		lead: "Facturé sur les mêmes crédits que l'API d'inférence. Vous choisissez les moteurs à interroger, et seuls ceux qui renvoient des résultats sont facturés.",
		meter: "Compteur de requête",
		choose: "Choisir les moteurs",
		perQuery: "Par requête",
		per1k: "Pour 1 000 requêtes",
		unitQ: "par requête",
		unit1k: "/ 1 000",
		queried: "Interrogé",
		skipped: "Ignoré",
		minOne: "Au moins un moteur",
		note: "Une requête de consensus complète cumule les prix par moteur. La récupération de pages et x402 sont détaillées dans la documentation développeur. Les tarifs sont lus dans le même agrégat Aleph que celui de la facturation de la console.",
		x402H: "Paiement à la requête avec x402",
		x402P: `À partir de ${c.fromQ} par requête, sur les mêmes crédits que l'inférence. Avec les micropaiements x402, un agent peut payer une seule recherche, sans compte, sans carte et sans clé.`,
		x402Link: "Paiements x402",
	},
	dev: {
		h2: "Un POST, des résultats structurés.",
		agentsH: "Du JSON propre, prêt à ancrer un LLM.",
		agentsP: "Un seul POST renvoie des résultats structurés et dédoublonnés. Un endpoint de récupération complémentaire renvoie le texte lisible de n'importe quelle page : votre agent cite ses sources sans toucher au HTML.",
		typesH: "Un endpoint, quatre types de recherche.",
		typesP: "Quatre types de recherche derrière un même endpoint. Un seul paramètre de requête suffit pour passer de l'un à l'autre, avec le même format de réponse unifié.",
		typesHead: ["Type", "search_type", "Moteurs"],
		types: ["Web", "Actualités", "Images", "Académique"],
		fetchH: "Le texte lisible de n'importe quelle page",
		ref: "Référence de l'API",
		key: "Obtenir une clé API",
		reqTitle: "Requête",
		resTitle: "Réponse",
		comment: "# interroge les trois moteurs, renvoie une seule liste classée",
		snippet: "Inférence privée sur des modèles ouverts, derrière un endpoint OpenAI-compatible.",
		code: "Requête et réponse",
		copy: "Copier",
		copied: "Copié",
		copyCode: "Copier le code",
	},
	final: {
		h2: ["La recherche,", "sans la surveillance."],
		sub: "L'ancrage de vos agents dans le web, facturé à la requête, privé par conception.",
		note: "Aucun profilage, aucun historique, trois moteurs dans une seule réponse.",
	},
});

export const search = { en, fr };
