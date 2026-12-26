/** In characters; the backend rejects longer messages. */
export const MAX_MESSAGE_LENGTH = 1000;

/** Characters are counted as the backend does, so an emoji is mostly one. */
export const isTooLong = (text: string) => [...text].length > MAX_MESSAGE_LENGTH;

/** Cuts a text into messages, preferably between lines, else between words. */
export function splitMessage(text: string): string[] {
	const parts: string[] = [];
	let rest = [...text.trim()];
	while (rest.length > MAX_MESSAGE_LENGTH) {
		// One more than fits, as the break may be right after the last one.
		const head = rest.slice(0, MAX_MESSAGE_LENGTH + 1);
		let cut = head.lastIndexOf("\n");
		if (cut <= 0) cut = head.lastIndexOf(" ");
		if (cut <= 0) cut = MAX_MESSAGE_LENGTH;
		parts.push(rest.slice(0, cut).join("").trimEnd());
		rest = [...rest.slice(cut).join("").trimStart()];
	}
	parts.push(rest.join(""));
	return parts.filter(Boolean);
}
