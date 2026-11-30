/**
 * JSON for embedding in an inline <script> (application/json or ld+json).
 * JSON.stringify leaves `<`, `>` and `&` alone, so a string such as an Aleph
 * node operator's chosen name containing `</script>` would end the tag and
 * inject markup. Escaping them as \u sequences keeps the JSON identical once
 * parsed and makes breaking out of the tag impossible. The two line
 * separators are escaped too, for engines that still treat them as newlines.
 */
const LINE_SEP = new RegExp(String.fromCharCode(0x2028), "g");
const PARA_SEP = new RegExp(String.fromCharCode(0x2029), "g");

export const jsonForScript = (value: unknown): string =>
	JSON.stringify(value)
		.replace(/</g, "\\u003c")
		.replace(/>/g, "\\u003e")
		.replace(/&/g, "\\u0026")
		.replace(LINE_SEP, "\\u2028")
		.replace(PARA_SEP, "\\u2029");
