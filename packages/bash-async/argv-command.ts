// Fork addition: cmd_async runs a program with an argv array. Jobs still run through Pi's bash
// execution (logs, timeout, kill tree), so the argv is turned into a bash command here, quoted by
// code instead of by the model: every word is single-quoted, where bash treats every byte literally.

export interface ArgvCommandParams {
	command?: unknown;
	args?: unknown;
	stdin?: unknown;
}

export type ArgvCommandResult = { ok: true; command: string; display: string } | { ok: false; error: string };

/** Single-quotes one word for bash; a `'` inside closes the quote, adds `\'`, and reopens it. */
export function shellQuote(word: string): string {
	return `'${word.replaceAll("'", "'\\''")}'`;
}

export function buildArgvCommand(params: ArgvCommandParams): ArgvCommandResult {
	const { command, args = [], stdin } = params;
	if (typeof command !== "string" || command === "") return { ok: false, error: "command must be a non-empty string." };
	if (!Array.isArray(args) || args.some((arg) => typeof arg !== "string"))
		return { ok: false, error: "args must be an array of strings." };
	if (stdin !== undefined && typeof stdin !== "string") return { ok: false, error: "stdin must be a string." };
	// execve cannot carry NUL bytes, and bash would silently cut the word at one.
	if ([command, ...args, stdin ?? ""].some((word) => word.includes("\0")))
		return { ok: false, error: "command, args and stdin must not contain NUL bytes." };
	const argv = [command, ...(args as string[])].map(shellQuote).join(" ");
	// printf is a bash builtin, so a long stdin never hits the exec argument-size limit.
	const shell = stdin === undefined ? `${argv} </dev/null` : `printf '%s' ${shellQuote(stdin)} | ${argv}`;
	return { ok: true, command: shell, display: [command, ...(args as string[])].join(" ") };
}
