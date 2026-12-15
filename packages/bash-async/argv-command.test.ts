import { execFileSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { buildArgvCommand } from "./argv-command.js";

// Pi's bash tool runs jobs with bash, so the round trip goes through a real bash.
const run = (params: Parameters<typeof buildArgvCommand>[0]) => {
	const built = buildArgvCommand(params);
	if (!built.ok) throw new Error(built.error);
	return execFileSync("bash", ["-c", built.command], { encoding: "utf8" });
};

describe("buildArgvCommand", () => {
	const nasty = ["`echo hi` $HOME $(id)", "it's \"q\" \\ \\'", "line1\nline2", "*.ts ~ !! {a,b}", "", "ü ✓"];

	it("passes every argument verbatim through bash", () => {
		const printed = run({ command: "printf", args: ["%s\\0", ...nasty] });
		expect(printed.split("\0").slice(0, -1)).toEqual(nasty);
	});

	it("passes stdin verbatim, and gives an empty stdin when omitted", () => {
		expect(run({ command: "cat", stdin: nasty.join("\n") })).toBe(nasty.join("\n"));
		expect(run({ command: "cat" })).toBe("");
	});

	it("rejects invalid input", () => {
		expect(buildArgvCommand({ command: "" }).ok).toBe(false);
		expect(buildArgvCommand({ command: "x", args: [1] }).ok).toBe(false);
		expect(buildArgvCommand({ command: "x", args: ["a\0b"] }).ok).toBe(false);
		expect(buildArgvCommand({ command: "x", stdin: 1 }).ok).toBe(false);
	});
});
