"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const solverSelect = document.getElementById("solver");
  const scenarioSelect = document.getElementById("scenario");
  const sizeSelect = document.getElementById("size");
  const loadExampleBtn = document.getElementById("loadExample");
  const analyzeBtn = document.getElementById("analyzeBtn");

  const demandRiseInput = document.getElementById("demandRise");
  const routeLossInput = document.getElementById("routeLoss");
  const tinyPertInput = document.getElementById("tinyPert");
  const tolInput = document.getElementById("tol");
  const maxIterInput = document.getElementById("maxIter");
  const omegaInput = document.getElementById("omega");

  const iterControls = document.getElementById("iterControls");
  const omegaBox = document.getElementById("omegaBox");
  const matrixGrid = document.getElementById("matrixGrid");
  const messageBox = document.getElementById("message");

  const resultBox = document.getElementById("result");
  const compareTable = document.getElementById("compareTable");
  const iterPanel = document.getElementById("iterPanel");
  const iterTable = document.getElementById("iterTable");
  const errorPanel = document.getElementById("errorPanel");
  const algorithmText = document.getElementById("algorithmText");

  const rumorCanvas = document.getElementById("rumorChart");
  const errorCanvas = document.getElementById("errorChart");

  const answerDemand5 = document.getElementById("answerDemand5");
  const answerChange = document.getElementById("answerChange");
  const answerConditioning = document.getElementById("answerConditioning");
  const answerRumorImpact = document.getElementById("answerRumorImpact");
  const answerVulnerable = document.getElementById("answerVulnerable");

  let rumorChart = null;
  let errorChart = null;

  const zoneNames = ["Mercado Norte", "Mercado Centro", "Mercado Sur", "Mercado Este", "Mercado Oeste"];

  const scenarioDefaults = {
    bajo: { demand: 5, route: 2 },
    medio: { demand: 12, route: 6 },
    alto: { demand: 22, route: 12 },
    panico: { demand: 35, route: 20 }
  };

  const methodNames = {
    lu: "LU con pivoteo parcial",
    jacobi: "Jacobi",
    gauss: "Gauss-Seidel",
    sor: "SOR",
    cg: "Gradiente Conjugado"
  };

  function zoneName(i) {
    return zoneNames[i] || "Zona " + (i + 1);
  }

  function fmt(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(4);
  }

  function pct(value) {
    if (!Number.isFinite(value)) return "0.00%";
    return Number(value).toFixed(2) + "%";
  }

  function showMessage(text, type) {
    messageBox.innerHTML = "<div class='alert alert-" + type + " mb-0'>" + text + "</div>";
  }

  function clearMessage() {
    messageBox.innerHTML = "";
  }

  function zeros(n) {
    return Array(n).fill(0);
  }

  function copyMatrix(A) {
    return A.map(function (row) {
      return row.slice();
    });
  }

  function dot(a, b) {
    let s = 0;
    for (let i = 0; i < a.length; i++) s += a[i] * b[i];
    return s;
  }

  function norm2(v) {
    return Math.sqrt(dot(v, v));
  }

  function subtract(a, b) {
    const r = [];
    for (let i = 0; i < a.length; i++) r.push(a[i] - b[i]);
    return r;
  }

  function matVec(A, x) {
    const r = [];
    for (let i = 0; i < A.length; i++) {
      let s = 0;
      for (let j = 0; j < A[i].length; j++) s += A[i][j] * x[j];
      r.push(s);
    }
    return r;
  }

  function transpose(A) {
    const T = [];
    for (let j = 0; j < A[0].length; j++) {
      T[j] = [];
      for (let i = 0; i < A.length; i++) T[j][i] = A[i][j];
    }
    return T;
  }

  function multiplyMatrices(A, B) {
    const C = [];
    for (let i = 0; i < A.length; i++) {
      C[i] = [];
      for (let j = 0; j < B[0].length; j++) {
        let s = 0;
        for (let k = 0; k < B.length; k++) s += A[i][k] * B[k][j];
        C[i][j] = s;
      }
    }
    return C;
  }

  function normInfMatrix(A) {
    let max = 0;
    for (let i = 0; i < A.length; i++) {
      let sum = 0;
      for (let j = 0; j < A[i].length; j++) sum += Math.abs(A[i][j]);
      if (sum > max) max = sum;
    }
    return max;
  }

  function relError(newX, oldX) {
    return norm2(subtract(newX, oldX)) / Math.max(norm2(newX), 1e-12);
  }

  function updateControls() {
    const solver = solverSelect.value;

    if (solver === "lu") {
      iterControls.classList.add("d-none");
    } else {
      iterControls.classList.remove("d-none");
    }

    if (solver === "sor") {
      omegaBox.classList.remove("d-none");
    } else {
      omegaBox.classList.add("d-none");
    }
  }

  function applyScenarioDefaults() {
    const s = scenarioDefaults[scenarioSelect.value] || scenarioDefaults.medio;
    demandRiseInput.value = s.demand;
    routeLossInput.value = s.route;
  }

  function buildMatrixGrid() {
    const n = Number(sizeSelect.value);

    let html = "";
    html += "<div class='table-responsive'>";
    html += "<table class='table table-sm table-bordered align-middle text-center matrix-table'>";
    html += "<thead class='table-light'><tr>";
    html += "<th>Fila</th>";

    for (let j = 0; j < n; j++) {
      html += "<th>x" + (j + 1) + "<br><small>" + zoneName(j) + "</small></th>";
    }

    html += "<th>b<br><small>Demanda</small></th>";
    html += "</tr></thead><tbody>";

    for (let i = 0; i < n; i++) {
      html += "<tr>";
      html += "<th class='table-light'>E" + (i + 1) + "</th>";

      for (let j = 0; j < n; j++) {
        html += "<td><input id='a-" + i + "-" + j + "' type='number' class='form-control form-control-sm' step='any' value='" + (i === j ? 1 : 0) + "'></td>";
      }

      html += "<td><input id='b-" + i + "' type='number' class='form-control form-control-sm' step='any' value='0'></td>";
      html += "</tr>";
    }

    html += "</tbody></table></div>";
    matrixGrid.innerHTML = html;
  }

  function hilbertMatrix(n) {
    const A = [];
    for (let i = 0; i < n; i++) {
      A[i] = [];
      for (let j = 0; j < n; j++) {
        A[i][j] = 1 / (i + j + 1);
      }
    }
    return A;
  }

  function loadExample() {
    const n = Number(sizeSelect.value);
    const A = hilbertMatrix(n);

    const target = [120, 110, 100, 90, 80].slice(0, n);
    const b = matVec(A, target);

    buildMatrixGrid();

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        document.getElementById("a-" + i + "-" + j).value = A[i][j].toFixed(6);
      }
      document.getElementById("b-" + i).value = b[i].toFixed(6);
    }

    showMessage("Ejemplo sensible cargado. Analiza el impacto del rumor para ver cómo cambia la solución.", "info");
  }

  function readSystem() {
    const n = Number(sizeSelect.value);
    const A = [];
    const b = [];

    for (let i = 0; i < n; i++) {
      A[i] = [];
      for (let j = 0; j < n; j++) {
        const value = Number(document.getElementById("a-" + i + "-" + j).value);
        if (!Number.isFinite(value)) {
          throw new Error("El valor A[" + (i + 1) + "," + (j + 1) + "] no es válido.");
        }
        A[i][j] = value;
      }

      const bv = Number(document.getElementById("b-" + i).value);
      if (!Number.isFinite(bv)) {
        throw new Error("El valor b[" + (i + 1) + "] no es válido.");
      }
      b[i] = bv;
    }

    return { A: A, b: b };
  }

  function readConfig() {
    const tol = Number(tolInput.value);
    const maxIter = Number(maxIterInput.value);
    const omega = Number(omegaInput.value);

    return {
      tol: Number.isFinite(tol) && tol > 0 ? tol : 0.0001,
      maxIter: Number.isFinite(maxIter) && maxIter > 0 ? Math.floor(maxIter) : 120,
      omega: Number.isFinite(omega) && omega > 0 ? omega : 1.1
    };
  }

  function solveLU(A, b) {
    const n = A.length;
    const M = copyMatrix(A);
    const rhs = b.slice();

    for (let k = 0; k < n; k++) {
      let pivot = k;
      let max = Math.abs(M[k][k]);

      for (let i = k + 1; i < n; i++) {
        if (Math.abs(M[i][k]) > max) {
          max = Math.abs(M[i][k]);
          pivot = i;
        }
      }

      if (max < 1e-14) {
        throw new Error("La matriz es singular o casi singular.");
      }

      if (pivot !== k) {
        const tempRow = M[k];
        M[k] = M[pivot];
        M[pivot] = tempRow;

        const tempB = rhs[k];
        rhs[k] = rhs[pivot];
        rhs[pivot] = tempB;
      }

      for (let i = k + 1; i < n; i++) {
        const factor = M[i][k] / M[k][k];
        M[i][k] = factor;

        for (let j = k + 1; j < n; j++) {
          M[i][j] -= factor * M[k][j];
        }
      }
    }

    const y = zeros(n);

    for (let i = 0; i < n; i++) {
      let sum = rhs[i];
      for (let j = 0; j < i; j++) sum -= M[i][j] * y[j];
      y[i] = sum;
    }

    const x = zeros(n);

    for (let i = n - 1; i >= 0; i--) {
      let sum = y[i];
      for (let j = i + 1; j < n; j++) sum -= M[i][j] * x[j];

      if (Math.abs(M[i][i]) < 1e-14) {
        throw new Error("No se puede resolver por pivote cero.");
      }

      x[i] = sum / M[i][i];
    }

    return {
      x: x,
      iterations: [],
      converged: true,
      extra: "LU es un método directo, por eso no requiere iteraciones."
    };
  }

  function validateDiagonal(A) {
    for (let i = 0; i < A.length; i++) {
      if (Math.abs(A[i][i]) < 1e-14) {
        throw new Error("La diagonal contiene un valor cero. El método iterativo no puede continuar.");
      }
    }
  }

  function solveJacobi(A, b, tol, maxIter) {
    validateDiagonal(A);

    const n = A.length;
    let x = zeros(n);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const nx = zeros(n);

      for (let i = 0; i < n; i++) {
        let sum = b[i];
        for (let j = 0; j < n; j++) {
          if (i !== j) sum -= A[i][j] * x[j];
        }
        nx[i] = sum / A[i][i];
      }

      const err = relError(nx, x);
      iterations.push({ k: k, x: nx.slice(), error: err });

      if (err < tol) {
        return { x: nx, iterations: iterations, converged: true, extra: "Jacobi convergió en " + k + " iteraciones." };
      }

      x = nx;
    }

    return { x: x, iterations: iterations, converged: false, extra: "Jacobi llegó al máximo de iteraciones. La red puede estar mal condicionada o no favorecer la convergencia." };
  }

  function solveGauss(A, b, tol, maxIter) {
    validateDiagonal(A);

    const n = A.length;
    let x = zeros(n);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const old = x.slice();

      for (let i = 0; i < n; i++) {
        let sum = b[i];
        for (let j = 0; j < n; j++) {
          if (i !== j) sum -= A[i][j] * x[j];
        }
        x[i] = sum / A[i][i];
      }

      const err = relError(x, old);
      iterations.push({ k: k, x: x.slice(), error: err });

      if (err < tol) {
        return { x: x, iterations: iterations, converged: true, extra: "Gauss-Seidel convergió en " + k + " iteraciones." };
      }
    }

    return { x: x, iterations: iterations, converged: false, extra: "Gauss-Seidel llegó al máximo de iteraciones. Puede haber sensibilidad alta." };
  }

  function solveSOR(A, b, tol, maxIter, omega) {
    validateDiagonal(A);

    if (omega <= 0 || omega >= 2) {
      throw new Error("Omega debe estar entre 0 y 2 para SOR.");
    }

    const n = A.length;
    let x = zeros(n);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const old = x.slice();

      for (let i = 0; i < n; i++) {
        let sum = b[i];

        for (let j = 0; j < n; j++) {
          if (i !== j) sum -= A[i][j] * x[j];
        }

        const gs = sum / A[i][i];
        x[i] = (1 - omega) * old[i] + omega * gs;
      }

      const err = relError(x, old);
      iterations.push({ k: k, x: x.slice(), error: err });

      if (err < tol) {
        return { x: x, iterations: iterations, converged: true, extra: "SOR convergió en " + k + " iteraciones con omega = " + omega + "." };
      }
    }

    return { x: x, iterations: iterations, converged: false, extra: "SOR llegó al máximo de iteraciones." };
  }

  function isSymmetric(A) {
    for (let i = 0; i < A.length; i++) {
      for (let j = i + 1; j < A.length; j++) {
        if (Math.abs(A[i][j] - A[j][i]) > 1e-10) return false;
      }
    }
    return true;
  }

  function solveCG(A, b, tol, maxIter) {
    let Aw = copyMatrix(A);
    let bw = b.slice();

    if (!isSymmetric(Aw)) {
      const At = transpose(Aw);
      Aw = multiplyMatrices(At, Aw);
      bw = matVec(At, bw);
    }

    const n = Aw.length;
    let x = zeros(n);
    let r = bw.slice();
    let p = r.slice();
    let rsOld = dot(r, r);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const Ap = matVec(Aw, p);
      const den = dot(p, Ap);

      if (Math.abs(den) < 1e-14) {
        throw new Error("Gradiente Conjugado se detuvo por división muy pequeña.");
      }

      const alpha = rsOld / den;

      for (let i = 0; i < n; i++) {
        x[i] += alpha * p[i];
        r[i] -= alpha * Ap[i];
      }

      const rsNew = dot(r, r);
      const err = Math.sqrt(rsNew) / Math.max(norm2(bw), 1e-12);

      iterations.push({ k: k, x: x.slice(), error: err });

      if (err < tol) {
        return { x: x, iterations: iterations, converged: true, extra: "Gradiente Conjugado convergió en " + k + " iteraciones." };
      }

      const beta = rsNew / Math.max(rsOld, 1e-30);

      for (let i = 0; i < n; i++) {
        p[i] = r[i] + beta * p[i];
      }

      rsOld = rsNew;
    }

    return { x: x, iterations: iterations, converged: false, extra: "Gradiente Conjugado llegó al máximo de iteraciones." };
  }

  function solveByMethod(A, b, method) {
    const cfg = readConfig();

    if (method === "lu") return solveLU(A, b);
    if (method === "jacobi") return solveJacobi(A, b, cfg.tol, cfg.maxIter);
    if (method === "gauss") return solveGauss(A, b, cfg.tol, cfg.maxIter);
    if (method === "sor") return solveSOR(A, b, cfg.tol, cfg.maxIter, cfg.omega);
    if (method === "cg") return solveCG(A, b, cfg.tol, cfg.maxIter);

    throw new Error("Método no reconocido.");
  }

  function conditionNumber(A) {
    try {
      const n = A.length;
      const inv = [];

      for (let i = 0; i < n; i++) {
        inv[i] = Array(n).fill(0);
      }

      for (let col = 0; col < n; col++) {
        const e = zeros(n);
        e[col] = 1;
        const sol = solveLU(A, e).x;

        for (let row = 0; row < n; row++) {
          inv[row][col] = sol[row];
        }
      }

      return normInfMatrix(A) * normInfMatrix(inv);
    } catch (error) {
      return Infinity;
    }
  }

  function classifyCondition(cond) {
    if (!Number.isFinite(cond)) {
      return {
        label: "Sistema muy inestable",
        badge: "badge-soft-red",
        text: "La matriz parece singular o casi singular. La solución puede cambiar drásticamente."
      };
    }

    if (cond < 50) {
      return {
        label: "Sistema estable",
        badge: "badge-soft-green",
        text: "La red no parece demasiado sensible ante pequeños cambios."
      };
    }

    if (cond < 500) {
      return {
        label: "Sensibilidad moderada",
        badge: "badge-soft-orange",
        text: "La red puede responder con cambios visibles cuando se altera la demanda."
      };
    }

    return {
      label: "Sistema mal condicionado",
      badge: "badge-soft-red",
      text: "La red es sensible: pequeños cambios en demanda o rutas pueden generar grandes variaciones."
    };
  }

  function buildRumorScenario(A, b) {
    const demandRise = Number(demandRiseInput.value);
    const routeLoss = Number(routeLossInput.value);

    const d = Number.isFinite(demandRise) ? Math.max(0, demandRise) : 0;
    const r = Number.isFinite(routeLoss) ? Math.min(Math.max(routeLoss, 0), 95) : 0;

    const A2 = copyMatrix(A);
    const b2 = b.slice();

    for (let i = 0; i < b2.length; i++) {
      b2[i] = b2[i] * (1 + d / 100);
    }

    for (let i = 0; i < A2.length; i++) {
      for (let j = 0; j < A2[i].length; j++) {
        A2[i][j] = A2[i][j] * (1 - r / 100);
      }
    }

    return {
      A: A2,
      b: b2,
      demandRise: d,
      routeLoss: r
    };
  }

  function buildTinyScenario(A, b) {
    const p = Number(tinyPertInput.value);
    const pert = Number.isFinite(p) ? Math.max(0, p) : 5;

    const b2 = b.slice();

    for (let i = 0; i < b2.length; i++) {
      const sign = i % 2 === 0 ? 1 : -1;
      b2[i] = b2[i] * (1 + sign * pert / 100);
    }

    return {
      A: copyMatrix(A),
      b: b2,
      pert: pert
    };
  }

  function maxVariation(base, other) {
    let index = 0;
    let maxAbs = -1;
    let maxRel = -1;

    for (let i = 0; i < base.length; i++) {
      const abs = Math.abs(other[i] - base[i]);
      const rel = abs / Math.max(Math.abs(base[i]), 1e-12);

      if (abs > maxAbs) {
        maxAbs = abs;
        maxRel = rel;
        index = i;
      }
    }

    return {
      index: index,
      maxAbs: maxAbs,
      maxRel: maxRel
    };
  }

  function sumVector(v) {
    let s = 0;
    for (let i = 0; i < v.length; i++) s += v[i];
    return s;
  }

  function renderResult(base, rumor, tiny, cond, rumorScenario) {
    const info = classifyCondition(cond);
    const varRumor = maxVariation(base.x, rumor.x);
    const totalBase = sumVector(base.x);
    const totalRumor = sumVector(rumor.x);
    const totalChange = totalRumor - totalBase;
    const totalPct = totalChange / Math.max(Math.abs(totalBase), 1e-12) * 100;

    let html = "";

    html += "<div class='row g-3 mb-3'>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge " + info.badge + " mb-2'>" + info.label + "</span>";
    html += "<h3 class='h6 mb-1'>Condición ≈ " + fmt(cond) + "</h3>";
    html += "<p class='small-muted mb-0'>" + info.text + "</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-orange mb-2'>Impacto del rumor</span>";
    html += "<h3 class='h5 mb-1'>" + pct(totalPct) + "</h3>";
    html += "<p class='small-muted mb-0'>Cambio total estimado.</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-red mb-2'>Zona vulnerable</span>";
    html += "<h3 class='h6 mb-1'>" + zoneName(varRumor.index) + "</h3>";
    html += "<p class='small-muted mb-0'>Mayor variación: " + fmt(varRumor.maxAbs) + " unidades.</p>";
    html += "</div>";
    html += "</div>";

    html += "</div>";

    html += "<div class='alert alert-info'>";
    html += "Con rumor, la demanda aumenta <strong>" + pct(rumorScenario.demandRise) + "</strong> y la capacidad de rutas baja <strong>" + pct(rumorScenario.routeLoss) + "</strong>.";
    html += "</div>";

    if (varRumor.maxRel > 0.30) {
      html += "<div class='alert alert-warning mb-0'>";
      html += "La solución cambia demasiado. El rumor puede causar una redistribución fuerte y aumentar el riesgo de desabastecimiento.";
      html += "</div>";
    } else {
      html += "<div class='alert alert-success mb-0'>";
      html += "La solución cambia, pero de forma moderada. Aun así, debe vigilarse la zona más vulnerable.";
      html += "</div>";
    }

    resultBox.innerHTML = html;
  }

  function renderCompareTable(baseX, rumorX) {
    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>Zona</th><th>Base</th><th>Con rumor</th><th>Cambio</th><th>Cambio %</th></tr>";
    html += "</thead><tbody>";

    for (let i = 0; i < baseX.length; i++) {
      const change = rumorX[i] - baseX[i];
      const rel = change / Math.max(Math.abs(baseX[i]), 1e-12) * 100;

      html += "<tr>";
      html += "<td><span class='zone-badge'>" + zoneName(i) + "</span></td>";
      html += "<td>" + fmt(baseX[i]) + "</td>";
      html += "<td>" + fmt(rumorX[i]) + "</td>";
      html += "<td>" + fmt(change) + "</td>";
      html += "<td>" + pct(rel) + "</td>";
      html += "</tr>";
    }

    html += "</tbody>";
    compareTable.innerHTML = html;
  }

  function renderQuestions(base, rumor, tiny, cond, rumorScenario, tinyScenario) {
    const info = classifyCondition(cond);
    const varRumor = maxVariation(base.x, rumor.x);
    const varTiny = maxVariation(base.x, tiny.x);

    const totalBase = sumVector(base.x);
    const totalRumor = sumVector(rumor.x);
    const totalTiny = sumVector(tiny.x);

    const totalRumorPct = (totalRumor - totalBase) / Math.max(Math.abs(totalBase), 1e-12) * 100;
    const totalTinyPct = (totalTiny - totalBase) / Math.max(Math.abs(totalBase), 1e-12) * 100;

    answerDemand5.innerHTML =
      "<p>Se aplicó una perturbación pequeña de <strong>" + pct(tinyScenario.pert) + "</strong> sobre la demanda.</p>" +
      "<p>El cambio total aproximado fue de <strong>" + pct(totalTinyPct) + "</strong>.</p>" +
      "<p class='mb-0'>La zona más afectada por esta pequeña variación fue <strong>" + zoneName(varTiny.index) + "</strong>, con cambio de <strong>" + fmt(varTiny.maxAbs) + "</strong> unidades.</p>";

    if (varRumor.maxRel > 0.30) {
      answerChange.innerHTML =
        "<p><span class='badge badge-soft-red'>Cambio alto</span></p>" +
        "<p class='mb-0'>La solución cambia demasiado. La mayor variación relativa fue de <strong>" + pct(varRumor.maxRel * 100) + "</strong> en <strong>" + zoneName(varRumor.index) + "</strong>.</p>";
    } else if (varRumor.maxRel > 0.10) {
      answerChange.innerHTML =
        "<p><span class='badge badge-soft-orange'>Cambio moderado</span></p>" +
        "<p class='mb-0'>La solución cambia de forma visible, pero todavía es manejable. La mayor variación fue en <strong>" + zoneName(varRumor.index) + "</strong>.</p>";
    } else {
      answerChange.innerHTML =
        "<p><span class='badge badge-soft-green'>Cambio bajo</span></p>" +
        "<p class='mb-0'>La solución cambia poco. La red absorbe relativamente bien el rumor.</p>";
    }

    answerConditioning.innerHTML =
      "<p><span class='badge " + info.badge + "'>" + info.label + "</span></p>" +
      "<p>Número de condición aproximado: <strong>" + fmt(cond) + "</strong>.</p>" +
      "<p class='mb-0'>" + info.text + "</p>";

    answerRumorImpact.innerHTML =
      "<p>El rumor aumenta la demanda en <strong>" + pct(rumorScenario.demandRise) + "</strong> y reduce la capacidad de rutas en <strong>" + pct(rumorScenario.routeLoss) + "</strong>.</p>" +
      "<p>El cambio total de distribución fue de aproximadamente <strong>" + pct(totalRumorPct) + "</strong>.</p>" +
      "<p class='mb-0'>Esto significa que la red debe enviar más producto o reorganizar rutas para evitar desabastecimiento.</p>";

    answerVulnerable.innerHTML =
      "<p>La zona o mercado más vulnerable es:</p>" +
      "<p class='h5'><strong>" + zoneName(varRumor.index) + "</strong></p>" +
      "<p class='mb-0'>Tiene la mayor variación aproximada: <strong>" + fmt(varRumor.maxAbs) + "</strong> unidades, equivalente a <strong>" + pct(varRumor.maxRel * 100) + "</strong>.</p>";
  }

  function renderAlgorithm(baseResult, cond) {
    const solver = solverSelect.value;
    const info = classifyCondition(cond);

    let html = "";

    html += "<p><strong>Método seleccionado:</strong> " + methodNames[solver] + ".</p>";

    if (solver === "lu") {
      html += "<p>LU resuelve el sistema directamente mediante factorización con pivoteo parcial.</p>";
    }

    if (solver === "jacobi") {
      html += "<p>Jacobi calcula aproximaciones sucesivas usando los valores de la iteración anterior.</p>";
    }

    if (solver === "gauss") {
      html += "<p>Gauss-Seidel actualiza los valores inmediatamente y suele converger más rápido que Jacobi.</p>";
    }

    if (solver === "sor") {
      html += "<p>SOR usa un factor omega para acelerar o controlar la convergencia.</p>";
    }

    if (solver === "cg") {
      html += "<p>Gradiente Conjugado busca reducir el error en direcciones conjugadas.</p>";
    }

    html += "<div class='formula-box mb-3'>A · x = b</div>";

    html += "<p>";
    html += "El análisis compara la solución base con una solución alterada por rumor, demanda adicional, reducción de rutas y perturbación de datos.";
    html += "</p>";

    html += "<div class='alert " + (baseResult.converged ? "alert-success" : "alert-warning") + "'>";
    html += baseResult.extra;
    html += "</div>";

    html += "<div class='alert alert-info mb-0'>";
    html += "Interpretación: <strong>" + info.label + "</strong>. " + info.text;
    html += "</div>";

    algorithmText.innerHTML = html;
  }

  function renderIterations(iterations) {
    if (!iterations || iterations.length === 0) {
      iterPanel.classList.add("d-none");
      iterTable.innerHTML = "";
      return;
    }

    iterPanel.classList.remove("d-none");

    const n = iterations[0].x.length;
    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>Iteración</th>";

    for (let i = 0; i < n; i++) {
      html += "<th>x" + (i + 1) + "<br><small>" + zoneName(i) + "</small></th>";
    }

    html += "<th>Error</th></tr></thead><tbody>";

    for (let r = 0; r < iterations.length; r++) {
      html += "<tr>";
      html += "<td>" + iterations[r].k + "</td>";

      for (let i = 0; i < n; i++) {
        html += "<td>" + fmt(iterations[r].x[i]) + "</td>";
      }

      html += "<td>" + Number(iterations[r].error).toExponential(4) + "</td>";
      html += "</tr>";
    }

    html += "</tbody>";
    iterTable.innerHTML = html;
  }

  function renderRumorChart(baseX, rumorX) {
    if (typeof Chart === "undefined") return;

    if (rumorChart) rumorChart.destroy();

    const labels = [];
    for (let i = 0; i < baseX.length; i++) labels.push(zoneName(i));

    rumorChart = new Chart(rumorCanvas, {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          {
            label: "Base",
            data: baseX,
            backgroundColor: "#2563eb"
          },
          {
            label: "Con rumor",
            data: rumorX,
            backgroundColor: "#f59e0b"
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom"
          }
        },
        scales: {
          y: {
            title: {
              display: true,
              text: "Unidades distribuidas"
            }
          }
        }
      }
    });
  }

  function renderErrorChart(iterations) {
    if (typeof Chart === "undefined") return;

    if (!iterations || iterations.length === 0) {
      errorPanel.classList.add("d-none");
      if (errorChart) errorChart.destroy();
      return;
    }

    errorPanel.classList.remove("d-none");

    if (errorChart) errorChart.destroy();

    errorChart = new Chart(errorCanvas, {
      type: "line",
      data: {
        labels: iterations.map(function (r) { return r.k; }),
        datasets: [
          {
            label: "Error relativo",
            data: iterations.map(function (r) { return r.error; }),
            borderColor: "#ef4444",
            backgroundColor: "#ef4444",
            borderWidth: 3,
            tension: 0.25
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "bottom"
          }
        },
        scales: {
          y: {
            type: "logarithmic",
            title: {
              display: true,
              text: "Error"
            }
          }
        }
      }
    });
  }

  function analyze() {
    try {
      clearMessage();

      const system = readSystem();
      const A = system.A;
      const b = system.b;
      const method = solverSelect.value;

      const base = solveByMethod(A, b, method);

      const rumorScenario = buildRumorScenario(A, b);
      const rumor = solveByMethod(rumorScenario.A, rumorScenario.b, method);

      const tinyScenario = buildTinyScenario(A, b);
      const tiny = solveByMethod(tinyScenario.A, tinyScenario.b, method);

      const cond = conditionNumber(A);

      renderResult(base, rumor, tiny, cond, rumorScenario);
      renderCompareTable(base.x, rumor.x);
      renderQuestions(base, rumor, tiny, cond, rumorScenario, tinyScenario);
      renderAlgorithm(base, cond);
      renderIterations(base.iterations);
      renderRumorChart(base.x, rumor.x);
      renderErrorChart(base.iterations);

      if (!base.converged) {
        showMessage("Análisis realizado, pero el método no alcanzó la tolerancia. Revisa las iteraciones.", "warning");
      } else {
        showMessage("Análisis realizado correctamente. Revisa el impacto del rumor y la zona vulnerable.", "success");
      }

    } catch (error) {
      resultBox.innerHTML = "<div class='alert alert-danger mb-0'>No se pudo analizar el impacto del rumor. " + error.message + "</div>";
      compareTable.innerHTML = "";
      iterTable.innerHTML = "";
      iterPanel.classList.add("d-none");
      errorPanel.classList.add("d-none");
      showMessage(error.message, "danger");

      if (rumorChart) {
        rumorChart.destroy();
        rumorChart = null;
      }

      if (errorChart) {
        errorChart.destroy();
        errorChart = null;
      }
    }
  }

  solverSelect.addEventListener("change", function () {
    updateControls();
    analyze();
  });

  scenarioSelect.addEventListener("change", function () {
    applyScenarioDefaults();
    analyze();
  });

  sizeSelect.addEventListener("change", function () {
    buildMatrixGrid();
    loadExample();
  });

  loadExampleBtn.addEventListener("click", loadExample);
  analyzeBtn.addEventListener("click", analyze);

  demandRiseInput.addEventListener("change", analyze);
  routeLossInput.addEventListener("change", analyze);
  tinyPertInput.addEventListener("change", analyze);

  buildMatrixGrid();
  updateControls();
  applyScenarioDefaults();
  loadExample();
  analyze();
});