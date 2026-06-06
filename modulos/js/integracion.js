"use strict";

document.addEventListener("DOMContentLoaded", function () {
  const productSelect = document.getElementById("productSelect");
  const methodSelect = document.getElementById("method");
  const funcInput = document.getElementById("func");
  const aInput = document.getElementById("a");
  const bInput = document.getElementById("b");
  const nInput = document.getElementById("n");
  const dailyUnitsInput = document.getElementById("dailyUnits");
  const budgetInput = document.getElementById("budget");

  const loadExampleBtn = document.getElementById("loadExample");
  const integrateBtn = document.getElementById("integrateBtn");

  const messageBox = document.getElementById("message");
  const resultBox = document.getElementById("result");
  const compareTable = document.getElementById("compareTable");
  const valuesTable = document.getElementById("valuesTable");
  const algorithmText = document.getElementById("algorithmText");
  const chartCanvas = document.getElementById("intChart");

  const answerTotal = document.getElementById("answerTotal");
  const answerNoIncrease = document.getElementById("answerNoIncrease");
  const answerLoss = document.getElementById("answerLoss");
  const answerMethod = document.getElementById("answerMethod");
  const answerProduct = document.getElementById("answerProduct");

  let intChart = null;

  const products = {
    canasta: {
      name: "Canasta básica",
      func: "8 + 0.35*x + 0.02*x^2",
      budget: 700
    },
    papa: {
      name: "Papa",
      func: "8 + 0.28*x + 0.012*x^2",
      budget: 350
    },
    arroz: {
      name: "Arroz",
      func: "6 + 0.12*x + 0.004*x^2",
      budget: 260
    },
    aceite: {
      name: "Aceite",
      func: "12 + 0.18*x + 0.01*x^2",
      budget: 420
    },
    azucar: {
      name: "Azúcar",
      func: "5 + 0.10*x + 0.006*x^2",
      budget: 220
    }
  };

  const methodNames = {
    trap: "Regla del Trapecio Compuesta",
    simpson13: "Simpson 1/3 Compuesto",
    simpson38: "Simpson 3/8 Compuesto"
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

  function readNumber(input, label) {
    const value = Number(input.value);

    if (!Number.isFinite(value)) {
      throw new Error("El valor de " + label + " no es válido.");
    }

    return value;
  }

  function readParams() {
    const expr = funcInput.value.trim();
    const a = readNumber(aInput, "día inicial");
    const b = readNumber(bInput, "día final");
    const n = Math.floor(readNumber(nInput, "subintervalos"));
    const dailyUnits = readNumber(dailyUnitsInput, "compras por día");
    const budget = readNumber(budgetInput, "presupuesto mensual");

    if (!expr) {
      throw new Error("Debes ingresar una función de precio.");
    }

    if (b <= a) {
      throw new Error("El día final debe ser mayor que el día inicial.");
    }

    if (n < 1) {
      throw new Error("El número de subintervalos debe ser mayor o igual a 1.");
    }

    if (dailyUnits <= 0) {
      throw new Error("Las compras por día deben ser mayores que cero.");
    }

    if (budget < 0) {
      throw new Error("El presupuesto mensual no puede ser negativo.");
    }

    return {
      expr: expr,
      a: a,
      b: b,
      n: n,
      dailyUnits: dailyUnits,
      budget: budget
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
    jsExpr = jsExpr.replace(/\bpi\b/gi, "Math.PI");

    const fn = new Function("x", "return (" + jsExpr + ");");

    return function (x) {
      const y = Number(fn(x));

      if (!Number.isFinite(y)) {
        throw new Error("La función produjo un valor no válido en x = " + fmt(x) + ".");
      }

      return y;
    };
  }

  function adjustedN(method, n) {
    if (method === "trap") {
      return n;
    }

    if (method === "simpson13") {
      if (n % 2 === 0) return n;
      return n + 1;
    }

    if (method === "simpson38") {
      const r = n % 3;
      if (r === 0) return n;
      return n + (3 - r);
    }

    return n;
  }

  function generateValues(fn, a, b, n) {
    const h = (b - a) / n;
    const values = [];

    for (let i = 0; i <= n; i++) {
      const x = a + i * h;
      const y = fn(x);

      values.push({
        i: i,
        x: x,
        y: y
      });
    }

    return values;
  }

  function integrateTrap(values, h) {
    let sum = 0;

    for (let i = 0; i < values.length; i++) {
      if (i === 0 || i === values.length - 1) {
        sum += values[i].y / 2;
      } else {
        sum += values[i].y;
      }
    }

    return h * sum;
  }

  function integrateSimpson13(values, h) {
    const n = values.length - 1;
    let sum = values[0].y + values[n].y;

    for (let i = 1; i < n; i++) {
      if (i % 2 === 0) {
        sum += 2 * values[i].y;
      } else {
        sum += 4 * values[i].y;
      }
    }

    return (h / 3) * sum;
  }

  function integrateSimpson38(values, h) {
    const n = values.length - 1;
    let sum = values[0].y + values[n].y;

    for (let i = 1; i < n; i++) {
      if (i % 3 === 0) {
        sum += 2 * values[i].y;
      } else {
        sum += 3 * values[i].y;
      }
    }

    return (3 * h / 8) * sum;
  }

  function integrateMethod(fn, params, method) {
    const n = adjustedN(method, params.n);
    const h = (params.b - params.a) / n;
    const values = generateValues(fn, params.a, params.b, n);

    let area = 0;

    if (method === "trap") {
      area = integrateTrap(values, h);
    }

    if (method === "simpson13") {
      area = integrateSimpson13(values, h);
    }

    if (method === "simpson38") {
      area = integrateSimpson38(values, h);
    }

    return {
      method: method,
      nOriginal: params.n,
      n: n,
      h: h,
      values: values,
      area: area
    };
  }

  function calculateAll(fn, params) {
    return {
      trap: integrateMethod(fn, params, "trap"),
      simpson13: integrateMethod(fn, params, "simpson13"),
      simpson38: integrateMethod(fn, params, "simpson38")
    };
  }

  function baselineCost(fn, params) {
    const initialPrice = fn(params.a);
    const days = params.b - params.a;

    return {
      initialPrice: initialPrice,
      cost: initialPrice * days * params.dailyUnits
    };
  }

  function selectedProductName() {
    const key = productSelect.value;

    if (products[key]) {
      return products[key].name;
    }

    return "Función personalizada";
  }

  function selectedMainResult(results) {
    return results[methodSelect.value];
  }

  function compareMethods(results) {
    const reference = results.simpson13.area;
    const rows = [];

    rows.push({
      method: "trap",
      result: results.trap,
      diff: Math.abs(results.trap.area - reference)
    });

    rows.push({
      method: "simpson13",
      result: results.simpson13,
      diff: Math.abs(results.simpson13.area - reference)
    });

    rows.push({
      method: "simpson38",
      result: results.simpson38,
      diff: Math.abs(results.simpson38.area - reference)
    });

    rows.sort(function (a, b) {
      return a.diff - b.diff;
    });

    return rows;
  }

  function productImpact(params) {
    const rows = [];
    const keys = ["canasta", "papa", "arroz", "aceite", "azucar"];

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const product = products[key];
      const fn = compileFunction(product.func);
      const result = integrateMethod(fn, params, "simpson13");
      const base = baselineCost(fn, params);
      const total = result.area * params.dailyUnits;
      const extra = total - base.cost;
      const pct = extra / Math.max(base.cost, 1e-12) * 100;

      rows.push({
        name: product.name,
        total: total,
        base: base.cost,
        extra: extra,
        pct: pct
      });
    }

    rows.sort(function (a, b) {
      return b.extra - a.extra;
    });

    return rows;
  }

  function renderResult(params, main, base) {
    const totalCost = main.area * params.dailyUnits;
    const extraCost = totalCost - base.cost;
    const budgetUsed = totalCost / Math.max(params.budget, 1e-12) * 100;
    const budgetLoss = Math.max(totalCost - params.budget, 0);

    let html = "";

    html += "<div class='row g-3 mb-3'>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-blue mb-2'>Gasto mensual</span>";
    html += "<h3 class='h5 mb-1'>" + fmtMoney(totalCost) + "</h3>";
    html += "<p class='small-muted mb-0'>Producto: " + selectedProductName() + ".</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge badge-soft-orange mb-2'>Costo por subida</span>";
    html += "<h3 class='h5 mb-1'>" + fmtMoney(extraCost) + "</h3>";
    html += "<p class='small-muted mb-0'>Comparado con precio inicial constante.</p>";
    html += "</div>";
    html += "</div>";

    html += "<div class='col-md-4'>";
    html += "<div class='metric-card'>";
    html += "<span class='badge " + (budgetLoss > 0 ? "badge-soft-red" : "badge-soft-green") + " mb-2'>Presupuesto usado</span>";
    html += "<h3 class='h5 mb-1'>" + fmtPct(budgetUsed) + "</h3>";
    html += "<p class='small-muted mb-0'>Presupuesto: " + fmtMoney(params.budget) + ".</p>";
    html += "</div>";
    html += "</div>";

    html += "</div>";

    if (budgetLoss > 0) {
      html += "<div class='alert alert-warning'>";
      html += "El gasto estimado supera el presupuesto familiar por <strong>" + fmtMoney(budgetLoss) + "</strong>.";
      html += "</div>";
    } else {
      html += "<div class='alert alert-success'>";
      html += "El gasto estimado se mantiene dentro del presupuesto familiar.";
      html += "</div>";
    }

    html += "<p>";
    html += "Método usado: <strong>" + methodNames[main.method] + "</strong>. ";
    html += "Área aproximada bajo la curva: <strong>" + fmt(main.area) + "</strong>. ";
    html += "Con <strong>" + fmt(params.dailyUnits) + "</strong> compra(s) por día, el gasto total aproximado es ";
    html += "<strong>" + fmtMoney(totalCost) + "</strong>.";
    html += "</p>";

    if (main.n !== main.nOriginal) {
      html += "<div class='alert alert-info mb-0'>";
      html += "El número de subintervalos fue ajustado de <strong>" + main.nOriginal + "</strong> a <strong>" + main.n + "</strong> ";
      html += "para cumplir la condición del método seleccionado.";
      html += "</div>";
    }

    resultBox.innerHTML = html;
  }

  function renderQuestions(params, main, allResults, base) {
    const totalCost = main.area * params.dailyUnits;
    const extraCost = totalCost - base.cost;
    const extraPct = extraCost / Math.max(base.cost, 1e-12) * 100;
    const budgetUsed = totalCost / Math.max(params.budget, 1e-12) * 100;
    const budgetLoss = Math.max(totalCost - params.budget, 0);
    const methodRows = compareMethods(allResults);
    const productRows = productImpact(params);
    const topProduct = productRows[0];

    answerTotal.innerHTML =
      "<p>La familia gastó aproximadamente:</p>" +
      "<p class='h5'><strong>" + fmtMoney(totalCost) + "</strong></p>" +
      "<p class='mb-0'>Este valor se obtiene calculando el área bajo la curva de precios usando <strong>" + methodNames[main.method] + "</strong>.</p>";

    answerNoIncrease.innerHTML =
      "<p>Si los precios no hubieran subido y se mantuvieran como el precio inicial de <strong>" + fmtMoney(base.initialPrice) + "</strong>, la familia habría gastado:</p>" +
      "<p class='h5'><strong>" + fmtMoney(base.cost) + "</strong></p>" +
      "<p class='mb-0'>La diferencia causada por la subida progresiva es aproximadamente <strong>" + fmtMoney(extraCost) + "</strong>, equivalente a <strong>" + fmtPct(extraPct) + "</strong>.</p>";

    if (budgetLoss > 0) {
      answerLoss.innerHTML =
        "<p>El presupuesto familiar es de <strong>" + fmtMoney(params.budget) + "</strong>.</p>" +
        "<p>El gasto calculado representa <strong>" + fmtPct(budgetUsed) + "</strong> del presupuesto.</p>" +
        "<p class='mb-0'>La pérdida aproximada de poder adquisitivo es de <strong>" + fmtMoney(budgetLoss) + "</strong>, porque el gasto supera el dinero disponible.</p>";
    } else {
      answerLoss.innerHTML =
        "<p>El presupuesto familiar es de <strong>" + fmtMoney(params.budget) + "</strong>.</p>" +
        "<p>El gasto calculado representa <strong>" + fmtPct(budgetUsed) + "</strong> del presupuesto.</p>" +
        "<p class='mb-0'>No hay pérdida directa frente al presupuesto, pero sí existe un encarecimiento de <strong>" + fmtMoney(extraCost) + "</strong> respecto al precio inicial constante.</p>";
    }

    let methodHtml = "";
    methodHtml += "<p>Para funciones suaves de precios, los métodos de Simpson suelen ser más precisos que Trapecio.</p>";
    methodHtml += "<p>Tomando Simpson 1/3 como referencia, el método más cercano fue:</p>";
    methodHtml += "<p class='h5'><strong>" + methodNames[methodRows[0].method] + "</strong></p>";

    methodHtml += "<div class='table-responsive'>";
    methodHtml += "<table class='table table-sm table-bordered align-middle'>";
    methodHtml += "<thead class='table-light'><tr><th>Método</th><th>Área</th><th>Diferencia vs Simpson 1/3</th></tr></thead><tbody>";

    for (let i = 0; i < methodRows.length; i++) {
      methodHtml += "<tr>";
      methodHtml += "<td><strong>" + methodNames[methodRows[i].method] + "</strong></td>";
      methodHtml += "<td>" + fmt(methodRows[i].result.area) + "</td>";
      methodHtml += "<td>" + fmt(methodRows[i].diff) + "</td>";
      methodHtml += "</tr>";
    }

    methodHtml += "</tbody></table></div>";
    methodHtml += "<p class='mb-0'>Trapecio es más simple; Simpson 1/3 y Simpson 3/8 suelen aproximar mejor curvas con crecimiento progresivo.</p>";

    answerMethod.innerHTML = methodHtml;

    let productHtml = "";
    productHtml += "<p>Comparando los productos sugeridos, el que más aumentó el gasto mensual fue:</p>";
    productHtml += "<p class='h5'><strong>" + topProduct.name + "</strong>, con un costo adicional aproximado de <strong>" + fmtMoney(topProduct.extra) + "</strong>.</p>";

    productHtml += "<div class='table-responsive'>";
    productHtml += "<table class='table table-sm table-bordered align-middle'>";
    productHtml += "<thead class='table-light'><tr><th>Producto</th><th>Gasto con subida</th><th>Gasto sin subida</th><th>Diferencia</th></tr></thead><tbody>";

    for (let i = 0; i < productRows.length; i++) {
      productHtml += "<tr>";
      productHtml += "<td><strong>" + productRows[i].name + "</strong></td>";
      productHtml += "<td>" + fmtMoney(productRows[i].total) + "</td>";
      productHtml += "<td>" + fmtMoney(productRows[i].base) + "</td>";
      productHtml += "<td>" + fmtMoney(productRows[i].extra) + "</td>";
      productHtml += "</tr>";
    }

    productHtml += "</tbody></table></div>";

    answerProduct.innerHTML = productHtml;
  }

  function renderCompareTable(results, params) {
    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>Método</th><th>n usado</th><th>h</th><th>Área</th><th>Gasto total</th><th>Observación</th></tr>";
    html += "</thead><tbody>";

    const keys = ["trap", "simpson13", "simpson38"];

    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const r = results[key];
      const total = r.area * params.dailyUnits;

      html += "<tr>";
      html += "<td><strong>" + methodNames[key] + "</strong></td>";
      html += "<td>" + r.n + "</td>";
      html += "<td>" + fmt(r.h) + "</td>";
      html += "<td>" + fmt(r.area) + "</td>";
      html += "<td>" + fmtMoney(total) + "</td>";

      if (key === "trap") {
        html += "<td>Simple, pero puede ser menos preciso si la curva cambia mucho.</td>";
      } else if (key === "simpson13") {
        html += "<td>Buena precisión para curvas suaves. Requiere n par.</td>";
      } else {
        html += "<td>Buena precisión. Requiere n múltiplo de 3.</td>";
      }

      html += "</tr>";
    }

    html += "</tbody>";

    compareTable.innerHTML = html;
  }

  function renderValuesTable(main) {
    let html = "";

    html += "<thead class='table-light'>";
    html += "<tr><th>i</th><th>xᵢ</th><th>f(xᵢ)</th><th>Interpretación</th></tr>";
    html += "</thead><tbody>";

    for (let i = 0; i < main.values.length; i++) {
      const row = main.values[i];

      html += "<tr>";
      html += "<td>" + row.i + "</td>";
      html += "<td>" + fmt(row.x) + "</td>";
      html += "<td>" + fmtMoney(row.y) + "</td>";
      html += "<td>Precio aproximado en el día " + fmt(row.x) + "</td>";
      html += "</tr>";
    }

    html += "</tbody>";

    valuesTable.innerHTML = html;
  }

  function renderAlgorithm(params, main, base) {
    let html = "";

    html += "<p><strong>Método seleccionado:</strong> " + methodNames[main.method] + ".</p>";

    if (main.method === "trap") {
      html += "<p>La regla del Trapecio aproxima el área bajo la curva usando trapecios.</p>";
    }

    if (main.method === "simpson13") {
      html += "<p>Simpson 1/3 aproxima la curva usando parábolas. Suele ser más preciso que el Trapecio cuando la función es suave.</p>";
    }

    if (main.method === "simpson38") {
      html += "<p>Simpson 3/8 trabaja en grupos de tres subintervalos y también aproxima la curva con buena precisión.</p>";
    }

    html += "<div class='formula-box mb-3'>";
    html += "Gasto ≈ ∫ desde " + fmt(params.a) + " hasta " + fmt(params.b) + " de f(x) dx";
    html += "</div>";

    html += "<p>";
    html += "La función de precio usada fue: <strong>f(x) = " + params.expr + "</strong>.";
    html += "</p>";

    html += "<p>";
    html += "El gasto sin subida se calcula usando el precio inicial constante: <strong>" + fmtMoney(base.initialPrice) + "</strong>.";
    html += "</p>";

    html += "<div class='alert alert-info mb-0'>";
    html += "Interpretación económica: si el área bajo la curva aumenta, significa que la familia paga más durante el mes aunque compre la misma cantidad diaria.";
    html += "</div>";

    algorithmText.innerHTML = html;
  }

  function renderChart(fn, params, main, base) {
    if (typeof Chart === "undefined") {
      return;
    }

    if (intChart) {
      intChart.destroy();
    }

    const samples = [];
    const baseline = [];
    const steps = 160;

    for (let i = 0; i <= steps; i++) {
      const x = params.a + ((params.b - params.a) * i) / steps;
      const y = fn(x);

      samples.push({
        x: x,
        y: y
      });

      baseline.push({
        x: x,
        y: base.initialPrice
      });
    }

    const pointsUsed = [];

    for (let i = 0; i < main.values.length; i++) {
      pointsUsed.push({
        x: main.values[i].x,
        y: main.values[i].y
      });
    }

    intChart = new Chart(chartCanvas, {
      type: "line",
      data: {
        datasets: [
          {
            label: "Precio diario f(x)",
            data: samples,
            borderColor: "#2563eb",
            backgroundColor: "rgba(34,197,94,0.18)",
            fill: true,
            borderWidth: 3,
            pointRadius: 0,
            tension: 0.25
          },
          {
            label: "Precio inicial constante",
            data: baseline,
            borderColor: "#f59e0b",
            backgroundColor: "#f59e0b",
            borderDash: [8, 6],
            borderWidth: 3,
            pointRadius: 0
          },
          {
            type: "scatter",
            label: "Puntos usados",
            data: pointsUsed,
            borderColor: "#ef4444",
            backgroundColor: "#ef4444",
            pointRadius: 5,
            pointHoverRadius: 7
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

  function integrateSystem() {
    try {
      clearMessage();

      const params = readParams();
      const fn = compileFunction(params.expr);

      fn(params.a);
      fn(params.b);

      const allResults = calculateAll(fn, params);
      const main = selectedMainResult(allResults);
      const base = baselineCost(fn, params);

      renderResult(params, main, base);
      renderQuestions(params, main, allResults, base);
      renderCompareTable(allResults, params);
      renderValuesTable(main);
      renderAlgorithm(params, main, base);
      renderChart(fn, params, main, base);

      const totalCost = main.area * params.dailyUnits;

      if (totalCost > params.budget) {
        showMessage("Cálculo realizado. Atención: el gasto supera el presupuesto familiar.", "warning");
      } else {
        showMessage("Integración realizada correctamente. Revisa el resultado y la interpretación económica.", "success");
      }

    } catch (error) {
      resultBox.innerHTML =
        "<div class='alert alert-danger mb-0'>No se pudo calcular la integración. " + error.message + "</div>";

      compareTable.innerHTML = "";
      valuesTable.innerHTML = "";
      showMessage(error.message, "danger");

      if (intChart) {
        intChart.destroy();
        intChart = null;
      }
    }
  }

  function loadProduct() {
    const key = productSelect.value;

    if (products[key]) {
      funcInput.value = products[key].func;
      budgetInput.value = products[key].budget;
    }

    integrateSystem();
  }

  function loadExample() {
    productSelect.value = "canasta";
    funcInput.value = products.canasta.func;
    methodSelect.value = "simpson13";
    aInput.value = 1;
    bInput.value = 30;
    nInput.value = 12;
    dailyUnitsInput.value = 1;
    budgetInput.value = 700;

    integrateSystem();
  }

  productSelect.addEventListener("change", function () {
    if (productSelect.value === "custom") {
      showMessage("Función personalizada activada. Edita f(x) y presiona Integrar.", "info");
      return;
    }

    loadProduct();
  });

  methodSelect.addEventListener("change", integrateSystem);
  integrateBtn.addEventListener("click", integrateSystem);
  loadExampleBtn.addEventListener("click", loadExample);

  funcInput.addEventListener("input", function () {
    if (productSelect.value !== "custom") {
      productSelect.value = "custom";
    }

    clearMessage();
  });

  loadExample();
});