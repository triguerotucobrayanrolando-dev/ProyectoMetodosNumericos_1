"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const methodSelect = document.getElementById("method");
  const reserveInitialInput = document.getElementById("reserveInitial");
  const criticalLevelInput = document.getElementById("criticalLevel");
  const inputDailyInput = document.getElementById("inputDaily");
  const consumptionDailyInput = document.getElementById("consumptionDaily");
  const demandIncreaseInput = document.getElementById("demandIncrease");
  const supplyReductionInput = document.getElementById("supplyReduction");
  const panicIncreaseInput = document.getElementById("panicIncrease");
  const stepSizeInput = document.getElementById("stepSize");
  const daysMaxInput = document.getElementById("daysMax");

  const loadExampleBtn = document.getElementById("loadExample");
  const solveBtn = document.getElementById("solveBtn");

  const resultBox = document.getElementById("result");
  const messageBox = document.getElementById("message");
  const iterTable = document.getElementById("iterTable");
  const algorithmText = document.getElementById("algorithmText");
  const chartCanvas = document.getElementById("rootChart");

  const answerCriticalDays = document.getElementById("answerCriticalDays");
  const answerConsumption = document.getElementById("answerConsumption");
  const answerSupply = document.getElementById("answerSupply");
  const answerStableMethod = document.getElementById("answerStableMethod");
  const answerDifference = document.getElementById("answerDifference");

  let reserveChart = null;

  const methodNames = {
    euler: "Euler",
    heun: "Heun",
    rk4: "Runge-Kutta de cuarto orden, RK4",
    compare: "Comparación de Euler, Heun y RK4"
  };

  const methodColors = {
    euler: "#ef4444",
    heun: "#f59e0b",
    rk4: "#2563eb"
  };

  function fmt(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(4);
  }

  function fmtDay(value) {
    if (value === null || value === undefined || !Number.isFinite(value)) {
      return "No llega al nivel crítico";
    }

    return Number(value).toFixed(2) + " días";
  }

  function pct(value) {
    if (!Number.isFinite(value)) return "0.00%";
    return Number(value).toFixed(2) + "%";
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function showMessage(text, type) {
    messageBox.innerHTML = "<div class='alert alert-" + type + " mb-0'>" + text + "</div>";
  }

  function clearMessage() {
    messageBox.innerHTML = "";
  }

  function readNumber(input, label) {
    const value = Number(input.value);

    if (!Number.isFinite(value)) {
      throw new Error("El valor de " + label + " no es válido.");
    }

    return value;
  }

  function readParams() {
    const R0 = readNumber(reserveInitialInput, "reserva inicial");
    const critical = readNumber(criticalLevelInput, "nivel crítico");
    const inputDaily = readNumber(inputDailyInput, "entrada diaria");
    const consumptionDaily = readNumber(consumptionDailyInput, "consumo diario");
    const demandIncrease = readNumber(demandIncreaseInput, "aumento de consumo");
    const supplyReduction = readNumber(supplyReductionInput, "reducción de abastecimiento");
    const panicIncrease = readNumber(panicIncreaseInput, "crecimiento por pánico");
    const h = readNumber(stepSizeInput, "paso h");
    const daysMax = readNumber(daysMaxInput, "días máximos");

    if (R0 <= 0) {
      throw new Error("La reserva inicial debe ser mayor que cero.");
    }

    if (critical < 0) {
      throw new Error("El nivel crítico no puede ser negativo.");
    }

    if (critical >= R0) {
      throw new Error("El nivel crítico debe ser menor que la reserva inicial.");
    }

    if (inputDaily < 0 || consumptionDaily < 0) {
      throw new Error("La entrada y el consumo diario no pueden ser negativos.");
    }

    if (h <= 0) {
      throw new Error("El paso h debe ser mayor que cero.");
    }

    if (daysMax <= 0) {
      throw new Error("Los días máximos deben ser mayores que cero.");
    }

    return {
      R0: R0,
      critical: critical,
      inputDaily: inputDaily,
      consumptionDaily: consumptionDaily,
      demandIncrease: Math.max(0, demandIncrease),
      supplyReduction: clamp(supplyReduction, 0, 100),
      panicIncrease: Math.max(0, panicIncrease),
      h: h,
      daysMax: daysMax
    };
  }

  function effectiveInput(p) {
    return p.inputDaily * (1 - p.supplyReduction / 100);
  }

  function effectiveConsumption(t, p) {
    const demandFactor = 1 + p.demandIncrease / 100;
    const panicFactor = 1 + (p.panicIncrease / 100) * t;

    return p.consumptionDaily * demandFactor * panicFactor;
  }

  function rate(t, R, p) {
    return effectiveInput(p) - effectiveConsumption(t, p);
  }

  function stepEuler(t, R, h, p) {
    return R + h * rate(t, R, p);
  }

  function stepHeun(t, R, h, p) {
    const k1 = rate(t, R, p);
    const predictor = R + h * k1;
    const k2 = rate(t + h, predictor, p);

    return R + (h / 2) * (k1 + k2);
  }

  function stepRK4(t, R, h, p) {
    const k1 = rate(t, R, p);
    const k2 = rate(t + h / 2, R + (h / 2) * k1, p);
    const k3 = rate(t + h / 2, R + (h / 2) * k2, p);
    const k4 = rate(t + h, R + h * k3, p);

    return R + (h / 6) * (k1 + 2 * k2 + 2 * k3 + k4);
  }

  function nextValue(method, t, R, h, p) {
    if (method === "euler") {
      return stepEuler(t, R, h, p);
    }

    if (method === "heun") {
      return stepHeun(t, R, h, p);
    }

    if (method === "rk4") {
      return stepRK4(t, R, h, p);
    }

    throw new Error("Método no reconocido.");
  }

  function simulate(method, p) {
    const rows = [];
    let t = 0;
    let R = p.R0;
    let i = 0;
    let criticalTime = null;

    while (t <= p.daysMax + 1e-12) {
      rows.push({
        i: i,
        t: t,
        R: R,
        rate: rate(t, R, p)
      });

      if (t >= p.daysMax) {
        break;
      }

      const h = Math.min(p.h, p.daysMax - t);
      const nextRRaw = nextValue(method, t, R, h, p);

      if (criticalTime === null && R > p.critical && nextRRaw <= p.critical) {
        const ratio = (R - p.critical) / Math.max(R - nextRRaw, 1e-12);
        criticalTime = t + h * ratio;
      }

      R = Math.max(0, nextRRaw);
      t = Number((t + h).toFixed(12));
      i++;

      if (i > 20000) {
        throw new Error("Demasiadas iteraciones. Aumenta el paso h o reduce los días máximos.");
      }
    }

    return {
      method: method,
      rows: rows,
      criticalTime: criticalTime,
      finalReserve: rows.length > 0 ? rows[rows.length - 1].R : R
    };
  }

  function simulateAll(p) {
    return {
      euler: simulate("euler", p),
      heun: simulate("heun", p),
      rk4: simulate("rk4", p)
    };
  }

  function copyParams(p) {
    return {
      R0: p.R0,
      critical: p.critical,
      inputDaily: p.inputDaily,
      consumptionDaily: p.consumptionDaily,
      demandIncrease: p.demandIncrease,
      supplyReduction: p.supplyReduction,
      panicIncrease: p.panicIncrease,
      h: p.h,
      daysMax: p.daysMax
    };
  }

  function getMainMethod() {
    const selected = methodSelect.value;
    return selected === "compare" ? "rk4" : selected;
  }

  function getCriticalClass(criticalTime) {
    if (criticalTime === null) {
      return "badge-soft-green";
    }

    if (criticalTime <= 3) {
      return "badge-soft-red";
    }

    if (criticalTime <= 7) {
      return "badge-soft-orange";
    }

    return "badge-soft-blue";
  }

  function renderResult(p, results) {
    const selected = methodSelect.value;
    const mainMethod = getMainMethod();
    const mainResult = results[mainMethod];

    let html = "";

    html += "<div class='row g-3 mb-3'>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge " + getCriticalClass(mainResult.criticalTime) + " mb-2'>Tiempo crítico</span>";
    html += "<h3 class='h5 mb-1'>" + fmtDay(mainResult.criticalTime) + "</h3>";
    html += "<p class='small-muted mb-0'>Estimación principal usando " + methodNames[mainMethod] + ".</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-blue mb-2'>Entrada efectiva</span>";
    html += "<h3 class='h5 mb-1'>" + fmt(effectiveInput(p)) + "</h3>";
    html += "<p class='small-muted mb-0'>Combustible que entra por día tras reducción.</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-orange mb-2'>Consumo inicial</span>";
    html += "<h3 class='h5 mb-1'>" + fmt(effectiveConsumption(0, p)) + "</h3>";
    html += "<p class='small-muted mb-0'>Consumo inicial con aumento de demanda.</p>";
    html += "</div>";
    html += "</div>";

    html += "</div>";

    if (mainResult.criticalTime === null) {
      html += "<div class='alert alert-success'>";
      html += "La reserva no llega al nivel crítico dentro de los " + fmt(p.daysMax) + " días simulados.";
      html += "</div>";
    } else {
      html += "<div class='alert alert-warning'>";
      html += "La reserva llega al nivel crítico aproximadamente en <strong>" + fmtDay(mainResult.criticalTime) + "</strong>.";
      html += "</div>";
    }

    html += "<p>";
    html += "Reserva inicial: <strong>" + fmt(p.R0) + "</strong>. ";
    html += "Nivel crítico: <strong>" + fmt(p.critical) + "</strong>. ";
    html += "Reserva final aproximada con " + methodNames[mainMethod] + ": <strong>" + fmt(mainResult.finalReserve) + "</strong>.";
    html += "</p>";

    html += "<hr>";

    html += "<h3 class='h5 fw-bold'>Comparación de métodos</h3>";
    html += "<div class='table-responsive'>";
    html += "<table class='table table-sm table-bordered align-middle'>";
    html += "<thead class='table-light'>";
    html += "<tr><th>Método</th><th>Día crítico</th><th>Reserva final</th><th>Interpretación</th></tr>";
    html += "</thead><tbody>";

    ["euler", "heun", "rk4"].forEach(function (method) {
      const r = results[method];

      html += "<tr>";
      html += "<td><strong>" + methodNames[method] + "</strong></td>";
      html += "<td>" + fmtDay(r.criticalTime) + "</td>";
      html += "<td>" + fmt(r.finalReserve) + "</td>";

      if (method === "euler") {
        html += "<td>Más simple, pero menos preciso.</td>";
      } else if (method === "heun") {
        html += "<td>Mejora Euler usando una corrección.</td>";
      } else {
        html += "<td>Más preciso y estable para esta comparación.</td>";
      }

      html += "</tr>";
    });

    html += "</tbody></table>";
    html += "</div>";

    if (selected === "compare") {
      html += "<p class='mb-0 small-muted'>";
      html += "Como seleccionaste comparación, se toma RK4 como referencia principal por ser el método de mayor precisión entre los tres.";
      html += "</p>";
    }

    resultBox.innerHTML = html;
  }

  function compareCriticalTimes(results) {
    const values = [];

    ["euler", "heun", "rk4"].forEach(function (method) {
      if (results[method].criticalTime !== null && Number.isFinite(results[method].criticalTime)) {
        values.push(results[method].criticalTime);
      }
    });

    if (values.length < 2) {
      return null;
    }

    const min = Math.min.apply(null, values);
    const max = Math.max.apply(null, values);

    return {
      min: min,
      max: max,
      diff: max - min
    };
  }

  function renderQuestions(p, results) {
    const mainMethod = getMainMethod();
    const mainResult = results[mainMethod];
    const comparison = compareCriticalTimes(results);

    let htmlDays = "";

    htmlDays += "<p>La estimación principal indica que la reserva llega al nivel crítico en:</p>";
    htmlDays += "<p><strong>" + fmtDay(mainResult.criticalTime) + "</strong> usando <strong>" + methodNames[mainMethod] + "</strong>.</p>";

    htmlDays += "<ul>";
    htmlDays += "<li><strong>Euler:</strong> " + fmtDay(results.euler.criticalTime) + "</li>";
    htmlDays += "<li><strong>Heun:</strong> " + fmtDay(results.heun.criticalTime) + "</li>";
    htmlDays += "<li><strong>RK4:</strong> " + fmtDay(results.rk4.criticalTime) + "</li>";
    htmlDays += "</ul>";

    if (mainResult.criticalTime === null) {
      htmlDays += "<p class='mb-0'>Con los datos actuales, la reserva no cae al nivel crítico dentro del periodo simulado.</p>";
    } else {
      htmlDays += "<p class='mb-0'>Ese valor permite planificar cuándo debe reforzarse el abastecimiento.</p>";
    }

    answerCriticalDays.innerHTML = htmlDays;

    const noDemandParams = copyParams(p);
    noDemandParams.demandIncrease = 0;
    const noDemandResult = simulate("rk4", noDemandParams);

    if (p.demandIncrease > 0) {
      answerConsumption.innerHTML = buildComparisonText(
        "aumento de consumo",
        noDemandResult.criticalTime,
        results.rk4.criticalTime,
        "Cuando el consumo diario aumenta, la reserva baja más rápido y el nivel crítico se alcanza antes."
      );
    } else {
      answerConsumption.innerHTML =
        "<p class='mb-0'>No se aplicó aumento de consumo. Para analizar este caso, coloca un porcentaje mayor que cero en <strong>Aumento de consumo</strong> y vuelve a calcular.</p>";
    }

    const noReductionParams = copyParams(p);
    noReductionParams.supplyReduction = 0;
    const noReductionResult = simulate("rk4", noReductionParams);

    if (p.supplyReduction > 0) {
      answerSupply.innerHTML = buildComparisonText(
        "reducción de abastecimiento",
        noReductionResult.criticalTime,
        results.rk4.criticalTime,
        "Cuando se reduce el abastecimiento, entra menos carburante a la planta y la reserva se agota más rápido."
      );
    } else {
      answerSupply.innerHTML =
        "<p class='mb-0'>No se aplicó reducción de abastecimiento. Para analizar este caso, coloca un porcentaje mayor que cero en <strong>Reducción de abastecimiento</strong>.</p>";
    }

    let stableHtml = "";

    if (comparison === null) {
      stableHtml += "<p>";
      stableHtml += "No todos los métodos llegan al nivel crítico dentro del periodo simulado, por eso la comparación se interpreta usando la forma de las curvas.";
      stableHtml += "</p>";
    } else {
      stableHtml += "<p>";
      stableHtml += "La diferencia máxima entre los días críticos estimados por los métodos es de <strong>" + fmt(comparison.diff) + " días</strong>.";
      stableHtml += "</p>";
    }

    if (comparison !== null && comparison.diff <= p.h * 0.25) {
      stableHtml += "<p><span class='badge badge-soft-green'>Aproximación estable</span></p>";
      stableHtml += "<p class='mb-0'>Los tres métodos dan resultados muy parecidos. RK4 sigue siendo la referencia más precisa.</p>";
    } else if (comparison !== null && comparison.diff <= p.h) {
      stableHtml += "<p><span class='badge badge-soft-orange'>Diferencia moderada</span></p>";
      stableHtml += "<p class='mb-0'>Los métodos se parecen, pero Euler puede desviarse más. Heun y RK4 son más confiables.</p>";
    } else {
      stableHtml += "<p><span class='badge badge-soft-red'>Mayor sensibilidad</span></p>";
      stableHtml += "<p class='mb-0'>La aproximación cambia más entre métodos. RK4 es el más estable y recomendable para interpretar el resultado.</p>";
    }

    answerStableMethod.innerHTML = stableHtml;

    answerDifference.innerHTML =
      "<ul class='mb-0'>" +
      "<li><strong>Euler:</strong> usa solo la pendiente inicial del intervalo. Es simple, pero puede acumular más error.</li>" +
      "<li><strong>Heun:</strong> calcula una predicción y luego corrige usando un promedio de pendientes. Es más preciso que Euler.</li>" +
      "<li><strong>RK4:</strong> usa cuatro pendientes dentro del intervalo. Normalmente entrega la aproximación más precisa y estable.</li>" +
      "</ul>";
  }

  function buildComparisonText(label, baselineTime, scenarioTime, explanation) {
    let html = "";

    html += "<p>" + explanation + "</p>";
    html += "<p>";
    html += "Sin " + label + ": <strong>" + fmtDay(baselineTime) + "</strong>.<br>";
    html += "Con " + label + ": <strong>" + fmtDay(scenarioTime) + "</strong>.";
    html += "</p>";

    if (baselineTime !== null && scenarioTime !== null) {
      const advance = baselineTime - scenarioTime;

      if (advance > 0) {
        html += "<p class='mb-0'>El nivel crítico se alcanza aproximadamente <strong>" + fmt(advance) + " días antes</strong>.</p>";
      } else if (advance < 0) {
        html += "<p class='mb-0'>El nivel crítico se alcanza aproximadamente <strong>" + fmt(Math.abs(advance)) + " días después</strong>.</p>";
      } else {
        html += "<p class='mb-0'>El día crítico prácticamente no cambia.</p>";
      }
    } else if (baselineTime === null && scenarioTime !== null) {
      html += "<p class='mb-0'>En la situación base no se llegaba al nivel crítico, pero con este escenario sí se alcanza.</p>";
    } else if (baselineTime !== null && scenarioTime === null) {
      html += "<p class='mb-0'>Con este escenario no se llega al nivel crítico dentro del periodo simulado.</p>";
    } else {
      html += "<p class='mb-0'>En ambos casos la reserva no llega al nivel crítico durante el periodo simulado.</p>";
    }

    return html;
  }

  function renderAlgorithm(p, results) {
    const selected = methodSelect.value;
    const mainMethod = getMainMethod();
    const mainResult = results[mainMethod];

    let html = "";

    html += "<p><strong>Método seleccionado:</strong> " + methodNames[selected] + ".</p>";

    html += "<p>";
    html += "El modelo utilizado es:";
    html += "</p>";

    html += "<div class='formula-box mb-3'>";
    html += "R'(t) = entrada efectiva - consumo efectivo";
    html += "</div>";

    html += "<div class='row g-3 mb-3'>";
    html += "<div class='col-md-6'>";
    html += "<div class='mini-help'>";
    html += "<strong>Entrada efectiva</strong><br>";
    html += "entrada diaria × (1 - reducción / 100) = <strong>" + fmt(effectiveInput(p)) + "</strong>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-6'>";
    html += "<div class='mini-help'>";
    html += "<strong>Consumo efectivo inicial</strong><br>";
    html += "consumo diario × (1 + aumento / 100) = <strong>" + fmt(effectiveConsumption(0, p)) + "</strong>";
    html += "</div>";
    html += "</div>";
    html += "</div>";

    if (selected === "euler") {
      html += "<p><strong>Euler</strong> avanza usando la pendiente al inicio de cada intervalo.</p>";
    } else if (selected === "heun") {
      html += "<p><strong>Heun</strong> primero predice con Euler y luego corrige usando un promedio de pendientes.</p>";
    } else if (selected === "rk4") {
      html += "<p><strong>RK4</strong> calcula cuatro pendientes en cada intervalo para obtener una aproximación más precisa.</p>";
    } else {
      html += "<p>La comparación ejecuta Euler, Heun y RK4 con los mismos datos para mostrar diferencias entre aproximaciones.</p>";
    }

    if (mainResult.criticalTime === null) {
      html += "<div class='alert alert-success mb-0'>";
      html += "Interpretación: la reserva no llega al nivel crítico dentro del periodo simulado.";
      html += "</div>";
    } else {
      html += "<div class='alert alert-warning mb-0'>";
      html += "Interpretación: la planta debe tomar medidas antes del día <strong>" + fmtDay(mainResult.criticalTime) + "</strong>, porque allí la reserva cruza el nivel crítico.";
      html += "</div>";
    }

    algorithmText.innerHTML = html;
  }

  function sampledRows(rows, maxRows) {
    if (rows.length <= maxRows) {
      return rows;
    }

    const step = Math.ceil(rows.length / maxRows);
    const sampled = [];

    for (let i = 0; i < rows.length; i += step) {
      sampled.push(rows[i]);
    }

    const last = rows[rows.length - 1];

    if (sampled[sampled.length - 1] !== last) {
      sampled.push(last);
    }

    return sampled;
  }

  function renderIterations(results) {
    const selected = methodSelect.value;

    if (selected === "compare") {
      const eRows = results.euler.rows;
      const hRows = results.heun.rows;
      const rRows = results.rk4.rows;
      const length = Math.min(eRows.length, hRows.length, rRows.length);
      const indices = [];

      for (let i = 0; i < length; i++) {
        indices.push(i);
      }

      const sampled = sampledRows(indices, 180);

      let html = "";
      html += "<thead class='table-light'>";
      html += "<tr>";
      html += "<th>Iteración</th>";
      html += "<th>Día</th>";
      html += "<th>Euler</th>";
      html += "<th>Heun</th>";
      html += "<th>RK4</th>";
      html += "</tr>";
      html += "</thead><tbody>";

      sampled.forEach(function (index) {
        html += "<tr>";
        html += "<td>" + eRows[index].i + "</td>";
        html += "<td>" + fmt(eRows[index].t) + "</td>";
        html += "<td>" + fmt(eRows[index].R) + "</td>";
        html += "<td>" + fmt(hRows[index].R) + "</td>";
        html += "<td>" + fmt(rRows[index].R) + "</td>";
        html += "</tr>";
      });

      html += "</tbody>";
      iterTable.innerHTML = html;
      return;
    }

    const rows = sampledRows(results[selected].rows, 200);

    let html = "";
    html += "<thead class='table-light'>";
    html += "<tr>";
    html += "<th>Iteración</th>";
    html += "<th>Día t</th>";
    html += "<th>Reserva R(t)</th>";
    html += "<th>R'(t)</th>";
    html += "</tr>";
    html += "</thead><tbody>";

    rows.forEach(function (row) {
      html += "<tr>";
      html += "<td>" + row.i + "</td>";
      html += "<td>" + fmt(row.t) + "</td>";
      html += "<td>" + fmt(row.R) + "</td>";
      html += "<td>" + fmt(row.rate) + "</td>";
      html += "</tr>";
    });

    html += "</tbody>";
    iterTable.innerHTML = html;
  }

  function renderChart(p, results) {
    if (typeof Chart === "undefined") {
      return;
    }

    if (reserveChart) {
      reserveChart.destroy();
    }

    const selected = methodSelect.value;
    const datasets = [];

    function addDataset(method) {
      datasets.push({
        label: methodNames[method],
        data: results[method].rows.map(function (row) {
          return {
            x: row.t,
            y: row.R
          };
        }),
        borderColor: methodColors[method],
        backgroundColor: methodColors[method],
        tension: 0.25,
        pointRadius: 0,
        borderWidth: 3
      });
    }

    if (selected === "compare") {
      addDataset("euler");
      addDataset("heun");
      addDataset("rk4");
    } else {
      addDataset(selected);
    }

    datasets.push({
      label: "Nivel crítico",
      data: [
        { x: 0, y: p.critical },
        { x: p.daysMax, y: p.critical }
      ],
      borderColor: "#f59e0b",
      backgroundColor: "#f59e0b",
      borderDash: [8, 6],
      pointRadius: 0,
      borderWidth: 3
    });

    reserveChart = new Chart(chartCanvas, {
      type: "line",
      data: {
        datasets: datasets
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: {
          mode: "nearest",
          intersect: false
        },
        plugins: {
          tooltip: {
            callbacks: {
              label: function (context) {
                return context.dataset.label + ": " + fmt(context.parsed.y);
              }
            }
          },
          legend: {
            position: "bottom"
          }
        },
        scales: {
          x: {
            type: "linear",
            title: {
              display: true,
              text: "Días"
            }
          },
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Reserva disponible"
            }
          }
        }
      }
    });
  }

  function solveSystem() {
    try {
      clearMessage();

      const params = readParams();
      const results = simulateAll(params);

      renderResult(params, results);
      renderQuestions(params, results);
      renderAlgorithm(params, results);
      renderIterations(results);
      renderChart(params, results);

      const mainResult = results[getMainMethod()];

      if (mainResult.criticalTime === null) {
        showMessage("Simulación realizada. La reserva no llega al nivel crítico en el periodo analizado.", "success");
      } else if (mainResult.criticalTime <= 3) {
        showMessage("Alerta: la reserva llega al nivel crítico muy pronto. Se recomienda reforzar el abastecimiento.", "danger");
      } else {
        showMessage("Simulación realizada correctamente. Revisa el día crítico y la comparación de métodos.", "success");
      }

    } catch (error) {
      resultBox.innerHTML =
        "<div class='alert alert-danger mb-0'>No se pudo realizar la simulación. " + error.message + "</div>";

      iterTable.innerHTML = "";
      showMessage(error.message, "danger");

      if (reserveChart) {
        reserveChart.destroy();
        reserveChart = null;
      }
    }
  }

  function loadExample() {
    methodSelect.value = "compare";
    reserveInitialInput.value = 12000;
    criticalLevelInput.value = 3000;
    inputDailyInput.value = 700;
    consumptionDailyInput.value = 1050;
    demandIncreaseInput.value = 20;
    supplyReductionInput.value = 15;
    panicIncreaseInput.value = 2;
    stepSizeInput.value = 1;
    daysMaxInput.value = 30;

    solveSystem();
  }

  methodSelect.addEventListener("change", solveSystem);
  solveBtn.addEventListener("click", solveSystem);
  loadExampleBtn.addEventListener("click", loadExample);

  loadExample();
});