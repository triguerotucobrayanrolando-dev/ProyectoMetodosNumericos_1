"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const thresholdType = document.getElementById("thresholdType");
  const methodSelect = document.getElementById("method");
  const funcInput = document.getElementById("func");
  const aInput = document.getElementById("a");
  const bInput = document.getElementById("b");
  const x0Input = document.getElementById("x0");
  const x1Input = document.getElementById("x1");
  const tolInput = document.getElementById("tol");
  const maxIterInput = document.getElementById("maxIter");
  const loadExampleBtn = document.getElementById("loadExample");
  const solveBtn = document.getElementById("solveBtn");

  const messageBox = document.getElementById("message");
  const resultBox = document.getElementById("result");
  const compareTable = document.getElementById("compareTable");
  const iterTable = document.getElementById("iterTable");
  const algorithmText = document.getElementById("algorithmText");
  const chartCanvas = document.getElementById("thresholdChart");

  const answerMeaning = document.getElementById("answerMeaning");
  const answerSpeed = document.getElementById("answerSpeed");
  const answerRobustness = document.getElementById("answerRobustness");
  const answerSensitivity = document.getElementById("answerSensitivity");
  const answerOrder = document.getElementById("answerOrder");

  let thresholdChart = null;

  const methodNames = {
    bisection: "Bisección",
    newton: "Newton-Raphson",
    secant: "Secante",
    compare: "Comparación de métodos"
  };

  const examples = {
    costo: {
      label: "Costo acumulado supera ingreso familiar",
      func: "20*x + 0.45*x^2 - 900",
      a: 0,
      b: 30,
      x0: 15,
      x1: 25,
      interpretation: "El valor de x representa el día aproximado en que el costo acumulado alcanza o supera el ingreso familiar."
    },
    reposicion: {
      label: "Reposición crítica iguala consumo",
      func: "x^2 - 1600*x + 560000",
      a: 400,
      b: 700,
      x0: 500,
      x1: 650,
      interpretation: "El valor de x representa una tasa crítica de reposición. En ese punto la llegada de carburante se equilibra con el consumo."
    },
    opinion: {
      label: "Umbral de opinión social",
      func: "x*(1-x)*(x-0.42)",
      a: 0.1,
      b: 0.8,
      x0: 0.3,
      x1: 0.6,
      interpretation: "El valor de x representa la proporción crítica de personas influenciadas. Al superar ese umbral, el rumor puede pasar a masificación."
    },
    custom: {
      label: "Función personalizada",
      func: "x^2 - 4",
      a: 0,
      b: 5,
      x0: 1,
      x1: 4,
      interpretation: "La raíz representa el punto donde la función personalizada cambia de signo o alcanza equilibrio."
    }
  };

  function fmt(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(6);
  }

  function fmtShort(value) {
    if (!Number.isFinite(value)) return "No definido";
    return Number(value).toFixed(4);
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
    const expr = funcInput.value.trim();
    const a = readNumber(aInput, "a");
    const b = readNumber(bInput, "b");
    const x0 = readNumber(x0Input, "x0");
    const x1 = readNumber(x1Input, "x1");
    const tol = readNumber(tolInput, "tolerancia");
    const maxIter = Math.floor(readNumber(maxIterInput, "máximo de iteraciones"));

    if (!expr) {
      throw new Error("Debes ingresar una función f(x).");
    }

    if (a === b) {
      throw new Error("El intervalo no puede tener a y b iguales.");
    }

    if (tol <= 0) {
      throw new Error("La tolerancia debe ser mayor que cero.");
    }

    if (maxIter < 1) {
      throw new Error("El máximo de iteraciones debe ser al menos 1.");
    }

    return {
      expr: expr,
      a: Math.min(a, b),
      b: Math.max(a, b),
      x0: x0,
      x1: x1,
      tol: tol,
      maxIter: maxIter
    };
  }

  function compileFunction(expr) {
    let jsExpr = expr;

    jsExpr = jsExpr.replace(/\^/g, "**");
    jsExpr = jsExpr.replace(/\bsin\b/g, "Math.sin");
    jsExpr = jsExpr.replace(/\bcos\b/g, "Math.cos");
    jsExpr = jsExpr.replace(/\btan\b/g, "Math.tan");
    jsExpr = jsExpr.replace(/\bsqrt\b/g, "Math.sqrt");
    jsExpr = jsExpr.replace(/\blog\b/g, "Math.log");
    jsExpr = jsExpr.replace(/\bexp\b/g, "Math.exp");
    jsExpr = jsExpr.replace(/\babs\b/g, "Math.abs");
    jsExpr = jsExpr.replace(/\bpi\b/gi, "Math.PI");

    const fn = new Function("x", "return (" + jsExpr + ");");

    return function (x) {
      const y = Number(fn(x));

      if (!Number.isFinite(y)) {
        throw new Error("La función produjo un valor no válido en x = " + fmtShort(x) + ".");
      }

      return y;
    };
  }

  function derivative(f, x) {
    const h = 1e-5 * Math.max(1, Math.abs(x));
    return (f(x + h) - f(x - h)) / (2 * h);
  }

  function bisection(f, a, b, tol, maxIter) {
    let fa = f(a);
    let fb = f(b);

    if (Math.abs(fa) < tol) {
      return {
        method: "bisection",
        root: a,
        fx: fa,
        iterations: [{ k: 0, x: a, fx: fa, error: 0 }],
        converged: true,
        message: "La raíz se encontró en el extremo a."
      };
    }

    if (Math.abs(fb) < tol) {
      return {
        method: "bisection",
        root: b,
        fx: fb,
        iterations: [{ k: 0, x: b, fx: fb, error: 0 }],
        converged: true,
        message: "La raíz se encontró en el extremo b."
      };
    }

    if (fa * fb > 0) {
      throw new Error("Bisección necesita que f(a) y f(b) tengan signos opuestos.");
    }

    const iterations = [];
    let c = a;
    let fc = fa;
    let error = Math.abs(b - a);

    for (let k = 1; k <= maxIter; k++) {
      c = (a + b) / 2;
      fc = f(c);
      error = Math.abs(b - a) / 2;

      iterations.push({
        k: k,
        x: c,
        fx: fc,
        error: error
      });

      if (Math.abs(fc) < tol || error < tol) {
        return {
          method: "bisection",
          root: c,
          fx: fc,
          iterations: iterations,
          converged: true,
          message: "Bisección convergió en " + k + " iteraciones."
        };
      }

      if (fa * fc < 0) {
        b = c;
        fb = fc;
      } else {
        a = c;
        fa = fc;
      }
    }

    return {
      method: "bisection",
      root: c,
      fx: fc,
      iterations: iterations,
      converged: false,
      message: "Bisección llegó al máximo de iteraciones."
    };
  }

  function newton(f, x0, tol, maxIter) {
    const iterations = [];
    let x = x0;

    for (let k = 1; k <= maxIter; k++) {
      const fx = f(x);
      const dfx = derivative(f, x);

      if (Math.abs(dfx) < 1e-14) {
        throw new Error("Newton se detuvo porque la derivada es demasiado pequeña.");
      }

      const next = x - fx / dfx;
      const error = Math.abs(next - x);

      iterations.push({
        k: k,
        x: next,
        fx: f(next),
        error: error
      });

      if (!Number.isFinite(next)) {
        throw new Error("Newton produjo un valor no válido.");
      }

      if (Math.abs(f(next)) < tol || error < tol) {
        return {
          method: "newton",
          root: next,
          fx: f(next),
          iterations: iterations,
          converged: true,
          message: "Newton-Raphson convergió en " + k + " iteraciones."
        };
      }

      x = next;
    }

    return {
      method: "newton",
      root: x,
      fx: f(x),
      iterations: iterations,
      converged: false,
      message: "Newton-Raphson llegó al máximo de iteraciones."
    };
  }

  function secant(f, x0, x1, tol, maxIter) {
    const iterations = [];
    let prev = x0;
    let curr = x1;

    for (let k = 1; k <= maxIter; k++) {
      const fPrev = f(prev);
      const fCurr = f(curr);
      const denominator = fCurr - fPrev;

      if (Math.abs(denominator) < 1e-14) {
        throw new Error("Secante se detuvo porque f(x1)-f(x0) es demasiado pequeño.");
      }

      const next = curr - fCurr * (curr - prev) / denominator;
      const error = Math.abs(next - curr);

      iterations.push({
        k: k,
        x: next,
        fx: f(next),
        error: error
      });

      if (!Number.isFinite(next)) {
        throw new Error("Secante produjo un valor no válido.");
      }

      if (Math.abs(f(next)) < tol || error < tol) {
        return {
          method: "secant",
          root: next,
          fx: f(next),
          iterations: iterations,
          converged: true,
          message: "Secante convergió en " + k + " iteraciones."
        };
      }

      prev = curr;
      curr = next;
    }

    return {
      method: "secant",
      root: curr,
      fx: f(curr),
      iterations: iterations,
      converged: false,
      message: "Secante llegó al máximo de iteraciones."
    };
  }

  function safeRun(method, f, params) {
    try {
      let result = null;

      if (method === "bisection") {
        result = bisection(f, params.a, params.b, params.tol, params.maxIter);
      }

      if (method === "newton") {
        result = newton(f, params.x0, params.tol, params.maxIter);
      }

      if (method === "secant") {
        result = secant(f, params.x0, params.x1, params.tol, params.maxIter);
      }

      return {
        ok: true,
        result: result,
        error: null
      };
    } catch (error) {
      return {
        ok: false,
        result: null,
        error: error.message
      };
    }
  }

  function runAll(f, params) {
    return {
      bisection: safeRun("bisection", f, params),
      newton: safeRun("newton", f, params),
      secant: safeRun("secant", f, params)
    };
  }

  function selectMainResult(results, selected) {
    if (selected !== "compare") {
      if (!results[selected].ok) {
        throw new Error(results[selected].error);
      }

      return results[selected].result;
    }

    const candidates = ["newton", "secant", "bisection"]
      .map(function (key) {
        return results[key];
      })
      .filter(function (item) {
        return item.ok && item.result && item.result.converged;
      });

    if (candidates.length === 0) {
      throw new Error("Ningún método logró converger con los datos actuales.");
    }

    candidates.sort(function (a, b) {
      return a.result.iterations.length - b.result.iterations.length;
    });

    return candidates[0].result;
  }

  function estimateOrder(iterations) {
    if (!iterations || iterations.length < 4) {
      return null;
    }

    const errors = iterations
      .map(function (row) {
        return Math.abs(row.error);
      })
      .filter(function (e) {
        return Number.isFinite(e) && e > 1e-14;
      });

    if (errors.length < 4) {
      return null;
    }

    const e1 = errors[errors.length - 3];
    const e2 = errors[errors.length - 2];
    const e3 = errors[errors.length - 1];

    const numerator = Math.log(e3 / e2);
    const denominator = Math.log(e2 / e1);

    if (!Number.isFinite(numerator) || !Number.isFinite(denominator) || Math.abs(denominator) < 1e-12) {
      return null;
    }

    const p = numerator / denominator;

    if (!Number.isFinite(p) || p <= 0 || p > 5) {
      return null;
    }

    return p;
  }

  function sensitivityTest(f, params) {
    const p2 = {
      expr: params.expr,
      a: params.a,
      b: params.b,
      x0: params.x0 + 0.5,
      x1: params.x1 + 0.5,
      tol: params.tol,
      maxIter: params.maxIter
    };

    const r1 = safeRun("newton", f, params);
    const r2 = safeRun("newton", f, p2);

    if (!r1.ok || !r2.ok) {
      return null;
    }

    return {
      baseRoot: r1.result.root,
      changedRoot: r2.result.root,
      difference: Math.abs(r2.result.root - r1.result.root)
    };
  }

  function interpretationForRoot(root) {
    const type = thresholdType.value;
    const ex = examples[type] || examples.custom;

    if (type === "costo") {
      return "El umbral indica que alrededor de x = " + fmtShort(root) + " días el costo acumulado alcanza el ingreso familiar. Después de ese punto, la familia entra en zona crítica de gasto.";
    }

    if (type === "reposicion") {
      return "El umbral indica que con una tasa cercana a x = " + fmtShort(root) + " unidades de reposición se iguala el consumo. Por debajo de ese punto, la reserva tiende a agotarse.";
    }

    if (type === "opinion") {
      return "El umbral indica que cuando aproximadamente x = " + fmtShort(root) + " de la población es influenciada, el rumor puede cambiar de estable a masivo.";
    }

    return ex.interpretation + " Raíz aproximada: x = " + fmtShort(root) + ".";
  }

  function renderResult(main, results, params) {
    const order = estimateOrder(main.iterations);
    const type = thresholdType.value;
    const ex = examples[type] || examples.custom;

    let html = "";

    html += "<div class='row g-3 mb-3'>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-blue mb-2'>Raíz encontrada</span>";
    html += "<h3 class='h5 mb-1'>x = " + fmtShort(main.root) + "</h3>";
    html += "<p class='small-muted mb-0'>" + ex.label + ".</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge " + (main.converged ? "badge-soft-green" : "badge-soft-orange") + " mb-2'>Estado</span>";
    html += "<h3 class='h6 mb-1'>" + (main.converged ? "Convergió" : "No terminó") + "</h3>";
    html += "<p class='small-muted mb-0'>" + main.iterations.length + " iteraciones.</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-orange mb-2'>Orden estimado</span>";
    html += "<h3 class='h6 mb-1'>" + (order ? fmtShort(order) : "No estimado") + "</h3>";
    html += "<p class='small-muted mb-0'>Calculado desde errores sucesivos.</p>";
    html += "</div>";
    html += "</div>";

    html += "</div>";

    html += "<div class='alert alert-info'>";
    html += main.message;
    html += "</div>";

    html += "<p>";
    html += "<strong>f(raíz):</strong> " + fmt(main.fx) + ". ";
    html += interpretationForRoot(main.root);
    html += "</p>";

    if (!main.converged) {
      html += "<div class='alert alert-warning mb-0'>";
      html += "El método no alcanzó la tolerancia. Prueba cambiar intervalo, puntos iniciales o método.";
      html += "</div>";
    }

    resultBox.innerHTML = html;
  }

  function renderCompareTable(results) {
    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>Método</th><th>Raíz</th><th>f(raíz)</th><th>Iteraciones</th><th>Orden estimado</th><th>Estado</th></tr>";
    html += "</thead><tbody>";

    ["bisection", "newton", "secant"].forEach(function (key) {
      html += "<tr>";
      html += "<td><strong>" + methodNames[key] + "</strong></td>";

      if (results[key].ok) {
        const r = results[key].result;
        const order = estimateOrder(r.iterations);

        html += "<td>" + fmtShort(r.root) + "</td>";
        html += "<td>" + fmt(r.fx) + "</td>";
        html += "<td>" + r.iterations.length + "</td>";
        html += "<td>" + (order ? fmtShort(order) : "No estimado") + "</td>";
        html += "<td>" + (r.converged ? "Convergió" : "No alcanzó tolerancia") + "</td>";
      } else {
        html += "<td colspan='5' class='text-danger'>" + results[key].error + "</td>";
      }

      html += "</tr>";
    });

    html += "</tbody>";

    compareTable.innerHTML = html;
  }

  function renderIterations(main) {
    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>Iteración</th><th>x</th><th>f(x)</th><th>Error</th></tr>";
    html += "</thead><tbody>";

    main.iterations.forEach(function (row) {
      html += "<tr>";
      html += "<td>" + row.k + "</td>";
      html += "<td>" + fmt(row.x) + "</td>";
      html += "<td>" + fmt(row.fx) + "</td>";
      html += "<td>" + (Number.isFinite(row.error) ? Number(row.error).toExponential(4) : "0") + "</td>";
      html += "</tr>";
    });

    html += "</tbody>";

    iterTable.innerHTML = html;
  }

  function renderQuestions(main, results, params, f) {
    const sensitivity = sensitivityTest(f, params);
    const order = estimateOrder(main.iterations);

    answerMeaning.innerHTML =
      "<p>El umbral crítico encontrado es:</p>" +
      "<p class='h5'><strong>x = " + fmtShort(main.root) + "</strong></p>" +
      "<p class='mb-0'>" + interpretationForRoot(main.root) + "</p>";

    const successful = [];

    ["bisection", "newton", "secant"].forEach(function (key) {
      if (results[key].ok && results[key].result.converged) {
        successful.push({
          key: key,
          iterations: results[key].result.iterations.length
        });
      }
    });

    successful.sort(function (a, b) {
      return a.iterations - b.iterations;
    });

    if (successful.length > 0) {
      answerSpeed.innerHTML =
        "<p>El método más rápido fue:</p>" +
        "<p class='h5'><strong>" + methodNames[successful[0].key] + "</strong>, con " + successful[0].iterations + " iteraciones.</p>" +
        "<p class='mb-0'>Newton suele ser rápido si el punto inicial es bueno; Bisección suele ser más lenta pero más segura.</p>";
    } else {
      answerSpeed.innerHTML = "<p class='mb-0'>Ningún método convergió con los datos actuales.</p>";
    }

    answerRobustness.innerHTML =
      "<p><span class='badge badge-soft-green'>Más robusto: Bisección</span></p>" +
      "<p>Bisección es más robusta porque solo necesita un intervalo donde la función cambie de signo.</p>" +
      "<p class='mb-0'>Newton y Secante pueden ser más rápidos, pero dependen más de los valores iniciales.</p>";

    if (sensitivity) {
      if (sensitivity.difference < params.tol * 10) {
        answerSensitivity.innerHTML =
          "<p><span class='badge badge-soft-green'>Baja sensibilidad</span></p>" +
          "<p class='mb-0'>Al cambiar x₀ ligeramente, la raíz casi no cambió. Diferencia aproximada: <strong>" + fmt(sensitivity.difference) + "</strong>.</p>";
      } else {
        answerSensitivity.innerHTML =
          "<p><span class='badge badge-soft-orange'>Sensibilidad visible</span></p>" +
          "<p>Raíz con x₀ original: <strong>" + fmtShort(sensitivity.baseRoot) + "</strong>.</p>" +
          "<p>Raíz con x₀ modificado: <strong>" + fmtShort(sensitivity.changedRoot) + "</strong>.</p>" +
          "<p class='mb-0'>Diferencia aproximada: <strong>" + fmt(sensitivity.difference) + "</strong>.</p>";
      }
    } else {
      answerSensitivity.innerHTML =
        "<p class='mb-0'>No se pudo evaluar sensibilidad con Newton. Esto puede ocurrir si la derivada es pequeña o si el punto inicial no es adecuado.</p>";
    }

    if (order) {
      answerOrder.innerHTML =
        "<p>El orden de convergencia estimado del método principal es:</p>" +
        "<p class='h5'><strong>p ≈ " + fmtShort(order) + "</strong></p>" +
        "<p class='mb-0'>Valores cercanos a 1 indican convergencia lineal; valores cercanos a 2 indican convergencia cuadrática.</p>";
    } else {
      answerOrder.innerHTML =
        "<p class='mb-0'>No hay suficientes errores útiles para estimar el orden de convergencia.</p>";
    }
  }

  function renderAlgorithm(main, params) {
    let html = "";

    html += "<p><strong>Método seleccionado:</strong> " + methodNames[methodSelect.value] + ".</p>";

    if (main.method === "bisection") {
      html += "<p>Bisección divide el intervalo a la mitad y conserva el subintervalo donde ocurre el cambio de signo.</p>";
    }

    if (main.method === "newton") {
      html += "<p>Newton-Raphson usa la pendiente de la función para saltar rápidamente hacia la raíz.</p>";
    }

    if (main.method === "secant") {
      html += "<p>Secante aproxima la pendiente usando dos puntos iniciales, sin calcular derivada exacta.</p>";
    }

    html += "<div class='formula-box mb-3'>f(x) = " + params.expr + "</div>";

    html += "<p>";
    html += "La raíz se interpreta como el punto donde el modelo cambia de estado: equilibrio, superación de ingreso o masificación social.";
    html += "</p>";

    html += "<div class='alert alert-info mb-0'>";
    html += "Entregable técnico: gráfico con raíz señalada, tabla de iteraciones, comparación de métodos y orden de convergencia estimado.";
    html += "</div>";

    algorithmText.innerHTML = html;
  }

  function renderChart(f, params, main) {
    if (typeof Chart === "undefined") {
      return;
    }

    if (thresholdChart) {
      thresholdChart.destroy();
    }

    const left = Math.min(params.a, params.b, params.x0, params.x1, main.root);
    const right = Math.max(params.a, params.b, params.x0, params.x1, main.root);
    const padding = Math.max((right - left) * 0.08, 1);
    const minX = left - padding;
    const maxX = right + padding;

    const curve = [];
    const zeroLine = [];
    const steps = 180;

    for (let i = 0; i <= steps; i++) {
      const x = minX + ((maxX - minX) * i) / steps;
      let y = null;

      try {
        y = f(x);

        if (Math.abs(y) > 1e8) {
          y = null;
        }
      } catch (error) {
        y = null;
      }

      if (y !== null && Number.isFinite(y)) {
        curve.push({ x: x, y: y });
      }

      zeroLine.push({ x: x, y: 0 });
    }

    thresholdChart = new Chart(chartCanvas, {
      type: "line",
      data: {
        datasets: [
          {
            label: "f(x)",
            data: curve,
            borderColor: "#2563eb",
            backgroundColor: "#2563eb",
            borderWidth: 3,
            pointRadius: 0,
            tension: 0.2
          },
          {
            label: "Eje f(x)=0",
            data: zeroLine,
            borderColor: "#64748b",
            backgroundColor: "#64748b",
            borderDash: [8, 6],
            borderWidth: 2,
            pointRadius: 0
          },
          {
            type: "scatter",
            label: "Raíz encontrada",
            data: [
              {
                x: main.root,
                y: 0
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
                return context.dataset.label + ": x = " + fmtShort(context.parsed.x) + ", y = " + fmtShort(context.parsed.y);
              }
            }
          }
        },
        scales: {
          x: {
            type: "linear",
            title: {
              display: true,
              text: "x"
            }
          },
          y: {
            title: {
              display: true,
              text: "f(x)"
            }
          }
        }
      }
    });
  }

  function setExample(type) {
    const ex = examples[type] || examples.custom;

    funcInput.value = ex.func;
    aInput.value = ex.a;
    bInput.value = ex.b;
    x0Input.value = ex.x0;
    x1Input.value = ex.x1;
  }

  function solveSystem() {
    try {
      clearMessage();

      const params = readParams();
      const f = compileFunction(params.expr);

      f(params.a);
      f(params.b);
      f(params.x0);
      f(params.x1);

      const results = runAll(f, params);
      const main = selectMainResult(results, methodSelect.value);

      renderResult(main, results, params);
      renderCompareTable(results);
      renderIterations(main);
      renderQuestions(main, results, params, f);
      renderAlgorithm(main, params);
      renderChart(f, params, main);

      if (main.converged) {
        showMessage("Cálculo realizado correctamente. Revisa la raíz, el gráfico y la comparación de métodos.", "success");
      } else {
        showMessage("El método terminó, pero no alcanzó la tolerancia. Revisa los datos iniciales.", "warning");
      }

    } catch (error) {
      resultBox.innerHTML =
        "<div class='alert alert-danger mb-0'>No se pudo calcular el umbral crítico. " + error.message + "</div>";

      compareTable.innerHTML = "";
      iterTable.innerHTML = "";
      showMessage(error.message, "danger");

      if (thresholdChart) {
        thresholdChart.destroy();
        thresholdChart = null;
      }
    }
  }

  thresholdType.addEventListener("change", function () {
    setExample(thresholdType.value);
    solveSystem();
  });

  methodSelect.addEventListener("change", solveSystem);

  loadExampleBtn.addEventListener("click", function () {
    setExample(thresholdType.value);
    solveSystem();
  });

  solveBtn.addEventListener("click", solveSystem);

  funcInput.addEventListener("input", function () {
    if (thresholdType.value !== "custom") {
      thresholdType.value = "custom";
    }

    clearMessage();
  });

  setExample("costo");
  solveSystem();
});