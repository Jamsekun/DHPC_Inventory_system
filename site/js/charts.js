/* Chart.js 4.4.6 (pinned CDN). Three charts, redrawn when the theme changes. */
(function () {
  var charts = [];
  var FONT = "Inter, Segoe UI, sans-serif";

  function deployabilityColor(label, theme) {
    var dark = theme === "dark";
    if (label === "Deployable") return dark ? "#4ade80" : "#16a34a";
    if (label === "Already Deployed") return dark ? "#60a5fa" : "#2563eb";
    if (label === "Not Deployable") return dark ? "#f87171" : "#dc2626";
    return dark ? "#94a3b8" : "#64748b";
  }

  function palette(theme) {
    var dark = theme === "dark";
    return {
      bar: dark ? "#60a5fa" : "#2563eb",
      ink: dark ? "#e2e8f0" : "#334155",
      muted: dark ? "#94a3b8" : "#64748b",
      card: dark ? "#1e293b" : "#ffffff",
      tip: dark ? "#0f172a" : "#ffffff"
    };
  }

  function legend(colors) {
    return {
      position: "bottom",
      labels: {
        color: colors.ink,
        boxWidth: 8,
        boxHeight: 8,
        usePointStyle: true,
        pointStyle: "circle",
        padding: 16,
        font: { family: FONT, size: 12 }
      }
    };
  }

  function tip(colors) {
    return {
      backgroundColor: colors.tip,
      titleColor: colors.ink,
      bodyColor: colors.ink,
      borderColor: colors.muted,
      borderWidth: 1,
      padding: 10,
      boxPadding: 4
    };
  }

  function axis(colors) {
    return {
      beginAtZero: true,
      grid: { display: false },
      border: { display: false },
      ticks: {
        color: colors.muted,
        precision: 0,
        font: { family: FONT, size: 12 }
      }
    };
  }

  function motion() {
    var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    return reduce ? false : { duration: 400 };
  }

  function destroy() {
    charts.forEach(function (chart) { chart.destroy(); });
    charts = [];
  }

  function canvas(id) {
    return document.getElementById(id);
  }

  function render(payload, theme) {
    destroy();
    if (typeof Chart === "undefined") {
      return false;
    }
    var colors = palette(theme);
    var category = canvas("chart-category");
    var months = canvas("chart-months");
    var faults = canvas("chart-faults");
    var report = canvas("chart-report");

    if (category) {
      charts.push(new Chart(category, {
        type: "doughnut",
        data: {
          labels: payload.categories.labels,
          datasets: [{
            label: "Leanbots",
            data: payload.categories.values,
            backgroundColor: payload.categories.labels.map(function (label) {
              return deployabilityColor(label, theme);
            }),
            borderColor: colors.card,
            borderWidth: 2,
            hoverOffset: 4
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: "68%",
          animation: motion(),
          plugins: { legend: legend(colors), tooltip: tip(colors) }
        }
      }));
    }

    if (months) {
      var pieColors = ["#2563eb", "#16a34a", "#d97706", "#7c3aed", "#0891b2", "#db2777", "#65a30d", "#ea580c", "#0f766e", "#64748b"];
      charts.push(new Chart(months, {
        type: "pie",
        data: {
          labels: payload.months.labels,
          datasets: [{
            label: "Deployed Leanbots",
            data: payload.months.values,
            backgroundColor: payload.months.labels.map(function (label, index) {
              if (label === "Other") return theme === "dark" ? "#94a3b8" : "#64748b";
              return pieColors[index % pieColors.length];
            }),
            borderColor: colors.card,
            borderWidth: 2
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: motion(),
          plugins: { legend: legend(colors), tooltip: tip(colors) }
        }
      }));
    }

    if (faults) {
      charts.push(new Chart(faults, {
        type: "bar",
        data: {
          labels: payload.faults.labels,
          datasets: [{
            label: "Leanbots",
            data: payload.faults.values,
            backgroundColor: colors.bar,
            borderRadius: 6,
            borderSkipped: false,
            maxBarThickness: 18
          }]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          animation: motion(),
          plugins: { legend: legend(colors), tooltip: tip(colors) },
          scales: {
            x: axis(colors),
            y: {
              grid: { display: false },
              border: { display: false },
              ticks: { color: colors.ink, font: { family: FONT, size: 12 } }
            }
          }
        }
      }));
    }

    if (report && report.getContext && payload.report) {
      charts.push(new Chart(report, {
        type: "bar",
        data: {
          labels: payload.report.labels,
          datasets: [{
            label: "Available and complete",
            data: payload.report.values,
            backgroundColor: colors.bar,
            borderRadius: 6,
            borderSkipped: false,
            maxBarThickness: 22
          }]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          animation: motion(),
          plugins: { legend: legend(colors), tooltip: tip(colors) },
          scales: {
            x: axis(colors),
            y: {
              grid: { display: false },
              border: { display: false },
              ticks: { color: colors.ink, font: { family: FONT, size: 12 } }
            }
          }
        }
      }));
    }
    return true;
  }

  window.DHPCCharts = { render: render, destroy: destroy };
})();
