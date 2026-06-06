"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const methodSelect = document.getElementById("method");
  const n0Input = document.getElementById("n0");
  const m0Input = document.getElementById("m0");
  const d0Input = document.getElementById("d0");

  const aInput = document.getElementById("a");
  const bInput = document.getElementById("b");
  const cInput = document.getElementById("c");
  const kInput = document.getElementById("k");
  const rInput = document.getElementById("r");

  const daysInput = document.getElementById("days");
  const hInput = document.getElementById("h");
  const criticalMInput = document.getElementById("criticalM");

  const loadExampleBtn = document.getElementById("loadExample");
  const simulateBtn = document.getElementById("simulateBtn");
  const compareBtn = document.getElementById("compareBtn");

  const messageBox = document.getElementById("message");
  const resultBox = document.getElementById("result");
  const valuesTable = document.getElementById("valuesTable");
  const compareTable = document.getElementById("compareTable");
  const algorithmText = document.getElementById("algorithmText");
  const chartCanvas = document.getElementById("socialChart");

  const answerStability = document.getElementById("answerStability");
  const answerManifestants = document.getElementById("answerManifestants");
  const answerDialogue = document.getElementById("answerDialogue");
  const answerNoMediators = document.getElementById("answerNoMediators");
  const answerMassification = document.getElementById("answerMassification");

  let socialChart = null;

  const methodNames = {
    euler: "Euler Explícito",
    heun: "Heun",
    rk4: "Runge-Kutta de cuarto orden, RK4"
  };

  function fmt(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(4);
  }

  function pct(value) {
    if (!Number.isFinite(value)) return "0.00%";
    return (Number(value) * 100).toFixed(2) + "%";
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
    const params = {
      n0: readNumber(n0Input, "N0"),
      m0: readNumber(m0Input, "M0"),
      d0: readNumber(d0Input, "D0"),
      a: readNumber(aInput, "a influencia"),
      b: readNumber(bInput, "b retorno"),
      c: readNumber(cInput, "c diálogo"),
      k: readNumber(kInput, "k reacción"),
      r: readNumber(rInput, "r desgaste"),
      days: readNumber(daysInput, "días"),
      h: readNumber(hInput, "paso h"),
      criticalM: readNumber(criticalMInput, "umbral crítico M")
    };

    if (params.n0 < 0 || params.m0 < 0 || params.d0 < 0) {
      throw new Error("N0, M0 y D0 no pueden ser negativos.");
    }

    if (params.a < 0 || params.b < 0 || params.c < 0 || params.k < 0 || params.r < 0) {
      throw new Error("Las tasas no pueden ser negativas.");
    }

    if (params.days <= 0) {
      throw new Error("Los días deben ser mayores que cero.");
    }

    if (params.h <= 0) {
      throw new Error("El paso h debe ser mayor que cero.");
    }

    if (params.criticalM <= 0) {
      throw new Error("El umbral crítico debe ser mayor que cero.");
    }

    return params;
  }

  function cloneParams(p) {
    return {
      n0: p.n0,
      m0: p.m0,
      d0: p.d0,
      a: p.a,
      b: p.b,
      c: p.c,
      k: p.k,
      r: p.r,
      days: p.days,
      h: p.h,
      criticalM: p.criticalM
    };
  }

  function derivatives(state, p) {
    const N = state.N;
    const M = state.M;
    const D = state.D;

    return {
      dN: -p.a * N * M + p.b * D,
      dM: p.a * N * M - p.c * M * D,
      dD: p.k * M - p.r * D
    };
  }

  function cleanState(state) {
    return {
      N: Math.max(0, state.N),
      M: Math.max(0, state.M),
      D: Math.max(0, state.D)
    };
  }

  function eulerStep(state, h, p) {
    const d = derivatives(state, p);

    return cleanState({
      N: state.N + h * d.dN,
      M: state.M + h * d.dM,
      D: state.D + h * d.dD
    });
  }

  function heunStep(state, h, p) {
    const k1 = derivatives(state, p);

    const predictor = cleanState({
      N: state.N + h * k1.dN,
      M: state.M + h * k1.dM,
      D: state.D + h * k1.dD
    });

    const k2 = derivatives(predictor, p);

    return cleanState({
      N: state.N + (h / 2) * (k1.dN + k2.dN),
      M: state.M + (h / 2) * (k1.dM + k2.dM),
      D: state.D + (h / 2) * (k1.dD + k2.dD)
    });
  }

  function addScaled(state, deriv, scale) {
    return cleanState({
      N: state.N + scale * deriv.dN,
      M: state.M + scale * deriv.dM,
      D: state.D + scale * deriv.dD
    });
  }

  function rk4Step(state, h, p) {
    const k1 = derivatives(state, p);
    const k2 = derivatives(addScaled(state, k1, h / 2), p);
    const k3 = derivatives(addScaled(state, k2, h / 2), p);
    const k4 = derivatives(addScaled(state, k3, h), p);

    return cleanState({
      N: state.N + (h / 6) * (k1.dN + 2 * k2.dN + 2 * k3.dN + k4.dN),
      M: state.M + (h / 6) * (k1.dM + 2 * k2.dM + 2 * k3.dM + k4.dM),
      D: state.D + (h / 6) * (k1.dD + 2 * k2.dD + 2 * k3.dD + k4.dD)
    });
  }

  function step(method, state, h, p) {
    if (method === "euler") return eulerStep(state, h, p);
    if (method === "heun") return heunStep(state, h, p);
    if (method === "rk4") return rk4Step(state, h, p);

    throw new Error("Método no reconocido.");
  }

  function simulate(method, p) {
    const rows = [];

    let t = 0;
    let i = 0;

    let state = cleanState({
      N: p.n0,
      M: p.m0,
      D: p.d0
    });

    let peakM = state.M;
    let peakTime = 0;
    let criticalTime = null;

    while (t <= p.days + 1e-12) {
      rows.push({
        i: i,
        t: t,
        N: state.N,
        M: state.M,
        D: state.D
      });

      if (state.M > peakM) {
        peakM = state.M;
        peakTime = t;
      }

      if (criticalTime === null && state.M >= p.criticalM) {
        criticalTime = t;
      }

      if (t >= p.days) {
        break;
      }

      const hStep = Math.min(p.h, p.days - t);
      state = step(method, state, hStep, p);

      t = Number((t + hStep).toFixed(12));
      i++;

      if (i > 30000) {
        throw new Error("Demasiadas iteraciones. Aumenta el paso h o reduce los días.");
      }
    }

    return {
      method: method,
      rows: rows,
      initial: rows[0],
      final: rows[rows.length - 1],
      peakM: peakM,
      peakTime: peakTime,
      criticalTime: criticalTime
    };
  }

  function simulateAll(p) {
    return {
      euler: simulate("euler", p),
      heun: simulate("heun", p),
      rk4: simulate("rk4", p)
    };
  }

  function classify(result, p) {
    if (result.final.M >= p.criticalM || result.peakM >= p.criticalM) {
      return {
        label: "Riesgo de masificación",
        badge: "badge-soft-red",
        text: "M(t) alcanza o supera el umbral crítico."
      };
    }

    if (result.final.M < result.initial.M) {
      return {
        label: "Tendencia a estabilizarse",
        badge: "badge-soft-green",
        text: "Los manifestantes disminuyen y quedan bajo el umbral crítico."
      };
    }

    return {
      label: "Estabilidad moderada",
      badge: "badge-soft-orange",
      text: "El conflicto no se masifica, pero M(t) aún muestra presión social."
    };
  }

  function renderResult(main, p) {
    const info = classify(main, p);
    const changeM = main.final.M - main.initial.M;

    let html = "";

    html += "<div class='row g-3 mb-3'>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge " + info.badge + " mb-2'>" + info.label + "</span>";
    html += "<h3 class='h6 mb-1'>M final: " + pct(main.final.M) + "</h3>";
    html += "<p class='small-muted mb-0'>" + info.text + "</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-orange mb-2'>Pico de M</span>";
    html += "<h3 class='h6 mb-1'>" + pct(main.peakM) + "</h3>";
    html += "<p class='small-muted mb-0'>Día " + fmt(main.peakTime) + ".</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-blue mb-2'>Método</span>";
    html += "<h3 class='h6 mb-1'>" + methodNames[main.method] + "</h3>";
    html += "<p class='small-muted mb-0'>" + main.rows.length + " valores calculados.</p>";
    html += "</div>";
    html += "</div>";

    html += "</div>";

    if (main.criticalTime !== null) {
      html += "<div class='alert alert-warning'>";
      html += "M(t) alcanza el umbral crítico aproximadamente en el día <strong>" + fmt(main.criticalTime) + "</strong>.";
      html += "</div>";
    } else {
      html += "<div class='alert alert-success'>";
      html += "M(t) no alcanza el umbral crítico durante el periodo simulado.";
      html += "</div>";
    }

    html += "<p>";
    html += "M(0) = <strong>" + pct(main.initial.M) + "</strong>. ";
    html += "M final = <strong>" + pct(main.final.M) + "</strong>. ";
    html += "Cambio aproximado = <strong>" + pct(changeM) + "</strong>.";
    html += "</p>";

    resultBox.innerHTML = html;
  }

  function sampledRows(rows, limit) {
    if (rows.length <= limit) return rows;

    const stepSize = Math.ceil(rows.length / limit);
    const sampled = [];

    for (let i = 0; i < rows.length; i += stepSize) {
      sampled.push(rows[i]);
    }

    const last = rows[rows.length - 1];

    if (sampled[sampled.length - 1] !== last) {
      sampled.push(last);
    }

    return sampled;
  }

  function renderValuesTable(main, p) {
    const rows = sampledRows(main.rows, 180);

    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>i</th><th>Día</th><th>N(t)</th><th>M(t)</th><th>D(t)</th><th>Interpretación</th></tr>";
    html += "</thead><tbody>";

    rows.forEach(function (row) {
      let interpretation = "Evolución normal";

      if (row.M >= p.criticalM) {
        interpretation = "M supera el umbral crítico";
      } else if (row.D > row.M) {
        interpretation = "Mediación fuerte";
      } else if (row.M > row.N) {
        interpretation = "Movilización dominante";
      }

      html += "<tr>";
      html += "<td>" + row.i + "</td>";
      html += "<td>" + fmt(row.t) + "</td>";
      html += "<td>" + pct(row.N) + "</td>";
      html += "<td>" + pct(row.M) + "</td>";
      html += "<td>" + pct(row.D) + "</td>";
      html += "<td>" + interpretation + "</td>";
      html += "</tr>";
    });

    html += "</tbody>";

    valuesTable.innerHTML = html;
  }

  function renderCompareTable(results) {
    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>Método</th><th>N final</th><th>M final</th><th>D final</th><th>Pico M</th><th>Día crítico</th></tr>";
    html += "</thead><tbody>";

    ["euler", "heun", "rk4"].forEach(function (method) {
      const r = results[method];

      html += "<tr>";
      html += "<td><strong>" + methodNames[method] + "</strong></td>";
      html += "<td>" + pct(r.final.N) + "</td>";
      html += "<td>" + pct(r.final.M) + "</td>";
      html += "<td>" + pct(r.final.D) + "</td>";
      html += "<td>" + pct(r.peakM) + "</td>";
      html += "<td>" + (r.criticalTime === null ? "No alcanza" : fmt(r.criticalTime)) + "</td>";
      html += "</tr>";
    });

    html += "</tbody>";

    compareTable.innerHTML = html;
  }

  function renderQuestions(main, p) {
    const info = classify(main, p);
    const changeM = main.final.M - main.initial.M;

    const betterDialogue = cloneParams(p);
    betterDialogue.c = p.c * 1.5;
    const betterResult = simulate("rk4", betterDialogue);

    const noMediators = cloneParams(p);
    noMediators.d0 = 0;
    noMediators.c = 0;
    noMediators.k = 0;
    const noMediatorResult = simulate("rk4", noMediators);

    answerStability.innerHTML =
      "<p><span class='badge " + info.badge + "'>" + info.label + "</span></p>" +
      "<p>" + info.text + "</p>" +
      "<p class='mb-0'>M final: <strong>" + pct(main.final.M) + "</strong>. Umbral crítico: <strong>" + pct(p.criticalM) + "</strong>.</p>";

    if (changeM > 0) {
      answerManifestants.innerHTML =
        "<p><span class='badge badge-soft-red'>M(t) aumenta</span></p>" +
        "<p>Los manifestantes pasan de <strong>" + pct(main.initial.M) + "</strong> a <strong>" + pct(main.final.M) + "</strong>.</p>" +
        "<p class='mb-0'>La influencia social supera el efecto del diálogo y retorno.</p>";
    } else {
      answerManifestants.innerHTML =
        "<p><span class='badge badge-soft-green'>M(t) disminuye</span></p>" +
        "<p>Los manifestantes pasan de <strong>" + pct(main.initial.M) + "</strong> a <strong>" + pct(main.final.M) + "</strong>.</p>" +
        "<p class='mb-0'>El diálogo, retorno o desgaste ayudan a reducir el conflicto.</p>";
    }

    answerDialogue.innerHTML =
      "<p>Si la tasa de diálogo mejora en un 50%, se obtiene:</p>" +
      "<ul>" +
      "<li>M final actual: <strong>" + pct(main.final.M) + "</strong>.</li>" +
      "<li>M final con más diálogo: <strong>" + pct(betterResult.final.M) + "</strong>.</li>" +
      "<li>Pico actual de M: <strong>" + pct(main.peakM) + "</strong>.</li>" +
      "<li>Pico con más diálogo: <strong>" + pct(betterResult.peakM) + "</strong>.</li>" +
      "</ul>" +
      "<p class='mb-0'>Mayor diálogo reduce la movilización si logra aumentar la salida de M(t).</p>";

    answerNoMediators.innerHTML =
      "<p>Sin mediadores se simula D(0)=0, c=0 y k=0.</p>" +
      "<ul>" +
      "<li>M final con mediadores: <strong>" + pct(main.final.M) + "</strong>.</li>" +
      "<li>M final sin mediadores: <strong>" + pct(noMediatorResult.final.M) + "</strong>.</li>" +
      "<li>Pico sin mediadores: <strong>" + pct(noMediatorResult.peakM) + "</strong>.</li>" +
      "</ul>" +
      "<p class='mb-0'>Sin mediadores desaparece una fuerza de reducción del conflicto.</p>";

    answerMassification.innerHTML =
      "<p>El conflicto se masifica cuando aumentan los factores que elevan M(t):</p>" +
      "<ul class='mb-0'>" +
      "<li><strong>a alto:</strong> aumenta la influencia del descontento.</li>" +
      "<li><strong>c bajo:</strong> reduce la efectividad del diálogo.</li>" +
      "<li><strong>k bajo:</strong> hay poca reacción institucional.</li>" +
      "<li><strong>r alto:</strong> los mediadores se desgastan rápido.</li>" +
      "<li><strong>M₀ alto:</strong> el conflicto inicia con mucha población activa.</li>" +
      "</ul>";
  }

  function renderAlgorithm(main, comparison) {
    let html = "";

    if (comparison) {
      html += "<p><strong>Modo:</strong> comparación de Euler, Heun y RK4.</p>";
    } else {
      html += "<p><strong>Método seleccionado:</strong> " + methodNames[main.method] + ".</p>";
    }

    if (main.method === "euler") {
      html += "<p>Euler usa la pendiente inicial del intervalo. Es simple, pero puede acumular más error.</p>";
    }

    if (main.method === "heun") {
      html += "<p>Heun realiza una predicción y luego corrige usando un promedio de pendientes.</p>";
    }

    if (main.method === "rk4") {
      html += "<p>RK4 calcula cuatro pendientes por intervalo. Es el método más estable y preciso de los tres.</p>";
    }

    html += "<div class='formula-box mb-3'>";
    html += "N' = -aNM + bD<br>M' = aNM - cMD<br>D' = kM - rD";
    html += "</div>";

    html += "<p>";
    html += "<strong>a:</strong> influencia social, ";
    html += "<strong>b:</strong> retorno a neutralidad, ";
    html += "<strong>c:</strong> efectividad del diálogo, ";
    html += "<strong>k:</strong> reacción institucional, ";
    html += "<strong>r:</strong> desgaste de mediadores.";
    html += "</p>";

    html += "<div class='alert alert-info mb-0'>";
    html += "Conclusión: si M(t) baja o queda bajo el umbral, el conflicto tiende a estabilizarse. Si M(t) supera el umbral, existe riesgo de masificación.";
    html += "</div>";

    algorithmText.innerHTML = html;
  }

  function renderChart(main, allResults, comparison, p) {
    if (typeof Chart === "undefined") {
      return;
    }

    if (socialChart) {
      socialChart.destroy();
    }

    const datasets = [];

    if (comparison) {
      datasets.push({
        label: "M(t) Euler",
        data: allResults.euler.rows.map(function (row) {
          return { x: row.t, y: row.M };
        }),
        borderColor: "#ef4444",
        backgroundColor: "#ef4444",
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.25
      });

      datasets.push({
        label: "M(t) Heun",
        data: allResults.heun.rows.map(function (row) {
          return { x: row.t, y: row.M };
        }),
        borderColor: "#f59e0b",
        backgroundColor: "#f59e0b",
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.25
      });

      datasets.push({
        label: "M(t) RK4",
        data: allResults.rk4.rows.map(function (row) {
          return { x: row.t, y: row.M };
        }),
        borderColor: "#2563eb",
        backgroundColor: "#2563eb",
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.25
      });
    } else {
      datasets.push({
        label: "N(t) neutrales",
        data: main.rows.map(function (row) {
          return { x: row.t, y: row.N };
        }),
        borderColor: "#2563eb",
        backgroundColor: "#2563eb",
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.25
      });

      datasets.push({
        label: "M(t) manifestantes",
        data: main.rows.map(function (row) {
          return { x: row.t, y: row.M };
        }),
        borderColor: "#ef4444",
        backgroundColor: "#ef4444",
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.25
      });

      datasets.push({
        label: "D(t) mediadores",
        data: main.rows.map(function (row) {
          return { x: row.t, y: row.D };
        }),
        borderColor: "#22c55e",
        backgroundColor: "#22c55e",
        borderWidth: 3,
        pointRadius: 0,
        tension: 0.25
      });
    }

    datasets.push({
      label: "Umbral crítico M",
      data: [
        { x: 0, y: p.criticalM },
        { x: p.days, y: p.criticalM }
      ],
      borderColor: "#64748b",
      backgroundColor: "#64748b",
      borderDash: [8, 6],
      borderWidth: 2,
      pointRadius: 0
    });

    socialChart = new Chart(chartCanvas, {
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
          legend: {
            position: "bottom"
          },
          tooltip: {
            callbacks: {
              label: function (context) {
                return context.dataset.label + ": día " + fmt(context.parsed.x) + ", " + pct(context.parsed.y);
              }
            }
          }
        },
        scales: {
          x: {
            type: "linear",
            title: {
              display: true,
              text: "Tiempo"
            }
          },
          y: {
            beginAtZero: true,
            title: {
              display: true,
              text: "Proporción / intensidad"
            }
          }
        }
      }
    });
  }

  function runSimulation(comparison) {
    try {
      clearMessage();

      const p = readParams();
      const allResults = simulateAll(p);
      const selectedMethod = methodSelect.value;
      const main = comparison ? allResults.rk4 : allResults[selectedMethod];

      renderResult(main, p);
      renderValuesTable(main, p);
      renderCompareTable(allResults);
      renderQuestions(main, p);
      renderAlgorithm(main, comparison);
      renderChart(main, allResults, comparison, p);

      const info = classify(main, p);

      if (info.label === "Riesgo de masificación") {
        showMessage("Simulación realizada. Atención: existe riesgo de masificación del conflicto.", "warning");
      } else {
        showMessage("Simulación realizada correctamente. Revisa la estabilidad y la evolución de M(t).", "success");
      }

    } catch (error) {
      resultBox.innerHTML =
        "<div class='alert alert-danger mb-0'>No se pudo simular la dinámica social. " + error.message + "</div>";

      valuesTable.innerHTML = "";
      compareTable.innerHTML = "";
      showMessage(error.message, "danger");

      if (socialChart) {
        socialChart.destroy();
        socialChart = null;
      }
    }
  }

  function loadExample() {
    methodSelect.value = "rk4";
    n0Input.value = 0.72;
    m0Input.value = 0.18;
    d0Input.value = 0.10;
    aInput.value = 0.65;
    bInput.value = 0.08;
    cInput.value = 0.55;
    kInput.value = 0.22;
    rInput.value = 0.18;
    daysInput.value = 30;
    hInput.value = 0.5;
    criticalMInput.value = 0.45;

    runSimulation(false);
  }

  simulateBtn.addEventListener("click", function () {
    runSimulation(false);
  });

  compareBtn.addEventListener("click", function () {
    runSimulation(true);
  });

  loadExampleBtn.addEventListener("click", loadExample);

  methodSelect.addEventListener("change", function () {
    runSimulation(false);
  });

  loadExample();
});