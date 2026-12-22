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
