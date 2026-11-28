// @ts-nocheck
const form = document.getElementById("transactionForm");
const titleInput = document.getElementById("title");
const amountInput = document.getElementById("amount");
const typeInput = document.getElementById("type");
const categoryInput = document.getElementById("category");
const dateInput = document.getElementById("date");
const transactionList = document.getElementById("transactionList");

let transactions = JSON.parse(localStorage.getItem("expenseFlowData")) || [];

const colors = [
  "#38bdf8", "#818cf8", "#f472b6", "#fb923c",
  "#4ade80", "#facc15", "#a78bfa", "#f87171", "#94a3b8"
];

const money = value =>
  "₹" + Number(value).toLocaleString("en-IN", {
    maximumFractionDigits: 2
  });

dateInput.value = new Date().toISOString().slice(0, 10);

function saveData() {
  localStorage.setItem("expenseFlowData", JSON.stringify(transactions));
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function updateDashboard() {
  const income = transactions
    .filter(t => t.type === "income")
    .reduce((sum, t) => sum + t.amount, 0);

  const expense = transactions
    .filter(t => t.type === "expense")
    .reduce((sum, t) => sum + t.amount, 0);

  document.getElementById("income").textContent = money(income);
  document.getElementById("expense").textContent = money(expense);
  document.getElementById("balance").textContent = money(income - expense);

  renderTransactions();
  drawPieChart();
  drawBarChart();
}

form.addEventListener("submit", function(e) {
  e.preventDefault();

  const name = titleInput.value.trim();
  const amount = Number(amountInput.value);

  if (!name || !Number.isFinite(amount) || amount <= 0) {
    alert("Enter a valid name and amount.");
    return;
  }

  transactions.unshift({
    id: Date.now() + Math.random(),
    title: name,
    amount: amount,
    type: typeInput.value,
    category: categoryInput.value,
    date: dateInput.value
  });

  saveData();
  updateDashboard();
  form.reset();
  dateInput.value = new Date().toISOString().slice(0, 10);
});

function renderTransactions() {
  if (transactions.length === 0) {
    transactionList.innerHTML =
      '<div class="empty">No transactions yet. Add one above!</div>';
    return;
  }

  transactionList.innerHTML = transactions.map(t => `
    <div class="transaction">
      <div>
        <div class="tx-name">${escapeHTML(t.title)}</div>
        <div class="tx-details">
          ${escapeHTML(t.category)} · ${escapeHTML(t.date)}
        </div>
      </div>

      <div class="tx-right">
        <div class="tx-amount ${t.type === "income" ? "positive" : "negative"}">
          ${t.type === "income" ? "+" : "-"}${money(t.amount)}
        </div>
        <button class="delete-btn" onclick="deleteTransaction('${t.id}')">
          Delete
        </button>
      </div>
    </div>
  `).join("");
}

function deleteTransaction(id) {
  transactions = transactions.filter(t => String(t.id) !== String(id));
  saveData();
  updateDashboard();
}

document.getElementById("clearBtn").addEventListener("click", () => {
  if (transactions.length === 0) return;

  if (confirm("Delete all transactions?")) {
    transactions = [];
    saveData();
    updateDashboard();
  }
});

// PIE CHART
function drawPieChart() {
  const canvas = document.getElementById("pieChart");
  const ctx = canvas.getContext("2d");

  const expenses = transactions.filter(t => t.type === "expense");
  const categoryTotals = {};

  expenses.forEach(t => {
    categoryTotals[t.category] =
      (categoryTotals[t.category] || 0) + t.amount;
  });

  const entries = Object.entries(categoryTotals);
  const total = entries.reduce((sum, e) => sum + e[1], 0);

  const size = 280;
  canvas.width = size;
  canvas.height = size;

  ctx.clearRect(0, 0, size, size);

  if (total === 0) {
    ctx.beginPath();
    ctx.arc(140, 140, 100, 0, Math.PI * 2);
    ctx.fillStyle = "#26374c";
    ctx.fill();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "15px Arial";
    ctx.textAlign = "center";
    ctx.fillText("No expenses yet", 140, 145);

    document.getElementById("legend").innerHTML = "";
    return;
  }

  let startAngle = -Math.PI / 2;

  entries.forEach(([category, amount], i) => {
    const slice = (amount / total) * Math.PI * 2;

    ctx.beginPath();
    ctx.moveTo(140, 140);
    ctx.arc(140, 140, 110, startAngle, startAngle + slice);
    ctx.closePath();
    ctx.fillStyle = colors[i % colors.length];
    ctx.fill();

    startAngle += slice;
  });

  // Inner circle to make a donut chart
  ctx.beginPath();
  ctx.arc(140, 140, 65, 0, Math.PI * 2);
  ctx.fillStyle = "#111d2e";
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 17px Arial";
  ctx.textAlign = "center";
  ctx.fillText(money(total), 140, 145);

  document.getElementById("legend").innerHTML = entries.map(([category, amount], i) => `
    <div class="legend-item">
      <div class="legend-name">
        <span class="legend-color" style="background:${colors[i % colors.length]}"></span>
        ${escapeHTML(category)}
      </div>
      <span>${money(amount)} (${Math.round(amount / total * 100)}%)</span>
    </div>
  `).join("");
}

// BAR CHART
function drawBarChart() {
  const canvas = document.getElementById("barChart");
  const ctx = canvas.getContext("2d");

  const width = canvas.clientWidth || 320;
  const height = 240;

  canvas.width = width;
  canvas.height = height;

  const now = new Date();
  const months = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({
      label: d.toLocaleString("en", { month: "short" }),
      year: d.getFullYear(),
      month: d.getMonth(),
      income: 0,
      expense: 0
    });
  }

  transactions.forEach(t => {
    const d = new Date(t.date + "T00:00:00");

    const m = months.find(item =>
      item.month === d.getMonth() &&
      item.year === d.getFullYear()
    );

    if (m) {
      if (t.type === "income") m.income += t.amount;
      else m.expense += t.amount;
    }
  });

  const maxValue = Math.max(
    1,
    ...months.flatMap(m => [m.income, m.expense])
  );

  const left = 38;
  const right = 8;
  const top = 15;
  const bottom = 35;
  const graphHeight = height - top - bottom;
  const graphWidth = width - left - right;

  ctx.clearRect(0, 0, width, height);

  // Horizontal grid lines
  ctx.strokeStyle = "#26374c";
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i++) {
    const y = top + graphHeight * i / 4;
    ctx.beginPath();
    ctx.moveTo(left, y);
    ctx.lineTo(width - right, y);
    ctx.stroke();
  }

  // Y-axis labels
  ctx.fillStyle = "#94a3b8";
  ctx.font = "10px Arial";
  ctx.textAlign = "right";

  for (let i = 0; i <= 4; i++) {
    const value = maxValue * (4 - i) / 4;
    const y = top + graphHeight * i / 4 + 3;
    ctx.fillText(value >= 1000
      ? (value / 1000).toFixed(1) + "k"
      : Math.round(value), left - 5, y);
  }

  const groupWidth = graphWidth / months.length;
  const barWidth = Math.min(12, groupWidth * 0.25);

  months.forEach((m, i) => {
    const center = left + groupWidth * (i + 0.5);

    const incomeHeight = m.income / maxValue * graphHeight;
    const expenseHeight = m.expense / maxValue * graphHeight;

    ctx.fillStyle = "#4ade80";
    ctx.fillRect(
      center - barWidth - 2,
      top + graphHeight - incomeHeight,
      barWidth,
      incomeHeight
    );

    ctx.fillStyle = "#fb7185";
    ctx.fillRect(
      center + 2,
      top + graphHeight - expenseHeight,
      barWidth,
      expenseHeight
    );

    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px Arial";
    ctx.textAlign = "center";
    ctx.fillText(m.label, center, height - 10);
  });
}

// Chart legend
function addBarLegend() {
  const canvas = document.getElementById("barChart");
  const oldLegend = document.getElementById("barLegend");

  if (oldLegend) oldLegend.remove();

  const legend = document.createElement("div");
  legend.id = "barLegend";
  legend.className = "legend-item";
  legend.innerHTML = `
    <span class="legend-name">
      <span class="legend-color" style="background:#4ade80"></span>Income
    </span>
    <span class="legend-name">
      <span class="legend-color" style="background:#fb7185"></span>Expenses
    </span>
  `;

  canvas.after(legend);
}

// Refresh charts on resize
window.addEventListener("resize", drawBarChart);

addBarLegend();
updateDashboard();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js")
      .then(() => console.log("ExpenseFlow offline support enabled"))
      .catch(error => console.log("Service worker error:", error));
  });
}
