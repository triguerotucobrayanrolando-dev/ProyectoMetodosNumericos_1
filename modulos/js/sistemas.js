"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const methodSelect = document.getElementById("method");
  const sizeSelect = document.getElementById("size");
  const loadExampleBtn = document.getElementById("loadExample");
  const solveBtn = document.getElementById("solveBtn");

  const iterControls = document.getElementById("iterControls");
  const omegaBox = document.getElementById("omegaBox");
  const matrixGrid = document.getElementById("matrixGrid");
  const message = document.getElementById("message");

  const solution = document.getElementById("solution");
  const algorithmText = document.getElementById("algorithmText");

  const iterPanel = document.getElementById("iterPanel");
  const iterTable = document.getElementById("iterTable");

  const chartPanel = document.getElementById("chartPanel");
  const chartCanvas = document.getElementById("errorChart");

  let errorChart = null;

  const zoneNames = [
    "Zona Norte",
    "Zona Centro",
    "Zona Sur",
    "Zona 4",
    "Zona 5"
  ];

  function zoneName(index) {
    return zoneNames[index] || "Zona " + (index + 1);
  }

  function numberFmt(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(4);
  }

  function percentFmt(value) {
    if (!Number.isFinite(value)) return "0.00%";
    return Number(value).toFixed(2) + "%";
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
    let sum = 0;

    for (let i = 0; i < a.length; i++) {
      sum += a[i] * b[i];
    }

    return sum;
  }

  function norm2(v) {
    return Math.sqrt(dot(v, v));
  }

  function subtractVectors(a, b) {
    return a.map(function (value, i) {
      return value - b[i];
    });
  }

  function multiplyMatrixVector(A, x) {
    return A.map(function (row) {
      let sum = 0;

      for (let j = 0; j < row.length; j++) {
        sum += row[j] * x[j];
      }

      return sum;
    });
  }

  function relativeVectorError(newX, oldX) {
    const numerator = norm2(subtractVectors(newX, oldX));
    const denominator = Math.max(norm2(newX), 1e-12);

    return numerator / denominator;
  }

  function isIterativeMethod(method) {
    return method === "jacobi" || method === "gauss" || method === "sor" || method === "cg";
  }

  function updateControls() {
    const method = methodSelect.value;

    if (isIterativeMethod(method)) {
      iterControls.classList.remove("d-none");
    } else {
      iterControls.classList.add("d-none");
    }

    if (method === "sor") {
      omegaBox.classList.remove("d-none");
    } else {
      omegaBox.classList.add("d-none");
    }

    showInitialAlgorithmText();
  }

  function showInitialAlgorithmText() {
    const method = methodSelect.value;

    const texts = {
      lu:
        "<p><strong>LU con pivoteo parcial</strong> es un método directo. Descompone la matriz para resolver el sistema con precisión.</p>" +
        "<p class='mb-0'>Es útil cuando se necesita una respuesta rápida y estable.</p>",

      jacobi:
        "<p><strong>Jacobi</strong> es un método iterativo. Empieza con una aproximación y mejora los valores paso a paso.</p>" +
        "<p class='mb-0'>Funciona mejor cuando la matriz tiene diagonal dominante.</p>",

      gauss:
        "<p><strong>Gauss-Seidel</strong> usa inmediatamente los nuevos valores calculados en cada iteración.</p>" +
        "<p class='mb-0'>Suele converger más rápido que Jacobi.</p>",

      sor:
        "<p><strong>SOR</strong> mejora Gauss-Seidel usando un factor omega de relajación.</p>" +
        "<p class='mb-0'>Puede acelerar la convergencia si omega se elige correctamente.</p>",

      cg:
        "<p><strong>Gradiente Conjugado</strong> es un método iterativo eficiente para matrices simétricas y positivas.</p>" +
        "<p class='mb-0'>Si la matriz no cumple eso, el sistema se transforma automáticamente.</p>"
    };

    algorithmText.innerHTML = texts[method];
  }

  function buildMatrixGrid() {
    const n = Number(sizeSelect.value);

    let html = "";
    html += "<div class='table-responsive'>";
    html += "<table class='table table-bordered table-sm align-middle text-center matrix-table'>";
    html += "<thead class='table-light'><tr>";
    html += "<th>Ecuación</th>";

    for (let j = 0; j < n; j++) {
      html += "<th>x" + (j + 1) + "<br><small>" + zoneName(j) + "</small></th>";
    }

    html += "<th>b<br><small>Demanda</small></th>";
    html += "</tr></thead><tbody>";

    for (let i = 0; i < n; i++) {
      html += "<tr>";
      html += "<th class='table-light'>E" + (i + 1) + "</th>";

      for (let j = 0; j < n; j++) {
        const value = i === j ? 1 : 0;

        html += "<td>";
        html += "<input id='a-" + i + "-" + j + "' type='number' class='form-control form-control-sm' step='any' value='" + value + "'>";
        html += "</td>";
      }

      html += "<td>";
      html += "<input id='b-" + i + "' type='number' class='form-control form-control-sm' step='any' value='0'>";
      html += "</td>";

      html += "</tr>";
    }

    html += "</tbody></table></div>";

    html += "<p class='small-muted mb-0'>";
    html += "Cada fila representa una ecuación del sistema. La columna b representa la demanda o necesidad total.";
    html += "</p>";

    matrixGrid.innerHTML = html;

    updateBlockedZoneOptions();
  }

  function updateBlockedZoneOptions() {
    const n = Number(sizeSelect.value);
    const blockedZone = document.getElementById("blockedZone");

    if (!blockedZone) return;

    const currentValue = blockedZone.value;

    blockedZone.innerHTML = "<option value='none'>Sin bloqueo</option>";

    for (let i = 0; i < n; i++) {
      blockedZone.innerHTML += "<option value='" + i + "'>" + zoneName(i) + "</option>";
    }

    if (currentValue === "none" || Number(currentValue) < n) {
      blockedZone.value = currentValue;
    } else {
      blockedZone.value = "none";
    }
  }

  function fillSystem(A, b) {
    const n = A.length;

    sizeSelect.value = String(n);
    buildMatrixGrid();

    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        document.getElementById("a-" + i + "-" + j).value = A[i][j];
      }

      document.getElementById("b-" + i).value = b[i];
    }
  }

  function loadExample() {
    const A = [
      [12, 2, 1],
      [1, 10, 2],
      [2, 1, 9]
    ];

    const b = [650, 520, 480];

    fillSystem(A, b);

    document.getElementById("blockedZone").value = "none";
    document.getElementById("blockPercent").value = 30;
    document.getElementById("demandIncrease").value = 0;

    showMessage("Ejemplo cargado. Puedes calcular directamente o simular bloqueo/aumento de demanda.", "info");
  }

  function readSystem() {
    const n = Number(sizeSelect.value);
    const A = [];
    const b = [];

    for (let i = 0; i < n; i++) {
      const row = [];

      for (let j = 0; j < n; j++) {
        const value = Number(document.getElementById("a-" + i + "-" + j).value);

        if (!Number.isFinite(value)) {
          throw new Error("El valor A[" + (i + 1) + "," + (j + 1) + "] no es válido.");
        }

        row.push(value);
      }

      const bValue = Number(document.getElementById("b-" + i).value);

      if (!Number.isFinite(bValue)) {
        throw new Error("El valor b[" + (i + 1) + "] no es válido.");
      }

      A.push(row);
      b.push(bValue);
    }

    return { A: A, b: b };
  }

  function getNumericConfig() {
    const tolValue = Number(document.getElementById("tol").value);
    const maxIterValue = Number(document.getElementById("maxIter").value);
    const omegaValue = Number(document.getElementById("omega").value);

    return {
      tol: Number.isFinite(tolValue) && tolValue > 0 ? tolValue : 0.0001,
      maxIter: Number.isFinite(maxIterValue) && maxIterValue > 0 ? Math.floor(maxIterValue) : 100,
      omega: Number.isFinite(omegaValue) && omegaValue > 0 ? omegaValue : 1.15
    };
  }

  function buildScenario(A, b) {
    const A2 = copyMatrix(A);
    const b2 = b.slice();

    const blockedZoneValue = document.getElementById("blockedZone").value;
    const blockPercentInput = Number(document.getElementById("blockPercent").value);
    const demandIncreaseInput = Number(document.getElementById("demandIncrease").value);

    const blockPercent = Number.isFinite(blockPercentInput)
      ? Math.min(Math.max(blockPercentInput, 0), 99)
      : 0;

    const demandIncrease = Number.isFinite(demandIncreaseInput)
      ? Math.max(demandIncreaseInput, 0)
      : 0;

    const notes = [];
    let hasChanges = false;

    if (demandIncrease > 0) {
      const factorDemand = 1 + demandIncrease / 100;

      for (let i = 0; i < b2.length; i++) {
        b2[i] = b2[i] * factorDemand;
      }

      notes.push("Aumento de demanda del " + demandIncrease + "%.");
      hasChanges = true;
    }

    if (blockedZoneValue !== "none") {
      const zoneIndex = Number(blockedZoneValue);

      if (Number.isInteger(zoneIndex) && zoneIndex >= 0 && zoneIndex < A2.length && blockPercent > 0) {
        const factorBlock = 1 - blockPercent / 100;

        for (let i = 0; i < A2.length; i++) {
          A2[i][zoneIndex] = A2[i][zoneIndex] * factorBlock;
        }

        notes.push("Bloqueo en " + zoneName(zoneIndex) + " con reducción del " + blockPercent + "%.");
        hasChanges = true;
      }
    }

    return {
      A: A2,
      b: b2,
      notes: notes,
      hasChanges: hasChanges,
      blockedZoneValue: blockedZoneValue,
      blockPercent: blockPercent,
      demandIncrease: demandIncrease
    };
  }

  function solveLU(A, b) {
    const n = A.length;
    const LU = copyMatrix(A);
    const rhs = b.slice();

    for (let k = 0; k < n; k++) {
      let pivotRow = k;
      let maxValue = Math.abs(LU[k][k]);

      for (let i = k + 1; i < n; i++) {
        const candidate = Math.abs(LU[i][k]);

        if (candidate > maxValue) {
          maxValue = candidate;
          pivotRow = i;
        }
      }

      if (maxValue < 1e-14) {
        throw new Error("La matriz es singular o casi singular. Revisa los datos.");
      }

      if (pivotRow !== k) {
        const tempRow = LU[k];
        LU[k] = LU[pivotRow];
        LU[pivotRow] = tempRow;

        const tempB = rhs[k];
        rhs[k] = rhs[pivotRow];
        rhs[pivotRow] = tempB;
      }

      for (let i = k + 1; i < n; i++) {
        LU[i][k] = LU[i][k] / LU[k][k];

        for (let j = k + 1; j < n; j++) {
          LU[i][j] = LU[i][j] - LU[i][k] * LU[k][j];
        }
      }
    }

    const y = zeros(n);

    for (let i = 0; i < n; i++) {
      let sum = rhs[i];

      for (let j = 0; j < i; j++) {
        sum -= LU[i][j] * y[j];
      }

      y[i] = sum;
    }

    const x = zeros(n);

    for (let i = n - 1; i >= 0; i--) {
      let sum = y[i];

      for (let j = i + 1; j < n; j++) {
        sum -= LU[i][j] * x[j];
      }

      if (Math.abs(LU[i][i]) < 1e-14) {
        throw new Error("No se puede resolver porque apareció un pivote cero.");
      }

      x[i] = sum / LU[i][i];
    }

    return {
      x: x,
      iterations: [],
      converged: true,
      extra: "Método directo: no requiere tabla de iteraciones."
    };
  }

  function validateNonZeroDiagonal(A) {
    for (let i = 0; i < A.length; i++) {
      if (Math.abs(A[i][i]) < 1e-14) {
        throw new Error("La diagonal A[" + (i + 1) + "," + (i + 1) + "] es cero. Este método necesita diagonal no nula.");
      }
    }
  }

  function solveJacobi(A, b, tol, maxIter) {
    validateNonZeroDiagonal(A);

    const n = A.length;
    let x = zeros(n);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const newX = zeros(n);

      for (let i = 0; i < n; i++) {
        let sum = b[i];

        for (let j = 0; j < n; j++) {
          if (j !== i) {
            sum -= A[i][j] * x[j];
          }
        }

        newX[i] = sum / A[i][i];
      }

      const error = relativeVectorError(newX, x);

      iterations.push({
        k: k,
        x: newX.slice(),
        error: error
      });

      if (error < tol) {
        return {
          x: newX,
          iterations: iterations,
          converged: true,
          extra: "Jacobi convergió en " + k + " iteraciones."
        };
      }

      x = newX;
    }

    return {
      x: x,
      iterations: iterations,
      converged: false,
      extra: "Jacobi llegó al máximo de iteraciones."
    };
  }

  function solveGaussSeidel(A, b, tol, maxIter) {
    validateNonZeroDiagonal(A);

    const n = A.length;
    let x = zeros(n);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const oldX = x.slice();

      for (let i = 0; i < n; i++) {
        let sum = b[i];

        for (let j = 0; j < n; j++) {
          if (j !== i) {
            sum -= A[i][j] * x[j];
          }
        }

        x[i] = sum / A[i][i];
      }

      const error = relativeVectorError(x, oldX);

      iterations.push({
        k: k,
        x: x.slice(),
        error: error
      });

      if (error < tol) {
        return {
          x: x,
          iterations: iterations,
          converged: true,
          extra: "Gauss-Seidel convergió en " + k + " iteraciones."
        };
      }
    }

    return {
      x: x,
      iterations: iterations,
      converged: false,
      extra: "Gauss-Seidel llegó al máximo de iteraciones."
    };
  }

  function solveSOR(A, b, tol, maxIter, omega) {
    validateNonZeroDiagonal(A);

    if (omega <= 0 || omega >= 2) {
      throw new Error("Para SOR, omega debe estar entre 0 y 2.");
    }

    const n = A.length;
    let x = zeros(n);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const oldX = x.slice();

      for (let i = 0; i < n; i++) {
        let sum = b[i];

        for (let j = 0; j < n; j++) {
          if (j !== i) {
            sum -= A[i][j] * x[j];
          }
        }

        const gaussValue = sum / A[i][i];
        x[i] = (1 - omega) * oldX[i] + omega * gaussValue;
      }

      const error = relativeVectorError(x, oldX);

      iterations.push({
        k: k,
        x: x.slice(),
        error: error
      });

      if (error < tol) {
        return {
          x: x,
          iterations: iterations,
          converged: true,
          extra: "SOR convergió en " + k + " iteraciones usando omega = " + omega + "."
        };
      }
    }

    return {
      x: x,
      iterations: iterations,
      converged: false,
      extra: "SOR llegó al máximo de iteraciones."
    };
  }

  function transpose(A) {
    const rows = A.length;
    const cols = A[0].length;
    const T = [];

    for (let j = 0; j < cols; j++) {
      T[j] = [];

      for (let i = 0; i < rows; i++) {
        T[j][i] = A[i][j];
      }
    }

    return T;
  }

  function multiplyMatrices(A, B) {
    const rows = A.length;
    const cols = B[0].length;
    const common = B.length;
    const C = [];

    for (let i = 0; i < rows; i++) {
      C[i] = [];

      for (let j = 0; j < cols; j++) {
        let sum = 0;

        for (let k = 0; k < common; k++) {
          sum += A[i][k] * B[k][j];
        }

        C[i][j] = sum;
      }
    }

    return C;
  }

  function isSymmetric(A) {
    const n = A.length;

    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (Math.abs(A[i][j] - A[j][i]) > 1e-10) {
          return false;
        }
      }
    }

    return true;
  }

  function solveConjugateGradient(A, b, tol, maxIter) {
    let Awork = copyMatrix(A);
    let bwork = b.slice();
    let transformed = false;

    if (!isSymmetric(Awork)) {
      const At = transpose(Awork);
      Awork = multiplyMatrices(At, Awork);
      bwork = multiplyMatrixVector(At, bwork);
      transformed = true;
    }

    const n = Awork.length;
    let x = zeros(n);
    let r = bwork.slice();
    let p = r.slice();
    let rsOld = dot(r, r);
    const iterations = [];

    for (let k = 1; k <= maxIter; k++) {
      const Ap = multiplyMatrixVector(Awork, p);
      const denominator = dot(p, Ap);

      if (Math.abs(denominator) < 1e-14) {
        throw new Error("Gradiente Conjugado se detuvo por división entre un valor muy pequeño.");
      }

      const alpha = rsOld / denominator;

      for (let i = 0; i < n; i++) {
        x[i] = x[i] + alpha * p[i];
        r[i] = r[i] - alpha * Ap[i];
      }

      const rsNew = dot(r, r);
      const error = Math.sqrt(rsNew) / Math.max(norm2(bwork), 1e-12);

      iterations.push({
        k: k,
        x: x.slice(),
        error: error
      });

      if (error < tol) {
        return {
          x: x,
          iterations: iterations,
          converged: true,
          extra: transformed
            ? "Gradiente Conjugado convergió en " + k + " iteraciones. La matriz fue transformada porque no era simétrica."
            : "Gradiente Conjugado convergió en " + k + " iteraciones."
        };
      }

      const beta = rsNew / rsOld;

      for (let i = 0; i < n; i++) {
        p[i] = r[i] + beta * p[i];
      }

      rsOld = rsNew;
    }

    return {
      x: x,
      iterations: iterations,
      converged: false,
      extra: "Gradiente Conjugado llegó al máximo de iteraciones."
    };
  }

  function solveByMethod(A, b, method) {
    const config = getNumericConfig();

    if (method === "lu") {
      return solveLU(A, b);
    }

    if (method === "jacobi") {
      return solveJacobi(A, b, config.tol, config.maxIter);
    }

    if (method === "gauss") {
      return solveGaussSeidel(A, b, config.tol, config.maxIter);
    }

    if (method === "sor") {
      return solveSOR(A, b, config.tol, config.maxIter, config.omega);
    }

    if (method === "cg") {
      return solveConjugateGradient(A, b, config.tol, config.maxIter);
    }

    throw new Error("Método no reconocido.");
  }

  function maxVariation(baseX, scenarioX) {
    if (!scenarioX) return null;

    let maxAbs = -1;
    let maxRel = -1;
    let index = 0;

    for (let i = 0; i < baseX.length; i++) {
      const absChange = Math.abs(scenarioX[i] - baseX[i]);
      const relChange = absChange / Math.max(Math.abs(baseX[i]), 1e-12);

      if (absChange > maxAbs) {
        maxAbs = absChange;
        maxRel = relChange;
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
    let sum = 0;

    for (let i = 0; i < v.length; i++) {
      sum += v[i];
    }

    return sum;
  }

  function renderSolution(baseResult, scenarioResult, scenario) {
    const baseX = baseResult.x;
    const scenarioX = scenarioResult ? scenarioResult.x : null;
    const variation = maxVariation(baseX, scenarioX);

    let html = "";

    html += "<p>El sistema calculó la cantidad recomendada de combustible para cada zona:</p>";

    html += "<div class='table-responsive'>";
    html += "<table class='table table-bordered table-sm align-middle'>";
    html += "<thead class='table-light'>";
    html += "<tr><th>Zona</th><th>Envío recomendado</th></tr>";
    html += "</thead><tbody>";

    for (let i = 0; i < baseX.length; i++) {
      html += "<tr>";
      html += "<td><span class='zone-badge'>" + zoneName(i) + "</span></td>";
      html += "<td><strong>" + numberFmt(baseX[i]) + "</strong> unidades</td>";
      html += "</tr>";
    }

    html += "</tbody></table></div>";

    html += "<p><strong>Total recomendado:</strong> " + numberFmt(sumVector(baseX)) + " unidades.</p>";

    if (baseX.some(function (value) { return value < 0; })) {
      html += "<div class='alert alert-warning'>";
      html += "Algunos resultados son negativos. En un problema real de abastecimiento esto no es válido. Revisa los datos.";
      html += "</div>";
    }

    if (scenarioResult && scenario.hasChanges) {
      html += "<hr>";
      html += "<h3 class='h5 fw-bold'>Comparación con escenario de crisis</h3>";
      html += "<p>Se comparó la situación base con el escenario modificado: <strong>" + scenario.notes.join(" ") + "</strong></p>";

      html += "<div class='table-responsive'>";
      html += "<table class='table table-bordered table-sm align-middle'>";
      html += "<thead class='table-light'>";
      html += "<tr><th>Zona</th><th>Base</th><th>Escenario</th><th>Cambio</th><th>Cambio %</th></tr>";
      html += "</thead><tbody>";

      for (let i = 0; i < baseX.length; i++) {
        const change = scenarioX[i] - baseX[i];
        const rel = change / Math.max(Math.abs(baseX[i]), 1e-12);

        html += "<tr>";
        html += "<td><span class='zone-badge'>" + zoneName(i) + "</span></td>";
        html += "<td>" + numberFmt(baseX[i]) + "</td>";
        html += "<td>" + numberFmt(scenarioX[i]) + "</td>";
        html += "<td>" + numberFmt(change) + "</td>";
        html += "<td>" + percentFmt(rel * 100) + "</td>";
        html += "</tr>";
      }

      html += "</tbody></table></div>";

      if (variation) {
        html += "<div class='alert alert-warning mb-0'>";
        html += "La zona con mayor variación es <strong>" + zoneName(variation.index) + "</strong>, ";
        html += "con un cambio aproximado de <strong>" + numberFmt(variation.maxAbs) + "</strong> unidades.";
        html += "</div>";
      }
    }

    solution.innerHTML = html;
  }

  function renderQuestions(baseResult, scenarioResult, scenario) {
    const baseX = baseResult.x;
    const scenarioX = scenarioResult ? scenarioResult.x : null;
    const variation = maxVariation(baseX, scenarioX);

    const answerDistribution = document.getElementById("answerDistribution");
    const answerBlock = document.getElementById("answerBlock");
    const answerAffected = document.getElementById("answerAffected");
    const answerStability = document.getElementById("answerStability");
    const answerDemand = document.getElementById("answerDemand");

    let distributionHtml = "<p>Según el sistema resuelto, se recomienda enviar:</p><ul>";

    for (let i = 0; i < baseX.length; i++) {
      distributionHtml += "<li><strong>" + zoneName(i) + ":</strong> " + numberFmt(baseX[i]) + " unidades.</li>";
    }

    distributionHtml += "</ul>";
    distributionHtml += "<p class='mb-0'>Total estimado: <strong>" + numberFmt(sumVector(baseX)) + "</strong> unidades.</p>";

    answerDistribution.innerHTML = distributionHtml;

    if (scenario.blockedZoneValue === "none" || scenario.blockPercent === 0) {
      answerBlock.innerHTML = "<p class='mb-0'>No se seleccionó una ruta bloqueada. El resultado corresponde al escenario normal.</p>";
    } else {
      const blockedIndex = Number(scenario.blockedZoneValue);

      if (scenarioResult) {
        const baseValue = baseX[blockedIndex];
        const newValue = scenarioX[blockedIndex];
        const change = newValue - baseValue;

        answerBlock.innerHTML =
          "<p>Se simuló un bloqueo en <strong>" + zoneName(blockedIndex) + "</strong>, reduciendo esa ruta en <strong>" + scenario.blockPercent + "%</strong>.</p>" +
          "<p class='mb-0'>Antes recibía <strong>" + numberFmt(baseValue) + "</strong> unidades. " +
          "Con el bloqueo pasa a <strong>" + numberFmt(newValue) + "</strong> unidades. " +
          "La variación es de <strong>" + numberFmt(change) + "</strong> unidades.</p>";
      }
    }

    if (variation && scenarioResult) {
      answerAffected.innerHTML =
        "<p>La zona más afectada es <strong>" + zoneName(variation.index) + "</strong>, porque tuvo la mayor variación.</p>" +
        "<p class='mb-0'>Cambio aproximado: <strong>" + numberFmt(variation.maxAbs) + "</strong> unidades, equivalente a <strong>" + percentFmt(variation.maxRel * 100) + "</strong>.</p>";
    } else {
      const minValue = Math.min.apply(null, baseX);
      const minIndex = baseX.indexOf(minValue);

      answerAffected.innerHTML =
        "<p>Como no se aplicó un escenario de crisis, se toma como referencia la zona que recibe menos combustible.</p>" +
        "<p class='mb-0'>La zona más vulnerable es <strong>" + zoneName(minIndex) + "</strong>, con <strong>" + numberFmt(minValue) + "</strong> unidades.</p>";
    }

    if (variation && variation.maxRel > 0.30) {
      answerStability.innerHTML =
        "<p><span class='badge text-bg-danger'>Sistema sensible</span></p>" +
        "<p class='mb-0'>La solución cambia bastante ante el escenario modificado. Esto indica alta sensibilidad.</p>";
    } else if (variation && variation.maxRel > 0.10) {
      answerStability.innerHTML =
        "<p><span class='badge text-bg-warning'>Sensibilidad moderada</span></p>" +
        "<p class='mb-0'>La solución cambia, pero todavía se considera manejable.</p>";
    } else {
      answerStability.innerHTML =
        "<p><span class='badge text-bg-success'>Sistema estable</span></p>" +
        "<p class='mb-0'>La solución no cambia demasiado. El sistema es relativamente estable.</p>";
    }

    if (scenario.demandIncrease > 0 && scenarioResult) {
      const totalBase = sumVector(baseX);
      const totalScenario = sumVector(scenarioX);
      const totalChange = totalScenario - totalBase;
      const totalRel = totalChange / Math.max(Math.abs(totalBase), 1e-12);

      answerDemand.innerHTML =
        "<p>Se simuló un aumento de demanda del <strong>" + scenario.demandIncrease + "%</strong>.</p>" +
        "<p>Total base: <strong>" + numberFmt(totalBase) + "</strong> unidades.<br>" +
        "Total con mayor demanda: <strong>" + numberFmt(totalScenario) + "</strong> unidades.</p>" +
        "<p class='mb-0'>Diferencia total: <strong>" + numberFmt(totalChange) + "</strong> unidades, equivalente a <strong>" + percentFmt(totalRel * 100) + "</strong>.</p>";
    } else {
      answerDemand.innerHTML =
        "<p class='mb-0'>No se aplicó aumento de demanda. Ingresa un porcentaje mayor que cero y vuelve a calcular para analizar este caso.</p>";
    }
  }

  function renderAlgorithm(method, result, scenario) {
    const names = {
      lu: "Descomposición LU con pivoteo parcial",
      jacobi: "Método de Jacobi",
      gauss: "Método de Gauss-Seidel",
      sor: "SOR — Relajación sucesiva",
      cg: "Gradiente Conjugado"
    };

    let html = "";

    html += "<p><strong>Método seleccionado:</strong> " + names[method] + ".</p>";

    if (method === "lu") {
      html += "<p>LU resuelve el sistema descomponiendo la matriz en partes triangulares. Es un método directo.</p>";
    }

    if (method === "jacobi") {
      html += "<p>Jacobi calcula aproximaciones sucesivas hasta que el error sea suficientemente pequeño.</p>";
    }

    if (method === "gauss") {
      html += "<p>Gauss-Seidel usa los valores nuevos inmediatamente, por eso puede converger más rápido.</p>";
    }

    if (method === "sor") {
      html += "<p>SOR usa un factor de relajación omega para acelerar o controlar la convergencia.</p>";
    }

    if (method === "cg") {
      html += "<p>Gradiente Conjugado reduce el error en direcciones especiales hasta acercarse a la solución.</p>";
    }

    html += "<div class='alert " + (result.converged ? "alert-success" : "alert-warning") + " mb-3'>";
    html += result.extra;
    html += "</div>";

    if (scenario.hasChanges) {
      html += "<p class='mb-0'>También se resolvió un escenario de crisis: <strong>" + scenario.notes.join(" ") + "</strong></p>";
    } else {
      html += "<p class='mb-0'>No se aplicó bloqueo ni aumento de demanda.</p>";
    }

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

    let html = "<thead class='table-light'><tr>";
    html += "<th>Iteración</th>";

    for (let i = 0; i < n; i++) {
      html += "<th>x" + (i + 1) + "<br><small>" + zoneName(i) + "</small></th>";
    }

    html += "<th>Error relativo</th>";
    html += "</tr></thead><tbody>";

    for (let r = 0; r < iterations.length; r++) {
      const row = iterations[r];

      html += "<tr>";
      html += "<td>" + row.k + "</td>";

      for (let i = 0; i < row.x.length; i++) {
        html += "<td>" + numberFmt(row.x[i]) + "</td>";
      }

      html += "<td>" + Number(row.error).toExponential(4) + "</td>";
      html += "</tr>";
    }

    html += "</tbody>";

    iterTable.innerHTML = html;
  }

  function renderChart(iterations) {
    if (!iterations || iterations.length === 0 || typeof Chart === "undefined") {
      chartPanel.classList.add("d-none");

      if (errorChart) {
        errorChart.destroy();
        errorChart = null;
      }

      return;
    }

    chartPanel.classList.remove("d-none");

    const labels = iterations.map(function (row) {
      return row.k;
    });

    const data = iterations.map(function (row) {
      return row.error;
    });

    if (errorChart) {
      errorChart.destroy();
    }

    errorChart = new Chart(chartCanvas, {
      type: "line",
      data: {
        labels: labels,
        datasets: [
          {
            label: "Error relativo",
            data: data,
            tension: 0.25
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false
      }
    });
  }

  function showMessage(text, type) {
    message.innerHTML = "<div class='alert alert-" + type + " mb-0'>" + text + "</div>";
  }

  function clearMessage() {
    message.innerHTML = "";
  }

  function solveSystem() {
    try {
      clearMessage();

      const system = readSystem();
      const A = system.A;
      const b = system.b;
      const method = methodSelect.value;

      const baseResult = solveByMethod(A, b, method);
      const scenario = buildScenario(A, b);

      let scenarioResult = null;

      if (scenario.hasChanges) {
        scenarioResult = solveByMethod(scenario.A, scenario.b, method);
      }

      renderSolution(baseResult, scenarioResult, scenario);
      renderQuestions(baseResult, scenarioResult, scenario);
      renderAlgorithm(method, baseResult, scenario);
      renderIterations(baseResult.iterations);
      renderChart(baseResult.iterations);

      if (baseResult.x.some(function (value) { return value < 0; })) {
        showMessage("Cálculo realizado, pero hay valores negativos. Revisa los datos.", "warning");
      } else if (!baseResult.converged) {
        showMessage("El cálculo terminó, pero el método no alcanzó la tolerancia deseada.", "warning");
      } else {
        showMessage("Cálculo realizado correctamente. Revisa la interpretación y las respuestas de la simulación.", "success");
      }

    } catch (error) {
      solution.innerHTML = "<div class='alert alert-danger mb-0'>No se pudo calcular la distribución. " + error.message + "</div>";

      renderIterations([]);
      renderChart([]);

      showMessage(error.message, "danger");
    }
  }

  methodSelect.addEventListener("change", updateControls);

  sizeSelect.addEventListener("change", function () {
    buildMatrixGrid();
    clearMessage();

    solution.innerHTML = "Ejecuta el cálculo para ver cuánto combustible corresponde a cada zona.";
  });

  loadExampleBtn.addEventListener("click", loadExample);
  solveBtn.addEventListener("click", solveSystem);

  buildMatrixGrid();
  updateControls();
  loadExample();
});