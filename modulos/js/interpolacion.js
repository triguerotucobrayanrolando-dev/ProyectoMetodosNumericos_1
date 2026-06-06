"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const productSelect = document.getElementById("productSelect");
  const methodSelect = document.getElementById("method");
  const pointsTableBody = document.querySelector("#pointsTable tbody");
  const addPointBtn = document.getElementById("addPoint");
  const resetPointsBtn = document.getElementById("resetPoints");
  const queryInput = document.getElementById("queryX");
  const estimateBtn = document.getElementById("estimateBtn");

  const messageBox = document.getElementById("message");
  const resultBox = document.getElementById("result");
  const coefTable = document.getElementById("coefTable");
  const algorithmText = document.getElementById("algorithmText");
  const chartCanvas = document.getElementById("interpChart");

  const answerEstimate = document.getElementById("answerEstimate");
  const answerBehavior = document.getElementById("answerBehavior");
  const answerHighest = document.getElementById("answerHighest");
  const answerReliability = document.getElementById("answerReliability");
  const answerDispersion = document.getElementById("answerDispersion");

  let interpChart = null;

  const datasets = {
    papa: {
      name: "Papa",
      points: [
        { x: 1, y: 8 },
        { x: 5, y: 10 },
        { x: 10, y: 13 },
        { x: 15, y: 16 },
        { x: 20, y: 19 },
        { x: 30, y: 22 }
      ]
    },
    arroz: {
      name: "Arroz",
      points: [
        { x: 1, y: 6 },
        { x: 5, y: 6.8 },
        { x: 10, y: 7.5 },
        { x: 15, y: 8.2 },
        { x: 20, y: 9 },
        { x: 30, y: 10.5 }
      ]
    },
    aceite: {
      name: "Aceite",
      points: [
        { x: 1, y: 12 },
        { x: 5, y: 13 },
        { x: 10, y: 14.5 },
        { x: 15, y: 16 },
        { x: 20, y: 18 },
        { x: 30, y: 22 }
      ]
    },
    azucar: {
      name: "Azúcar",
      points: [
        { x: 1, y: 5 },
        { x: 5, y: 5.4 },
        { x: 10, y: 6 },
        { x: 15, y: 6.8 },
        { x: 20, y: 7.5 },
        { x: 30, y: 9 }
      ]
    }
  };

  const methodNames = {
    lagrange: "Polinomio de Lagrange",
    newton: "Diferencias divididas de Newton",
    spline: "Splines Cúbicos Naturales"
  };

  function fmt(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(4);
  }

  function fmtMoney(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(2) + " Bs";
  }

  function fmtPct(value) {
    if (!Number.isFinite(value)) return "0.00%";
    return Number(value).toFixed(2) + "%";
  }

  function showMessage(text, type) {
    messageBox.innerHTML = "<div class='alert alert-" + type + " mb-0'>" + text + "</div>";
  }

  function clearMessage() {
    messageBox.innerHTML = "";
  }

  function selectedProductName() {
    const key = productSelect.value;
    return datasets[key] ? datasets[key].name : "Producto";
  }

  function addPointRow(x, y) {
    const tr = document.createElement("tr");

    tr.innerHTML =
      "<td><input type='number' class='form-control form-control-sm point-x' step='any' value='" + x + "'></td>" +
      "<td><input type='number' class='form-control form-control-sm point-y' step='any' value='" + y + "'></td>" +
      "<td class='text-end'><button type='button' class='btn btn-outline-danger btn-sm remove-point'>Eliminar</button></td>";

    pointsTableBody.appendChild(tr);
  }

  function renderPoints(points) {
    pointsTableBody.innerHTML = "";

    for (let i = 0; i < points.length; i++) {
      addPointRow(points[i].x, points[i].y);
    }
  }

  function resetPoints() {
    const data = datasets[productSelect.value];
    renderPoints(data.points);
    queryInput.value = 12;
    estimatePrice();
  }

  function readPoints() {
    const rows = Array.from(pointsTableBody.querySelectorAll("tr"));
    const points = [];

    for (let i = 0; i < rows.length; i++) {
      const xInput = rows[i].querySelector(".point-x");
      const yInput = rows[i].querySelector(".point-y");

      const x = Number(xInput.value);
      const y = Number(yInput.value);

      if (!Number.isFinite(x)) {
        throw new Error("El día de la fila " + (i + 1) + " no es válido.");
      }

      if (!Number.isFinite(y)) {
        throw new Error("El precio de la fila " + (i + 1) + " no es válido.");
      }

      points.push({ x: x, y: y });
    }

    if (points.length < 2) {
      throw new Error("Debes ingresar al menos dos puntos.");
    }

    points.sort(function (a, b) {
      return a.x - b.x;
    });

    for (let i = 1; i < points.length; i++) {
      if (Math.abs(points[i].x - points[i - 1].x) < 1e-12) {
        throw new Error("No puede haber dos precios para el mismo día.");
      }
    }

    return points;
  }

  function lagrangeEvaluate(points, x) {
    let result = 0;

    for (let i = 0; i < points.length; i++) {
      let term = points[i].y;

      for (let j = 0; j < points.length; j++) {
        if (i !== j) {
          term = term * ((x - points[j].x) / (points[i].x - points[j].x));
        }
      }

      result += term;
    }

    return result;
  }

  function newtonCoefficients(points) {
    const n = points.length;
    const coef = [];

    for (let i = 0; i < n; i++) {
      coef[i] = points[i].y;
    }

    for (let j = 1; j < n; j++) {
      for (let i = n - 1; i >= j; i--) {
        coef[i] = (coef[i] - coef[i - 1]) / (points[i].x - points[i - j].x);
      }
    }

    return coef;
  }

  function newtonEvaluate(points, coef, x) {
    let result = coef[coef.length - 1];

    for (let i = coef.length - 2; i >= 0; i--) {
      result = result * (x - points[i].x) + coef[i];
    }

    return result;
  }

  function splineCoefficients(points) {
    const m = points.length;
    const n = m - 1;

    if (n === 1) {
      const hOnly = points[1].x - points[0].x;

      return [
        {
          x0: points[0].x,
          x1: points[1].x,
          a: points[0].y,
          b: (points[1].y - points[0].y) / hOnly,
          c: 0,
          d: 0
        }
      ];
    }

    const x = [];
    const a = [];

    for (let i = 0; i < m; i++) {
      x.push(points[i].x);
      a.push(points[i].y);
    }

    const h = [];

    for (let i = 0; i < n; i++) {
      h[i] = x[i + 1] - x[i];
    }

    const alpha = Array(m).fill(0);

    for (let i = 1; i < n; i++) {
      alpha[i] =
        (3 / h[i]) * (a[i + 1] - a[i]) -
        (3 / h[i - 1]) * (a[i] - a[i - 1]);
    }

    const l = Array(m).fill(0);
    const mu = Array(m).fill(0);
    const z = Array(m).fill(0);
    const c = Array(m).fill(0);
    const b = Array(n).fill(0);
    const d = Array(n).fill(0);

    l[0] = 1;
    mu[0] = 0;
    z[0] = 0;

    for (let i = 1; i < n; i++) {
      l[i] = 2 * (x[i + 1] - x[i - 1]) - h[i - 1] * mu[i - 1];

      if (Math.abs(l[i]) < 1e-12) {
        throw new Error("No se pudieron calcular los splines. Revisa los días ingresados.");
      }

      mu[i] = h[i] / l[i];
      z[i] = (alpha[i] - h[i - 1] * z[i - 1]) / l[i];
    }

    l[n] = 1;
    z[n] = 0;
    c[n] = 0;

    const coeffs = [];

    for (let j = n - 1; j >= 0; j--) {
      c[j] = z[j] - mu[j] * c[j + 1];

      b[j] =
        (a[j + 1] - a[j]) / h[j] -
        (h[j] * (c[j + 1] + 2 * c[j])) / 3;

      d[j] = (c[j + 1] - c[j]) / (3 * h[j]);

      coeffs[j] = {
        x0: x[j],
        x1: x[j + 1],
        a: a[j],
        b: b[j],
        c: c[j],
        d: d[j]
      };
    }

    return coeffs;
  }

  function splineEvaluate(coeffs, x) {
    let interval = coeffs[0];

    if (x <= coeffs[0].x0) {
      interval = coeffs[0];
    } else if (x >= coeffs[coeffs.length - 1].x1) {
      interval = coeffs[coeffs.length - 1];
    } else {
      for (let i = 0; i < coeffs.length; i++) {
        if (x >= coeffs[i].x0 && x <= coeffs[i].x1) {
          interval = coeffs[i];
          break;
        }
      }
    }

    const dx = x - interval.x0;

    return interval.a +
      interval.b * dx +
      interval.c * dx * dx +
      interval.d * dx * dx * dx;
  }

  function interpolate(points, x, method) {
    if (method === "lagrange") {
      return {
        value: lagrangeEvaluate(points, x),
        extra: null
      };
    }

    if (method === "newton") {
      const coef = newtonCoefficients(points);

      return {
        value: newtonEvaluate(points, coef, x),
        extra: coef
      };
    }

    if (method === "spline") {
      const coeffs = splineCoefficients(points);

      return {
        value: splineEvaluate(coeffs, x),
        extra: coeffs
      };
    }

    throw new Error("Método no reconocido.");
  }

  function priceBehavior(points) {
    let increases = 0;
    let decreases = 0;
    let maxAbsJump = -1;
    let maxJumpInterval = null;

    for (let i = 1; i < points.length; i++) {
      const change = points[i].y - points[i - 1].y;

      if (change > 0) increases++;
      if (change < 0) decreases++;

      if (Math.abs(change) > maxAbsJump) {
        maxAbsJump = Math.abs(change);
        maxJumpInterval = {
          from: points[i - 1].x,
          to: points[i].x,
          change: change
        };
      }
    }

    const first = points[0];
    const last = points[points.length - 1];
    const totalChange = last.y - first.y;
    const totalPct = totalChange / Math.max(Math.abs(first.y), 1e-12) * 100;
    const avgDaily = totalChange / Math.max(last.x - first.x, 1e-12);

    let trend = "variable";

    if (increases > decreases) {
      trend = "creciente";
    }

    if (decreases > increases) {
      trend = "decreciente";
    }

    if (increases === 0 && decreases === 0) {
      trend = "estable";
    }

    return {
      trend: trend,
      totalChange: totalChange,
      totalPct: totalPct,
      avgDaily: avgDaily,
      maxJumpInterval: maxJumpInterval
    };
  }

  function dispersionInfo(points, queryX) {
    const minX = points[0].x;
    const maxX = points[points.length - 1].x;
    const range = Math.max(maxX - minX, 1e-12);

    let maxGap = 0;
    let sumGap = 0;

    for (let i = 1; i < points.length; i++) {
      const gap = points[i].x - points[i - 1].x;
      sumGap += gap;

      if (gap > maxGap) {
        maxGap = gap;
      }
    }

    const avgGap = sumGap / Math.max(points.length - 1, 1);
    const ratio = maxGap / range;
    const isOutside = queryX < minX || queryX > maxX;

    let level = "alta";
    let badge = "badge-soft-green";
    let text = "Los datos están bien distribuidos. La interpolación es más confiable dentro del intervalo observado.";

    if (isOutside) {
      level = "baja";
      badge = "badge-soft-red";
      text = "El día consultado está fuera del rango de datos. Eso es extrapolación, no interpolación, por lo que es menos confiable.";
    } else if (ratio > 0.45) {
      level = "baja";
      badge = "badge-soft-red";
      text = "Los datos están muy separados en algunos tramos. La curva puede ser poco confiable en esos espacios.";
    } else if (ratio > 0.30) {
      level = "media";
      badge = "badge-soft-orange";
      text = "Los datos tienen separación moderada. La estimación sirve como aproximación, pero debe interpretarse con cuidado.";
    }

    return {
      minX: minX,
      maxX: maxX,
      maxGap: maxGap,
      avgGap: avgGap,
      ratio: ratio,
      isOutside: isOutside,
      level: level,
      badge: badge,
      text: text
    };
  }

  function productHighestIncrease() {
    let best = null;
    let bestChange = -Infinity;
    const rows = [];

    Object.keys(datasets).forEach(function (key) {
      const data = datasets[key];
      const points = data.points;
      const first = points[0];
      const last = points[points.length - 1];
      const change = last.y - first.y;
      const percent = change / Math.max(Math.abs(first.y), 1e-12) * 100;

      rows.push({
        name: data.name,
        change: change,
        percent: percent
      });

      if (change > bestChange) {
        bestChange = change;
        best = data;
      }
    });

    return {
      best: best,
      bestChange: bestChange,
      rows: rows
    };
  }

  function renderResult(points, queryX, method, value) {
    const product = selectedProductName();
    const behavior = priceBehavior(points);
    const dispersion = dispersionInfo(points, queryX);

    const exactPoint = points.find(function (p) {
      return Math.abs(p.x - queryX) < 1e-12;
    });

    let html = "";

    html += "<div class='row g-3 mb-3'>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-blue mb-2'>Precio estimado</span>";
    html += "<h3 class='h5 mb-1'>" + fmtMoney(value) + "</h3>";
    html += "<p class='small-muted mb-0'>Producto: " + product + ", día " + fmt(queryX) + ".</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-orange mb-2'>Tendencia</span>";
    html += "<h3 class='h5 mb-1'>" + behavior.trend + "</h3>";
    html += "<p class='small-muted mb-0'>Cambio total: " + fmtMoney(behavior.totalChange) + ".</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge " + dispersion.badge + " mb-2'>Confiabilidad " + dispersion.level + "</span>";
    html += "<h3 class='h6 mb-1'>Máx. separación: " + fmt(dispersion.maxGap) + " días</h3>";
    html += "<p class='small-muted mb-0'>Mientras más cerca estén los datos, mejor.</p>";
    html += "</div>";
    html += "</div>";

    html += "</div>";

    if (exactPoint) {
      html += "<div class='alert alert-info'>";
      html += "El día " + fmt(queryX) + " ya tiene un dato registrado: <strong>" + fmtMoney(exactPoint.y) + "</strong>.";
      html += "</div>";
    } else if (dispersion.isOutside) {
      html += "<div class='alert alert-warning'>";
      html += "El día consultado está fuera del rango de datos. El resultado es extrapolación y puede ser menos confiable.";
      html += "</div>";
    } else {
      html += "<div class='alert alert-success'>";
      html += "El precio aproximado para el día <strong>" + fmt(queryX) + "</strong> es ";
      html += "<strong>" + fmtMoney(value) + "</strong> usando <strong>" + methodNames[method] + "</strong>.";
      html += "</div>";
    }

    html += "<p class='mb-0'>";
    html += "Durante el periodo observado, el precio pasó de <strong>" + fmtMoney(points[0].y) + "</strong> ";
    html += "a <strong>" + fmtMoney(points[points.length - 1].y) + "</strong>, ";
    html += "con una variación aproximada de <strong>" + fmtPct(behavior.totalPct) + "</strong>.";
    html += "</p>";

    resultBox.innerHTML = html;
  }

  function renderQuestions(points, queryX, method, value) {
    const product = selectedProductName();
    const behavior = priceBehavior(points);
    const dispersion = dispersionInfo(points, queryX);
    const highest = productHighestIncrease();

    answerEstimate.innerHTML =
      "<p>Para el producto <strong>" + product + "</strong>, el precio aproximado en el día <strong>" + fmt(queryX) + "</strong> es:</p>" +
      "<p class='h5'><strong>" + fmtMoney(value) + "</strong></p>" +
      "<p class='mb-0'>Método usado: <strong>" + methodNames[method] + "</strong>.</p>";

    let behaviorHtml = "";
    behaviorHtml += "<p>La curva del producto <strong>" + product + "</strong> tiene una tendencia <strong>" + behavior.trend + "</strong>.</p>";
    behaviorHtml += "<ul>";
    behaviorHtml += "<li>Variación total: <strong>" + fmtMoney(behavior.totalChange) + "</strong>.</li>";
    behaviorHtml += "<li>Cambio porcentual aproximado: <strong>" + fmtPct(behavior.totalPct) + "</strong>.</li>";
    behaviorHtml += "<li>Promedio diario aproximado: <strong>" + fmtMoney(behavior.avgDaily) + " por día</strong>.</li>";

    if (behavior.maxJumpInterval) {
      behaviorHtml += "<li>Mayor salto: del día <strong>" + fmt(behavior.maxJumpInterval.from) + "</strong> al día <strong>" + fmt(behavior.maxJumpInterval.to) + "</strong>, con cambio de <strong>" + fmtMoney(behavior.maxJumpInterval.change) + "</strong>.</li>";
    }

    behaviorHtml += "</ul>";
    behaviorHtml += "<p class='mb-0'>Esta tendencia ayuda a observar si el desabastecimiento está presionando el precio hacia arriba.</p>";

    answerBehavior.innerHTML = behaviorHtml;

    let highestHtml = "";
    highestHtml += "<p>Comparando los productos sugeridos, el mayor incremento absoluto lo tiene:</p>";
    highestHtml += "<p class='h5'><strong>" + highest.best.name + "</strong>, con aumento de <strong>" + fmtMoney(highest.bestChange) + "</strong>.</p>";

    highestHtml += "<div class='table-responsive'>";
    highestHtml += "<table class='table table-sm table-bordered align-middle'>";
    highestHtml += "<thead class='table-light'>";
    highestHtml += "<tr><th>Producto</th><th>Incremento Bs</th><th>Incremento %</th></tr>";
    highestHtml += "</thead><tbody>";

    highest.rows.forEach(function (row) {
      highestHtml += "<tr>";
      highestHtml += "<td><strong>" + row.name + "</strong></td>";
      highestHtml += "<td>" + fmtMoney(row.change) + "</td>";
      highestHtml += "<td>" + fmtPct(row.percent) + "</td>";
      highestHtml += "</tr>";
    });

    highestHtml += "</tbody></table></div>";

    answerHighest.innerHTML = highestHtml;

    let reliabilityHtml = "";
    reliabilityHtml += "<p><span class='badge " + dispersion.badge + "'>Confiabilidad " + dispersion.level + "</span></p>";
    reliabilityHtml += "<p>" + dispersion.text + "</p>";

    if (method === "spline") {
      reliabilityHtml += "<p class='mb-0'>El spline suele ser más suave y estable cuando hay suficientes datos.</p>";
    } else if (method === "lagrange" && points.length > 5) {
      reliabilityHtml += "<p class='mb-0'>Lagrange con muchos puntos puede oscilar. Conviene comparar con Spline.</p>";
    } else if (method === "newton") {
      reliabilityHtml += "<p class='mb-0'>Newton produce un polinomio interpolante usando diferencias divididas.</p>";
    } else {
      reliabilityHtml += "<p class='mb-0'>La estimación es más confiable dentro del rango de días observados.</p>";
    }

    answerReliability.innerHTML = reliabilityHtml;

    let dispersionHtml = "";
    dispersionHtml += "<p>La mayor separación entre datos es de <strong>" + fmt(dispersion.maxGap) + " días</strong>.</p>";
    dispersionHtml += "<p>La separación promedio es de <strong>" + fmt(dispersion.avgGap) + " días</strong>.</p>";

    if (dispersion.ratio > 0.45) {
      dispersionHtml += "<p class='mb-0'>Si los datos son muy dispersos, la curva puede inventar comportamientos entre puntos. Se recomienda recolectar más datos.</p>";
    } else if (dispersion.ratio > 0.30) {
      dispersionHtml += "<p class='mb-0'>Los datos tienen dispersión moderada. La interpolación sirve como aproximación, pero debe revisarse con cuidado.</p>";
    } else {
      dispersionHtml += "<p class='mb-0'>Los datos están relativamente bien distribuidos. La curva es más fácil de interpretar.</p>";
    }

    answerDispersion.innerHTML = dispersionHtml;
  }

  function renderCoefTable(points, method, extra) {
    let html = "";

    if (method === "lagrange") {
      html += "<thead class='table-light'>";
      html += "<tr><th>i</th><th>Día xᵢ</th><th>Precio yᵢ</th><th>Base</th></tr>";
      html += "</thead><tbody>";

      for (let i = 0; i < points.length; i++) {
        html += "<tr>";
        html += "<td>" + i + "</td>";
        html += "<td>" + fmt(points[i].x) + "</td>";
        html += "<td>" + fmtMoney(points[i].y) + "</td>";
        html += "<td>L" + i + "(x)</td>";
        html += "</tr>";
      }

      html += "</tbody>";
    }

    if (method === "newton") {
      html += "<thead class='table-light'>";
      html += "<tr><th>Orden</th><th>Coeficiente</th><th>Interpretación</th></tr>";
      html += "</thead><tbody>";

      for (let i = 0; i < extra.length; i++) {
        html += "<tr>";
        html += "<td>" + i + "</td>";
        html += "<td>" + fmt(extra[i]) + "</td>";
        html += "<td>Diferencia dividida de orden " + i + "</td>";
        html += "</tr>";
      }

      html += "</tbody>";
    }

    if (method === "spline") {
      html += "<thead class='table-light'>";
      html += "<tr><th>Intervalo</th><th>a</th><th>b</th><th>c</th><th>d</th></tr>";
      html += "</thead><tbody>";

      for (let i = 0; i < extra.length; i++) {
        html += "<tr>";
        html += "<td>[" + fmt(extra[i].x0) + ", " + fmt(extra[i].x1) + "]</td>";
        html += "<td>" + fmt(extra[i].a) + "</td>";
        html += "<td>" + fmt(extra[i].b) + "</td>";
        html += "<td>" + fmt(extra[i].c) + "</td>";
        html += "<td>" + fmt(extra[i].d) + "</td>";
        html += "</tr>";
      }

      html += "</tbody>";
    }

    coefTable.innerHTML = html;
  }

  function renderAlgorithm(method, queryX, value) {
    let html = "";

    html += "<p><strong>Método seleccionado:</strong> " + methodNames[method] + ".</p>";

    if (method === "lagrange") {
      html += "<p>Lagrange construye un polinomio que pasa exactamente por todos los puntos conocidos.</p>";
      html += "<p>Es fácil de aplicar, pero con muchos datos puede generar oscilaciones entre puntos.</p>";
    }

    if (method === "newton") {
      html += "<p>Newton usa diferencias divididas para construir el polinomio interpolante.</p>";
      html += "<p>Es útil cuando se agregan nuevos datos, porque organiza mejor los coeficientes.</p>";
    }

    if (method === "spline") {
      html += "<p>El spline cúbico divide el mes en intervalos y construye una curva suave en cada tramo.</p>";
      html += "<p>Suele ser más estable visualmente porque evita una sola curva de grado muy alto.</p>";
    }

    html += "<div class='alert alert-info mb-0'>";
    html += "Interpretación: para el día <strong>" + fmt(queryX) + "</strong>, el precio estimado es ";
    html += "<strong>" + fmtMoney(value) + "</strong>.";
    html += "</div>";

    algorithmText.innerHTML = html;
  }

  function renderChart(points, method, queryX, value) {
    if (typeof Chart === "undefined") {
      return;
    }

    if (interpChart) {
      interpChart.destroy();
    }

    const minX = points[0].x;
    const maxX = points[points.length - 1].x;
    const left = Math.min(minX, queryX);
    const right = Math.max(maxX, queryX);
    const padding = Math.max((right - left) * 0.05, 1);

    const chartMin = left - padding;
    const chartMax = right + padding;

    const samples = [];
    const steps = 120;

    for (let i = 0; i <= steps; i++) {
      const x = chartMin + ((chartMax - chartMin) * i) / steps;
      const y = interpolate(points, x, method).value;

      samples.push({
        x: x,
        y: y
      });
    }

    interpChart = new Chart(chartCanvas, {
      type: "line",
      data: {
        datasets: [
          {
            label: "Curva interpolada",
            data: samples,
            borderColor: "#22c55e",
            backgroundColor: "#22c55e",
            borderWidth: 3,
            pointRadius: 0,
            tension: method === "spline" ? 0.25 : 0.15
          },
          {
            type: "scatter",
            label: "Datos conocidos",
            data: points.map(function (p) {
              return { x: p.x, y: p.y };
            }),
            borderColor: "#2563eb",
            backgroundColor: "#2563eb",
            pointRadius: 6,
            pointHoverRadius: 8
          },
          {
            type: "scatter",
            label: "Día estimado",
            data: [
              {
                x: queryX,
                y: value
              }
            ],
            borderColor: "#f59e0b",
            backgroundColor: "#f59e0b",
            pointRadius: 8,
            pointHoverRadius: 10
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: "nearest",
          intersect: false
        },
        plugins: {
          legend: {
            position: "bottom"
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                return context.dataset.label + ": día " + fmt(context.parsed.x) + ", " + fmtMoney(context.parsed.y);
              }
            }
          }
        },
        scales: {
          x: {
            type: "linear",
            title: {
              display: true,
              text: "Día del mes"
            }
          },
          y: {
            title: {
              display: true,
              text: "Precio Bs"
            }
          }
        }
      }
    });
  }

  function estimatePrice() {
    try {
      clearMessage();

      const points = readPoints();
      const queryX = Number(queryInput.value);

      if (!Number.isFinite(queryX)) {
        throw new Error("El día a estimar no es válido.");
      }

      const method = methodSelect.value;
      const interpolation = interpolate(points, queryX, method);
      const value = interpolation.value;

      renderResult(points, queryX, method, value);
      renderQuestions(points, queryX, method, value);
      renderCoefTable(points, method, interpolation.extra);
      renderAlgorithm(method, queryX, value);
      renderChart(points, method, queryX, value);

      const dispersion = dispersionInfo(points, queryX);

      if (dispersion.isOutside) {
        showMessage("Cálculo realizado, pero el día está fuera del rango. El resultado es extrapolación.", "warning");
      } else {
        showMessage("Estimación realizada correctamente. Revisa la curva y la interpretación.", "success");
      }

    } catch (error) {
      resultBox.innerHTML =
        "<div class='alert alert-danger mb-0'>No se pudo estimar el precio. " + error.message + "</div>";

      coefTable.innerHTML = "";
      showMessage(error.message, "danger");

      if (interpChart) {
        interpChart.destroy();
        interpChart = null;
      }
    }
  }

  pointsTableBody.addEventListener("click", function (event) {
    if (event.target.classList.contains("remove-point")) {
      const rows = pointsTableBody.querySelectorAll("tr");

      if (rows.length <= 2) {
        showMessage("Debe quedar al menos dos puntos para interpolar.", "warning");
        return;
      }

      event.target.closest("tr").remove();
      estimatePrice();
    }
  });

  pointsTableBody.addEventListener("input", function () {
    clearMessage();
  });

  addPointBtn.addEventListener("click", function () {
    try {
      const points = readPoints();
      const last = points[points.length - 1];
      addPointRow(last.x + 1, last.y);
      showMessage("Punto agregado. Puedes editar el día y el precio.", "info");
    } catch (error) {
      addPointRow(1, 0);
      showMessage("Punto agregado. Completa los datos para estimar.", "info");
    }
  });

  resetPointsBtn.addEventListener("click", resetPoints);
  productSelect.addEventListener("change", resetPoints);
  methodSelect.addEventListener("change", estimatePrice);
  estimateBtn.addEventListener("click", estimatePrice);

  queryInput.addEventListener("keydown", function (event) {
    if (event.key === "Enter") {
      estimatePrice();
    }
  });

  resetPoints();
});