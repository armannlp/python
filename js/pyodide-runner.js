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
has_loop = any(isinstance(node, (ast.For, ast.While)) for node in ast.walk(tree))
func_defs = {node.name: node for node in ast.walk(tree) if isinstance(node, ast.FunctionDef)}

call_names = set()
printed_only_literal = False
printed_only_constant = False

for node in ast.walk(tree):
    if isinstance(node, ast.Call):
        if isinstance(node.func, ast.Name):
            call_names.add(node.func.id)
            if node.func.id == "print" and len(node.args) == 1:
                arg = node.args[0]
                if isinstance(arg, ast.Constant):
                    printed_only_constant = True
                    if isinstance(arg.value, str):
                        printed_only_literal = True
        elif isinstance(node.func, ast.Attribute):
            call_names.add(node.func.attr)

forbid_const_return = False
if rules.get("forbidConstantReturn"):
    for fn in func_defs.values():
        for sub in ast.walk(fn):
            if isinstance(sub, ast.Return) and isinstance(sub.value, ast.Constant):
                forbid_const_return = True

missing_names = [n for n in rules.get("requiredNames", []) if n not in names_used]
missing_funcs = [f for f in rules.get("requiredFunctions", []) if f not in func_defs]
missing_calls = [c for c in rules.get("requiredCallNames", []) if c not in call_names]

result = {
    "ok": True,
    "missingNames": missing_names,
    "missingFuncs": missing_funcs,
    "missingCalls": missing_calls,
    "missingAdd": bool(rules.get("requireAddition")) and not has_add,
    "missingLoop": bool(rules.get("requiredLoop")) and not has_loop,
    "printedLiteral": bool(rules.get("forbidLiteralInPrint")) and printed_only_literal,
    "printedConstant": bool(rules.get("forbidConstantPrint")) and printed_only_constant,
    "forbidConstantReturn": forbid_const_return
}

if (
    result["missingNames"]
    or result["missingFuncs"]
    or result["missingCalls"]
    or result["missingAdd"]
    or result["missingLoop"]
    or result["printedLiteral"]
    or result["printedConstant"]
    or result["forbidConstantReturn"]
):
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
