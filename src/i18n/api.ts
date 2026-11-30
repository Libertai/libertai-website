/**
 * Every user-facing string on the API page, in both languages. The page
 * component renders one structure from whichever table it is handed, so the
 * English and French pages cannot drift apart in layout or behaviour.
 */
export interface ApiCtx {
	flagship: string;
	/** "Qwen3.8-27B (TEE) and Hermes 3 8B (TEE)" */
	teeList: string;
}

/**
 * The console's example tokenizer: words and punctuation, with long words cut
 * into word pieces the way a BPE vocabulary would. The page renders its
 * finished figures with this at build time and the script streams with it, so
 * the two always agree.
 */
export const exampleTokens = (text: string): string[] => {
	const out: string[] = [];
	for (const [piece] of text.matchAll(/\s*[\p{L}\p{N}'’]+|\s*[^\p{L}\p{N}\s]/gu)) {
		const lead = piece.length - piece.trimStart().length;
		const word = piece.slice(lead);
		if (word.length <= 7) {
			out.push(piece);
			continue;
		}
		const n = Math.ceil(word.length / 6);
		const size = Math.ceil(word.length / n);
		for (let i = 0; i < word.length; i += size) out.push((i === 0 ? piece.slice(0, lead) : "") + word.slice(i, i + size));
	}
	return out;
};

export const api = {
	en: (c: ApiCtx) => ({
		meta: {
			title: "Confidential Inference API",
			description:
				"Private and confidential AI inference API. OpenAI-compatible, pay-per-token, with open-source models running on decentralized infrastructure. No data logging.",
		},
		hero: {
			h1: ["The private", "inference API."],
			sub: `A drop-in, <b>OpenAI-compatible</b> endpoint for ${c.flagship} and the leading open models. Confidential by design, with subscriptions or pay-per-token credits and no KYC. Keep your SDK and change one line.`,
			key: "Get an API key",
			docs: "Read the docs",
			works: "Works with the tools you already use",
			points: ["OpenAI-compatible", "Pay per token", "Nothing retained"],
		},
		console: {
			title: "Endpoint console",
			model: "Model",
			tee: "Sealed enclave · TEE",
			std: "No retention",
			resp: "Example response",
			streaming: "Streaming",
			done: "200 OK",
			tokens: "Tokens",
			cost: "Cost of this request",
			inTok: "in",
			outTok: "out",
			inPrice: "Input / 1M",
			outPrice: "Output / 1M",
			perM: "/ 1M",
			send: "Send again",
			note: "Example response. The cost is its tokens at the selected model's live per-token price.",
			prompt: "Explain confidential inference.",
			answer:
				"Confidential inference runs your prompt inside an attested enclave. The operator can't read it, nothing is logged, and no data is kept once the response streams back.",
			announce: "Response complete",
		},
		proof: {
			h2: "The infrastructure can't remember you.",
			lead: "Requests are processed and forgotten. Sensitive workloads run inside Trusted Execution Environments with remote attestation, so you can verify the enclave instead of trusting a policy.",
			models: `Today the confidential models are ${c.teeList}. Every other model runs under the same no-retention policy.`,
			link: "See how privacy works",
			plate: "Enclave · attested",
			measure: "Launch measurement",
			onAleph: "On Aleph",
			host: "Host",
			tee: "Confidential models",
			checks: [
				{ t: "Nothing stored", d: "Prompts and responses are processed and forgotten; billing keeps token counts, never content." },
				{ t: "Nothing trained on you", d: "Your prompts never become weights and are never used to train, tune or evaluate a model." },
				{ t: "Attested in hardware", d: "Confidential models run in a sealed enclave that even the machine's operator cannot read." },
			],
			source: "Measurement read live from Aleph",
			verify: "Verify it yourself",
			published: "Published on Aleph",
		},
		catalog: {
			h2: "One endpoint for the open-model catalog.",
			lead: "The full OpenAI-compatible surface, running on a decentralized network that cannot keep your data. Everything you'd expect from a modern inference API, with privacy built into the architecture.",
			card: "Rate card",
			cardUnit: "models · USD per 1M tokens",
			cols: { model: "Model", id: "model", caps: "Capabilities", ctx: "Context", in: "Input", out: "Output" },
			flagship: "Flagship",
			modelsH: "The leading open models, one key.",
			modelsP: `${c.flagship} leads, and the rest of the catalog is one parameter away. Prices shown are per-token credit rates; subscriptions cover steady usage at a fixed price.`,
			modelsLink: "Browse all models",
			payH: "Subscribe, or pay per token.",
			payP: "A subscription gives you a fixed monthly price for steady usage. Direct credits bill per million tokens, and overflow past your subscription is charged at the same per-token rate. There are no seats and no KYC.",
			payLink: "Pricing details",
			meter: "Billing · this month",
			illus: "Illustrative",
			sub: "Subscription · fixed price",
			over: "Overflow · credits, per 1M tokens",
			then: "Flat monthly price, then",
			inOut: ["in", "out per 1M"],
		},
		migrate: {
			h2: "Your code already works.",
			lead: "The API mirrors the OpenAI spec across chat, tools, vision, embeddings and streaming. Point your client at a new base URL and keep everything else: SDK, prompts and stack.",
			panel: "The entire migration",
			comment: "# one line changes",
			guide: "Read the migration guide",
		},
		samples: {
			h2: "Call it from anywhere.",
			lead: "A plain HTTPS endpoint that speaks the OpenAI dialect. Reach for the terminal, the official SDKs, or wire it straight into your agents.",
			ways: [
				{ t: "From the terminal", d: "One curl call and you're streaming tokens, which suits scripts and quick tests.", link: "cURL reference", tab: "curl" },
				{ t: "With the OpenAI SDK", d: "Use the official Python or JavaScript clients. Only the base URL changes.", link: "SDK guide", tab: "py" },
				{ t: "Inside your agents", d: "Function calling and JSON output plug into the agent frameworks you already run.", link: "Tool calling", tab: "tools" },
			],
			show: "Show sample",
			tabs: { curl: "cURL", py: "Python", js: "JavaScript", tools: "Tool calling" },
			label: "Code samples",
			curlComment: "# the same request you already send OpenAI",
			toolsPrompt: "Find the latest Aleph Cloud news.",
			copy: "Copy",
			copied: "Copied",
			copyCode: "Copy code",
		},
		final: {
			h2: ["Build private,", "today."],
			note: "Create a key, change one line, ship.",
		},
	}),

	fr: (c: ApiCtx) => ({
		meta: {
			title: "API d'inférence confidentielle",
			description:
				"API d'inférence IA privée et confidentielle. OpenAI-compatible, facturée au jeton, avec des modèles open source exécutés sur une infrastructure décentralisée. Aucune journalisation des données.",
		},
		hero: {
			h1: ["L'API d'inférence", "privée."],
			sub: `Un endpoint <b>OpenAI-compatible</b> en remplacement direct, pour ${c.flagship} et les principaux modèles ouverts. Confidentiel par conception, sur abonnement ou en crédits facturés au jeton, sans KYC. Gardez votre SDK et changez une seule ligne.`,
			key: "Obtenir une clé API",
			docs: "Lire la documentation",
			works: "Compatible avec les outils que vous utilisez déjà",
			points: ["OpenAI-compatible", "Paiement au jeton", "Aucune conservation"],
		},
		console: {
			title: "Console de l'endpoint",
			model: "Modèle",
			tee: "Enclave scellée · TEE",
			std: "Aucune conservation",
			resp: "Exemple de réponse",
			streaming: "En cours",
			done: "200 OK",
			tokens: "Jetons",
			cost: "Coût de cette requête",
			inTok: "entrée",
			outTok: "sortie",
			inPrice: "Entrée / 1M",
			outPrice: "Sortie / 1M",
			perM: "/ 1M",
			send: "Renvoyer",
			note: "Exemple de réponse. Le coût correspond à ses jetons au prix actuel du modèle choisi.",
			prompt: "Explique l’inférence confidentielle.",
			answer:
				"L'inférence confidentielle exécute votre prompt dans une enclave attestée. L'opérateur ne peut pas le lire, rien n'est journalisé et aucune donnée n'est conservée une fois la réponse renvoyée.",
			announce: "Réponse terminée",
		},
		proof: {
			h2: "L'infrastructure ne peut pas se souvenir de vous.",
			lead: "Les requêtes sont traitées puis oubliées. Les charges sensibles s'exécutent dans des environnements d'exécution de confiance (TEE) avec attestation à distance : vous vérifiez l'enclave au lieu de vous fier à une politique.",
			models: `Les modèles confidentiels sont aujourd'hui ${c.teeList}. Tous les autres modèles suivent la même politique de non-conservation.`,
			link: "Comprendre notre modèle de confidentialité",
			plate: "Enclave · attestée",
			measure: "Mesure de lancement",
			onAleph: "Sur Aleph",
			host: "Hôte",
			tee: "Modèles confidentiels",
			checks: [
				{ t: "Aucune conservation", d: "Les prompts et les réponses sont traités puis oubliés ; la facturation ne garde que le nombre de jetons, jamais le contenu." },
				{ t: "Aucun entraînement sur vos données", d: "Vos prompts ne deviennent jamais des poids et ne servent jamais à entraîner, ajuster ou évaluer un modèle." },
				{ t: "Attestation matérielle", d: "Les modèles confidentiels tournent dans une enclave scellée que même l'opérateur de la machine ne peut pas lire." },
			],
			source: "Mesure lue en direct sur Aleph",
			verify: "Vérifier par vous-même",
			published: "Publiée sur Aleph",
		},
		catalog: {
			h2: "Un seul endpoint pour le catalogue ouvert.",
			lead: "Toute la surface de l'API OpenAI-compatible, sur un réseau décentralisé incapable de conserver vos données. Tout ce que vous attendez d'une API d'inférence moderne, avec la confidentialité inscrite dans l'architecture.",
			card: "Grille tarifaire",
			cardUnit: "modèles · USD par 1M jetons",
			cols: { model: "Modèle", id: "model", caps: "Capacités", ctx: "Contexte", in: "Entrée", out: "Sortie" },
			flagship: "Modèle phare",
			modelsH: "Les principaux modèles ouverts, une seule clé.",
			modelsP: `${c.flagship} en tête, et le reste du catalogue à un paramètre près. Les prix affichés sont les tarifs des crédits au jeton ; les abonnements couvrent un usage régulier à prix fixe.`,
			modelsLink: "Parcourir tous les modèles",
			payH: "Abonnez-vous, ou payez au jeton.",
			payP: "L'abonnement vous donne un prix mensuel fixe pour un usage régulier. Les crédits directs sont facturés au million de jetons, et le dépassement au-delà de l'abonnement est facturé au même tarif par jeton. Pas de facturation par utilisateur, et pas de KYC.",
			payLink: "Détails des tarifs",
			meter: "Facturation · ce mois-ci",
			illus: "Indicatif",
			sub: "Abonnement · prix fixe",
			over: "Dépassement · crédits, par million de jetons",
			then: "Prix mensuel fixe, puis",
			inOut: ["en entrée", "en sortie par million"],
		},
		migrate: {
			h2: "Votre code fonctionne déjà.",
			lead: "L'API reprend la spécification OpenAI : chat, outils, vision, embeddings et streaming. Pointez votre client vers une nouvelle base URL et conservez tout le reste : SDK, prompts et stack.",
			panel: "Toute la migration",
			comment: "# une seule ligne change",
			guide: "Lire le guide de migration",
		},
		samples: {
			h2: "Appelez-la de partout.",
			lead: "Un simple endpoint HTTPS qui parle le dialecte OpenAI. Utilisez le terminal, les SDK officiels, ou branchez-le directement sur vos agents.",
			ways: [
				{ t: "Depuis le terminal", d: "Un seul appel curl et les jetons arrivent en streaming, ce qui convient aux scripts et aux tests rapides.", link: "Référence cURL", tab: "curl" },
				{ t: "Avec le SDK OpenAI", d: "Utilisez les clients officiels Python ou JavaScript. Seule la base URL change.", link: "Guide SDK", tab: "py" },
				{ t: "Dans vos agents", d: "L'appel de fonctions et la sortie JSON s'intègrent aux frameworks d'agents que vous utilisez déjà.", link: "Appel d'outils", tab: "tools" },
			],
			show: "Voir l'exemple",
			tabs: { curl: "cURL", py: "Python", js: "JavaScript", tools: "Appel d'outils" },
			label: "Exemples de code",
			curlComment: "# la même requête que vous envoyez déjà à OpenAI",
			toolsPrompt: "Trouve les dernières actualités d’Aleph Cloud.",
			copy: "Copier",
			copied: "Copié",
			copyCode: "Copier le code",
		},
		final: {
			h2: ["Passez au privé,", "dès aujourd'hui."],
			note: "Créez une clé, changez une ligne, déployez.",
		},
	}),
};

export type ApiCopy = ReturnType<(typeof api)["en"]>;
