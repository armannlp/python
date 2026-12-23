// js/pyodide-runner.js
let pyodideInstance = null;

async function initPyodide() {
  const statusEl = document.getElementById("pyodide-status");
  try {
    pyodideInstance = await loadPyodide();
    statusEl.textContent = "Python Ready ✅";
  } catch (err) {
    statusEl.textContent = "Failed to load Python";
  }
}

async function runPythonCode(code) {
  if (!pyodideInstance) return { output: "", error: "Python is still loading..." };
  let output = "";
  pyodideInstance.setStdout({ batched: (msg) => (output += msg + "\n") });
  try {
    await pyodideInstance.runPythonAsync(code);
    return { output: output.trim(), error: null };
  } catch (err) {
    return { output: output.trim(), error: err.message };
  }
}

async function checkCodeStructure(code, rules = {}) {
  if (!pyodideInstance || !rules) return { ok: true, reason: null };

  pyodideInstance.globals.set("student_code", code);
  pyodideInstance.globals.set("rules_json", JSON.stringify(rules));

  const validatorScript = `
import ast, json

rules = json.loads(rules_json)
tree = ast.parse(student_code)

names_used = {node.id for node in ast.walk(tree) if isinstance(node, ast.Name)}
has_add = any(isinstance(node, ast.BinOp) and isinstance(node.op, ast.Add) for node in ast.walk(tree))

printed_only_literal = False
if rules.get("forbidLiteralInPrint"):
    for node in ast.walk(tree):
        if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id == "print":
            if len(node.args) == 1 and isinstance(node.args[0], ast.Constant):
                printed_only_literal = True

missing_names = [n for n in rules.get("requiredNames", []) if n not in names_used]

result = {
    "ok": True,
    "missingNames": missing_names,
    "missingAdd": bool(rules.get("requireAddition")) and not has_add,
    "printedLiteral": printed_only_literal
}

if result["missingNames"] or result["missingAdd"] or result["printedLiteral"]:
    result["ok"] = False

json.dumps(result)
`;

  try {
    const raw = await pyodideInstance.runPythonAsync(validatorScript);
    return JSON.parse(raw);
  } catch (err) {
    return { ok: false, syntaxError: err.message };
  }
}

//tests
async function runTestCases(code, testCases = []) {
  if (!pyodideInstance) {
    return { passed: false, results: [], error: "Python is still loading..." };
  }

  // Isolate student definitions in a fresh namespace so previous runs don't leak state
  pyodideInstance.globals.set("student_code", code);
  pyodideInstance.globals.set("test_cases_json", JSON.stringify(testCases));

  const runnerScript = `
import json

ns = {}
exec(student_code, ns)
cases = json.loads(test_cases_json)
results = []
all_passed = True

for c in cases:
    expr = c["call"]
    expected = c["expected"]
    actual = eval(expr, {}, ns)
    matched = (actual == expected)
    if not matched:
        all_passed = False
    results.append({
        "call": expr,
        "matched": matched,
        "label": c.get("label", {})
    })

json.dumps({"passed": all_passed, "results": results, "error": None})
`;

  try {
    const raw = await pyodideInstance.runPythonAsync(runnerScript);
    return JSON.parse(raw);
  } catch (err) {
    return { passed: false, results: [], error: err.message };
  }
}
