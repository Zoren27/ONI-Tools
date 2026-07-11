(function initializePlanner() {
  "use strict";

  const { calculateEqualMass, calculateRadiationField } = window.RadiationMath;
  const FIXED_TARGET = Object.freeze({ x: 0, y: 0 });
  const coordinates = [];
  for (let y = 2; y >= -2; y -= 1) {
    for (let x = -2; x <= 2; x += 1) coordinates.push({ x, y });
  }

  const state = {
    selectedKeys: new Set(),
  };

  const elements = {
    grid: document.querySelector("#coordinate-grid"),
    desiredRads: document.querySelector("#desired-rads"),
    error: document.querySelector("#error-message"),
    content: document.querySelector("#results-content"),
    tableBody: document.querySelector("#source-table-body"),
    emptyTable: document.querySelector("#empty-table"),
    tableTotal: document.querySelector("#table-total"),
  };

  const outputIds = [
    "recommended-mass",
    "target-coordinate",
    "source-count",
    "desired-output",
    "multiplier-sum",
    "minimum-mass",
    "maximum-mass",
    "total-mass",
    "actual-rads",
    "displayed-rads",
  ];
  const outputs = Object.fromEntries(outputIds.map((id) => [id, document.querySelector(`#${id}`)]));

  const presets = {
    wildMutant: [{ x: 0, y: -1 }],
    hangingMutant: [{ x: 0, y: 1 }],
    clear: [],
  };

  function coordinateKey({ x, y }) {
    return `${x},${y}`;
  }

  function formatCoordinate({ x, y }) {
    return `(${x},${y})`;
  }

  function formatOffset(value) {
    return value > 0 ? `+${value}` : String(value);
  }

  function formatNumber(value, digits = 2) {
    return new Intl.NumberFormat("en-US", {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);
  }

  function selectedSources() {
    return coordinates.filter((coordinate) => state.selectedKeys.has(coordinateKey(coordinate)));
  }

  function buildGrid() {
    const fragment = document.createDocumentFragment();

    coordinates.forEach((coordinate) => {
      const key = coordinateKey(coordinate);
      const cell = document.createElement("div");
      cell.className = "grid-cell";
      cell.dataset.key = key;

      const sourceButton = document.createElement("button");
      sourceButton.type = "button";
      sourceButton.className = "source-toggle";
      sourceButton.dataset.sourceKey = key;
      sourceButton.innerHTML = `
        <span class="cell-coordinate">${formatCoordinate(coordinate)}</span>
        <span class="cell-primary">0 rads</span>
        <span class="cell-source-details" hidden>
          <small class="cell-source-mass">— kg</small>
          <strong>Nuclear Waste</strong>
        </span>
        <span class="target-label" hidden>Target</span>
      `;

      cell.append(sourceButton);
      fragment.append(cell);
    });

    elements.grid.append(fragment);
  }

  function renderGrid(result = null) {
    const radiationField = result
      ? calculateRadiationField(selectedSources(), coordinates, result.recommendedMassEach)
      : coordinates.map((coordinate) => ({ ...coordinate, actualRads: 0, displayedRads: 0 }));
    const fieldByKey = new Map(radiationField.map((cell) => [coordinateKey(cell), cell]));
    const maximumActualRads = Math.max(0, ...radiationField.map((cell) => cell.actualRads));

    document.querySelectorAll(".grid-cell").forEach((cell) => {
      const isSource = state.selectedKeys.has(cell.dataset.key);
      const isTarget = cell.dataset.key === coordinateKey(FIXED_TARGET);
      const coordinate = formatCoordinate(parseKey(cell.dataset.key));
      const radiation = fieldByKey.get(cell.dataset.key);
      const hasRadiation = radiation.actualRads > 0;
      const relativeIntensity = hasRadiation && maximumActualRads > 0
        ? radiation.actualRads / maximumActualRads
        : 0;
      const radiationAlpha = hasRadiation ? 0.055 + relativeIntensity * 0.34 : 0;
      const sourceControl = cell.querySelector(".source-toggle");

      cell.classList.toggle("is-source", isSource);
      cell.classList.toggle("is-target", isTarget);
      cell.classList.toggle("has-radiation", hasRadiation);
      cell.style.setProperty("--radiation-alpha", radiationAlpha.toFixed(3));
      cell.querySelector(".cell-primary").textContent = `${formatNumber(radiation.displayedRads, 0)} rads`;
      cell.querySelector(".cell-source-details").hidden = !isSource;
      cell.querySelector(".cell-source-mass").textContent = result
        ? `${formatNumber(result.recommendedMassEach, 1)} kg`
        : "— kg";
      cell.querySelector(".target-label").hidden = !isTarget;
      sourceControl.setAttribute("aria-pressed", String(isSource));
      sourceControl.setAttribute(
        "aria-label",
        `${coordinate}: ${radiation.displayedRads} displayed rads${isTarget ? ", fixed target" : ""}${isSource ? `, Nuclear Waste at ${result ? formatNumber(result.recommendedMassEach, 1) : "unknown"} kg` : ""}. ${isSource ? "Remove" : "Add"} nuclear waste source.`,
      );
    });
  }

  function parseKey(key) {
    const [x, y] = key.split(",").map(Number);
    return { x, y };
  }

  function showError(message) {
    elements.error.textContent = message;
    elements.error.hidden = false;
    elements.content.hidden = true;
  }

  function hideError() {
    elements.error.hidden = true;
    elements.content.hidden = false;
  }

  function renderTable(result) {
    elements.tableBody.replaceChildren();
    elements.emptyTable.hidden = result.sources.length > 0;
    elements.tableTotal.textContent = `${result.sources.length} selected source${result.sources.length === 1 ? "" : "s"}`;

    const rows = document.createDocumentFragment();
    result.sources.forEach((source) => {
      const row = document.createElement("tr");
      row.innerHTML = `
        <td><strong>${formatCoordinate(source)}</strong></td>
        <td>dx ${formatOffset(source.dx)}, dy ${formatOffset(source.dy)}</td>
        <td><span class="falloff-pill">${source.multiplier.toFixed(2)}×</span></td>
        <td>${formatNumber(source.mass, 1)} kg</td>
        <td>${formatNumber(source.contribution, 2)} rads</td>
      `;
      rows.append(row);
    });
    elements.tableBody.append(rows);
  }

  function render() {
    const sources = selectedSources();
    const desired = Number(elements.desiredRads.value);

    if (!Number.isInteger(desired) || desired < 1) {
      renderGrid();
      showError("Enter a whole displayed radiation value of at least 1 rad.");
      elements.tableBody.replaceChildren();
      elements.emptyTable.hidden = false;
      elements.tableTotal.textContent = "";
      return;
    }

    if (sources.length === 0) {
      renderGrid();
      showError("Select at least one Solid Nuclear Waste source tile.");
      elements.tableBody.replaceChildren();
      elements.emptyTable.hidden = false;
      elements.tableTotal.textContent = "0 selected sources";
      return;
    }

    const result = calculateEqualMass(sources, FIXED_TARGET, desired);
    if (result.error) {
      renderGrid();
      showError(result.error);
      return;
    }

    renderGrid(result);
    hideError();
    outputs["recommended-mass"].textContent = formatNumber(result.recommendedMassEach, 1);
    outputs["target-coordinate"].textContent = `${formatCoordinate(FIXED_TARGET)} · fixed center`;
    outputs["source-count"].textContent = String(sources.length);
    outputs["desired-output"].textContent = `${formatNumber(desired, 0)} rads`;
    outputs["multiplier-sum"].textContent = result.multiplierSum.toFixed(2);
    outputs["minimum-mass"].textContent = `${formatNumber(result.minimumMassEach, 4)} kg`;
    outputs["maximum-mass"].textContent = `< ${formatNumber(result.maximumMassEach, 4)} kg`;
    outputs["total-mass"].textContent = `${formatNumber(result.totalRecommendedMass, 1)} kg`;
    outputs["actual-rads"].textContent = `${formatNumber(result.actualRads, 3)} rads`;
    outputs["displayed-rads"].textContent = `${formatNumber(result.displayedRads, 0)} rads`;
    renderTable(result);
  }

  elements.grid.addEventListener("click", (event) => {
    const sourceControl = event.target.closest("[data-source-key]");
    if (sourceControl) {
      const key = sourceControl.dataset.sourceKey;
      if (state.selectedKeys.has(key)) state.selectedKeys.delete(key);
      else state.selectedKeys.add(key);
      render();
    }
  });

  document.querySelector(".preset-buttons").addEventListener("click", (event) => {
    const button = event.target.closest("[data-preset]");
    if (!button) return;
    state.selectedKeys = new Set(presets[button.dataset.preset].map(coordinateKey));
    render();
  });

  elements.desiredRads.addEventListener("input", render);

  buildGrid();
  render();
})();
