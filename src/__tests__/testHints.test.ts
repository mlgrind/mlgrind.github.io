import { describe, expect, it } from "vitest";
import { allProblems, getProblemById } from "../data/problems";
import { functionNameOf, testProgram } from "../lib/pythonProgram";
import type { Language, TestCase } from "../types";
import { findPython, runPrograms } from "./nativePython";

const python = findPython();

const run = (code: string, tests: TestCase[], fn: string, language: Language = "numpy") =>
  runPrograms(python!, [testProgram(code, tests, fn, language)], language === "pytorch" ? "shim" : "none")[0];
const test = (input: string, expected: string): TestCase => ({ id: "1", description: "t", input, expected, hidden: false });

describe.skipIf(!python)("test hints", () => {
  const creation = getProblemById("numpy-array-creation")!;
  const hints = (body: string) =>
    run(`import numpy as np\ndef create_arrays():\n${body}`, creation.testCases, "create_arrays").map((r) => r.hint ?? null);

  it.each([
    ["nothing returned", "    np.zeros((3, 4))", /returned nothing/],
    ["one array", "    return np.linspace(0, 1, 5)", /should return a dictionary .*'zeros'.* a NumPy array/],
    ["a tuple", "    return np.zeros((3, 4)), np.eye(4)", /returned a tuple/],
    ["dictionary lines without braces", "    'zeros': np.zeros((3, 4))", /curly braces/],
    ["shape as two numbers", "    return {'zeros': np.zeros(3, 4)}", /shape as one tuple/],
    ["an empty function", "", /no code yet/],
    ["a syntax error", "    return {'zeros': np.zeros((3, 4)}", /could not read your code/],
  ])("explains %s", (_name, body, pattern) => {
    expect(hints(body)[0]).toMatch(pattern);
  });

  it("names a missing key and an unfilled one", () => {
    const result = hints("    return {'zeros': np.zeros((3, 4)), 'linspace': None}");
    expect(result[0]).toBeNull();
    expect(result[1]).toMatch(/'linspace' is still None/);
    expect(result[2]).toMatch(/no 'eye' key\. Its keys: 'zeros', 'linspace'/);
  });

  it("explains a renamed function and a missing return with plain arguments", () => {
    expect(run("def add(x):\n    return x", [test("[1, 2]", "3")], "total")[0].hint).toMatch(/Keep that function name/);
    expect(run("def total(x):\n    x.sum()", [test("[1, 2]", "3")], "total")[0].hint).toMatch(/total\(\) returned nothing/);
  });

  it("covers methods that return nothing", () => {
    const code = "class Net:\n    def forward(self, x):\n        x.sum()";
    expect(run(code, [test("Net().forward(np.ones(2)).shape", "(2,)")], "forward")[0].hint).toMatch(/was None/);
  });

  it("stays quiet for ordinary wrong answers and passing tests", () => {
    expect(run("def total(x):\n    return 4", [test("[1, 2]", "3")], "total")[0].hint).toBeNull();
    expect(run("def total(x):\n    return 3", [test("[1, 2]", "3")], "total")[0].hint).toBeNull();
  });

  it("never blames a missing return on a function that is meant to return None", () => {
    // Force every reference solution to fail, then look for the "returned nothing" hint.
    const wrong = (tests: TestCase[]) => tests.map((t) => ({ ...t, expected: "'never'" }));
    for (const language of ["numpy", "pytorch"] as const) {
      const tracks = allProblems.map((p) => (language === "numpy" ? p : p.pytorch!));
      const results = runPrograms(
        python!,
        tracks.map((t) => testProgram(t.solution, wrong(t.testCases), functionNameOf(t.starterCode), language)),
        language === "pytorch" ? "shim" : "none",
      );
      const blamed = results.flatMap((r, i) => r.filter((c) => c.hint).map((c) => `${allProblems[i].id} #${c.id}: ${c.hint}`));
      expect(blamed, blamed.join("\n")).toEqual([]);
    }
  }, 60_000);
});
