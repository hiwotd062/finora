/*=====================================
   FINORA - SMART FINANCE MANAGER
   JAVASCRIPT APPLICATION (FIXED)
===================================== */

"use strict";

import { registerUser, loginUser, logoutUser } from "./auth.js";
import { auth } from "./firebase.js";
import { onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

/* =====================================
   1. HELPERS
===================================== */

const $ = id => document.getElementById(id);

// Safe event listener: does nothing if the element is missing,
// so one missing element can never break the whole app.
function on(id, eventName, handler) {
  const el = $(id);
  if (el) el.addEventListener(eventName, handler);
}

function setText(id, value) {
  const el = $(id);
  if (el) el.textContent = value;
}

function money(amount) {
  return "ETB " + Number(amount).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

function showToast(message) {
  const toast = $("toast");
  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

function today() {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/* =====================================
   2. DATA STORAGE (separate per user)
===================================== */

const STORAGE_PREFIX = "finora_data_v1";
let currentUserId = null;

function storageKey() {
  return currentUserId
    ? `${STORAGE_PREFIX}_${currentUserId}`
    : STORAGE_PREFIX;
}

function defaultData() {
  return {
    transactions: [],
    goals: [],
    budget: 0,
    theme: "dark"
  };
}

function loadData() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey()));

    if (
      !saved ||
      !Array.isArray(saved.transactions) ||
      !Array.isArray(saved.goals)
    ) {
      throw new Error("Invalid saved data");
    }

    return {
      transactions: saved.transactions,
      goals: saved.goals,
      budget: Number(saved.budget) || 0,
      theme: saved.theme === "light" ? "light" : "dark"
    };
  } catch (error) {
    return defaultData();
  }
}

let data = defaultData();

function saveData() {
  try {
    localStorage.setItem(storageKey(), JSON.stringify(data));
  } catch (error) {
    showToast("Could not save data on this device.");
  }
}

/* =====================================
   3. FINANCIAL CALCULATIONS
===================================== */

function getTotals() {
  let income = 0;
  let expense = 0;

  data.transactions.forEach(item => {
    if (item.type === "income") {
      income += item.amount;
    } else {
      expense += item.amount;
    }
  });

  return {
    income,
    expense,
    balance: income - expense,
    savingsRate: income > 0
      ? Math.max(0, ((income - expense) / income) * 100)
      : 0
  };
}

/* =====================================
   4. UPDATE DASHBOARD
===================================== */

function updateDashboard() {
  const totals = getTotals();

  setText("totalBalance", money(totals.balance));
  setText("totalIncome", money(totals.income));
  setText("totalExpense", money(totals.expense));
  setText("savingsRate", totals.savingsRate.toFixed(1) + "%");

  updateTransactions();
  updateBudget();
  updateSavings();
  updateCharts();
}

/* =====================================
   5. TRANSACTION MODAL
===================================== */

function openTransaction(type = "expense") {
  const form = $("transactionForm");
  if (form) form.reset();

  if ($("type")) $("type").value = type;
  if ($("transactionDate")) $("transactionDate").value = today();

  const modal = $("transactionModal");
  if (modal) modal.classList.add("show");
}

window.openTransaction = openTransaction;

function closeTransaction() {
  const modal = $("transactionModal");
  if (modal) modal.classList.remove("show");
}

on("closeModal", "click", closeTransaction);

on("transactionModal", "click", event => {
  if (event.target === $("transactionModal")) {
    closeTransaction();
  }
});

/* =====================================
   6. ADD TRANSACTION
===================================== */

on("transactionForm", "submit", event => {
  event.preventDefault();

  const description = $("description").value.trim();
  const amount = Number($("amount").value);
  const type = $("type").value;
  const category = $("category").value;
  const date = $("transactionDate").value;

  if (
    !description ||
    !Number.isFinite(amount) ||
    amount <= 0 ||
    amount > 1000000000000
  ) {
    showToast("Please enter a valid transaction.");
    return;
  }

  if (!["income", "expense"].includes(type) || !date || date > today()) {
    showToast("Please check the transaction date and type.");
    return;
  }

  data.transactions.unshift({
    id: Date.now() + Math.random(),
    description,
    amount,
    type,
    category,
    date
  });

  saveData();
  updateDashboard();
  closeTransaction();

  showToast("Transaction added successfully!");
});

/* =====================================
   7. TRANSACTION HISTORY
===================================== */

function updateTransactions() {
  const list = $("transactionList");
  if (!list) return;

  const search = $("searchTransaction")
    ? $("searchTransaction").value.toLowerCase()
    : "";
  const filter = $("filterType") ? $("filterType").value : "all";

  const filtered = data.transactions.filter(item => {
    const matchesSearch =
      item.description.toLowerCase().includes(search) ||
      item.category.toLowerCase().includes(search);

    const matchesType = filter === "all" || item.type === filter;

    return matchesSearch && matchesType;
  });

  if (filtered.length === 0) {
    list.innerHTML = `
      <div class="empty-state">
        <div>↔</div>
        <h3>No transactions found</h3>
        <p>Add a transaction or change your search.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = filtered.map(item => {
    const income = item.type === "income";

    return `
      <div class="transaction-item">
        <div class="transaction-info">
          <div class="transaction-icon">
            ${income ? "↗" : "↘"}
          </div>
          <div>
            <strong>${escapeHTML(item.description)}</strong>
            <small>
              ${escapeHTML(item.category)} ·
              ${escapeHTML(item.date)}
            </small>
          </div>
        </div>

        <div>
          <span class="transaction-amount ${
            income ? "income-text" : "expense-text"
          }">
            ${income ? "+" : "-"}${money(item.amount)}
          </span>

          <button class="delete-btn"
            data-delete="${item.id}"
            aria-label="Delete transaction">✕</button>
        </div>
      </div>
    `;
  }).join("");
}

on("transactionList", "click", event => {
  const button = event.target.closest("[data-delete]");
  if (!button) return;

  if (!confirm("Delete this transaction?")) return;

  data.transactions = data.transactions.filter(
    item => String(item.id) !== button.dataset.delete
  );

  saveData();
  updateDashboard();
  showToast("Transaction deleted.");
});

on("searchTransaction", "input", updateTransactions);
on("filterType", "change", updateTransactions);

/* =====================================
   8. MONTHLY BUDGET
===================================== */

function updateBudget() {
  const display = $("budgetDisplay");
  if (!display) return;

  const currentMonth = today().slice(0, 7);

  const monthlyExpenses = data.transactions
    .filter(item =>
      item.type === "expense" && item.date.startsWith(currentMonth)
    )
    .reduce((sum, item) => sum + item.amount, 0);

  if (data.budget <= 0) {
    display.innerHTML = '<p class="muted">No budget set yet.</p>';
    return;
  }

  const percentage = Math.min(100, (monthlyExpenses / data.budget) * 100);
  const remaining = data.budget - monthlyExpenses;

  display.innerHTML = `
    <div class="budget-info">
      <h4>Monthly Spending</h4>
      <p class="muted">
        ${money(monthlyExpenses)} of ${money(data.budget)}
      </p>

      <div class="progress-track">
        <div class="progress-fill" style="width:${percentage}%"></div>
      </div>

      <p class="muted">${percentage.toFixed(1)}% used</p>

      <h4 style="margin-top:12px;color:${
        remaining < 0 ? "#ff637d" : "#24d69a"
      }">
        ${remaining >= 0
          ? money(remaining) + " remaining"
          : money(Math.abs(remaining)) + " over budget"}
      </h4>
    </div>
  `;
}

on("budgetForm", "submit", event => {
  event.preventDefault();

  const amount = Number($("budgetAmount").value);

  if (!Number.isFinite(amount) || amount <= 0) {
    showToast("Enter a valid budget.");
    return;
  }

  data.budget = amount;
  saveData();
  updateBudget();

  $("budgetForm").reset();
  showToast("Monthly budget saved!");
});

/* =====================================
   9. SAVINGS GOALS
===================================== */

function updateSavings() {
  const list = $("savingsList");
  if (!list) return;

  if (data.goals.length === 0) {
    list.innerHTML = '<p class="muted">No savings goals yet.</p>';
    return;
  }

  list.innerHTML = data.goals.map(goal => {
    const percentage = Math.min(100, (goal.saved / goal.target) * 100);

    return `
      <div class="goal-item">
        <h4>${escapeHTML(goal.name)}</h4>

        <p class="muted">
          ${money(goal.saved)} saved of ${money(goal.target)}
        </p>

        <div class="progress-track">
          <div class="progress-fill" style="width:${percentage}%"></div>
        </div>

        <p class="muted">${percentage.toFixed(1)}% completed</p>

        <button class="outline-btn" data-contribute="${goal.id}">
          + Add Savings
        </button>

        <button class="delete-btn" data-remove-goal="${goal.id}">
          Delete
        </button>
      </div>
    `;
  }).join("");
}

on("savingsForm", "submit", event => {
  event.preventDefault();

  const name = $("goalName").value.trim();
  const target = Number($("goalAmount").value);

  if (!name || !Number.isFinite(target) || target <= 0) {
    showToast("Enter a valid savings goal.");
    return;
  }

  data.goals.push({
    id: Date.now() + Math.random(),
    name,
    target,
    saved: 0
  });

  saveData();
  updateSavings();
  $("savingsForm").reset();

  showToast("Savings goal created!");
});

on("savingsList", "click", event => {
  const addButton = event.target.closest("[data-contribute]");
  const deleteButton = event.target.closest("[data-remove-goal]");

  if (addButton) {
    const goal = data.goals.find(
      item => String(item.id) === addButton.dataset.contribute
    );
    if (!goal) return;

    const amount = Number(prompt("How much do you want to add? (ETB)"));

    if (!Number.isFinite(amount) || amount <= 0) {
      showToast("Enter a valid amount.");
      return;
    }

    goal.saved += amount;
    saveData();
    updateSavings();
    showToast("Savings updated!");
  }

  if (deleteButton) {
    if (!confirm("Delete this savings goal?")) return;

    data.goals = data.goals.filter(
      item => String(item.id) !== deleteButton.dataset.removeGoal
    );

    saveData();
    updateSavings();
    showToast("Savings goal deleted.");
  }
});

/* =====================================
   10. FINANCIAL CHARTS
===================================== */

let financeChart = null;
let expenseChart = null;

function updateCharts() {
  if (typeof Chart === "undefined") return;
  if (!$("financeChart") || !$("expenseChart") || !$("chartPeriod")) return;

  const period = Number($("chartPeriod").value) || 7;
  const labels = [];
  const incomes = [];
  const expenses = [];

  for (let i = period - 1; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);

    const dateKey = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, "0"),
      String(d.getDate()).padStart(2, "0")
    ].join("-");

    labels.push(dateKey.slice(5));

    let dailyIncome = 0;
    let dailyExpense = 0;

    data.transactions
      .filter(item => item.date === dateKey)
      .forEach(item => {
        if (item.type === "income") {
          dailyIncome += item.amount;
        } else {
          dailyExpense += item.amount;
        }
      });

    incomes.push(dailyIncome);
    expenses.push(dailyExpense);
  }

  const textColor =
    getComputedStyle(document.body).getPropertyValue("--muted").trim() ||
    "#8995ad";

  const gridColor =
    getComputedStyle(document.body).getPropertyValue("--border").trim() ||
    "#ffffff15";

  if (financeChart) financeChart.destroy();

  financeChart = new Chart($("financeChart"), {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: "Income",
          data: incomes,
          borderColor: "#24d69a",
          backgroundColor: "#24d69a20",
          fill: true,
          tension: 0.4
        },
        {
          label: "Expenses",
          data: expenses,
          borderColor: "#ff637d",
          backgroundColor: "#ff637d15",
          fill: true,
          tension: 0.4
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { labels: { color: textColor } } },
      scales: {
        x: { ticks: { color: textColor }, grid: { color: gridColor } },
        y: {
          beginAtZero: true,
          ticks: { color: textColor },
          grid: { color: gridColor }
        }
      }
    }
  });

  const categories = {};

  data.transactions
    .filter(item => item.type === "expense")
    .forEach(item => {
      categories[item.category] =
        (categories[item.category] || 0) + item.amount;
    });

  const names = Object.keys(categories);
  const values = Object.values(categories);

  if (expenseChart) expenseChart.destroy();

  expenseChart = new Chart($("expenseChart"), {
    type: "doughnut",
    data: {
      labels: names.length ? names : ["No expenses"],
      datasets: [{
        data: values.length ? values : [1],
        backgroundColor: [
          "#3978ff", "#24d69a", "#a78bfa", "#ff637d",
          "#f5bd4f", "#35b8d5", "#e879f9"
        ],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      cutout: "72%"
    }
  });

  setText(
    "expenseLegend",
    names.length
      ? names.map((name, i) => `${name}: ${money(values[i])}`).join("  •  ")
      : "No expenses recorded."
  );
}

on("chartPeriod", "change", updateCharts);

/* =====================================
   11. DARK AND LIGHT MODE
===================================== */

function applyTheme() {
  document.body.classList.toggle("light-mode", data.theme === "light");
  setText("themeToggle", data.theme === "light" ? "☾" : "☀");

  if (financeChart) updateCharts();
}

on("themeToggle", "click", () => {
  data.theme = data.theme === "dark" ? "light" : "dark";

  saveData();
  applyTheme();
  showToast("Theme changed!");
});

/* =====================================
   12. EXPORT CSV REPORT
===================================== */

on("exportBtn", "click", () => {
  if (data.transactions.length === 0) {
    showToast("No transactions to export.");
    return;
  }

  const rows = [
    ["Description", "Amount", "Type", "Category", "Date"],
    ...data.transactions.map(item => [
      item.description,
      item.amount,
      item.type,
      item.category,
      item.date
    ])
  ];

  const csv = rows
    .map(row =>
      row
        .map(value => {
          let text = String(value);

          // Prevent CSV formula injection
          if (/^[=+\-@\t\r]/.test(text)) {
            text = "'" + text;
          }

          return '"' + text.replace(/"/g, '""') + '"';
        })
        .join(",")
    )
    .join("\n");

  const blob = new Blob(["\uFEFF" + csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "finora-transactions.csv";
  link.click();

  URL.revokeObjectURL(url);

  showToast("CSV report downloaded!");
});

/* =====================================
   13. CLEAR DATA
===================================== */

on("clearDataBtn", "click", () => {
  if (
    !confirm(
      "Are you sure? All FINORA data will be deleted from this device."
    )
  ) {
    return;
  }

  data.transactions = [];
  data.goals = [];
  data.budget = 0;

  saveData();
  updateDashboard();

  showToast("Local data cleared.");
});

/* =====================================
   14. NOTIFICATIONS
===================================== */

on("notificationBtn", "click", () => {
  const totals = getTotals();

  if (data.budget > 0) {
    const month = today().slice(0, 7);

    const spent = data.transactions
      .filter(item =>
        item.type === "expense" && item.date.startsWith(month)
      )
      .reduce((sum, item) => sum + item.amount, 0);

    if (spent >= data.budget) {
      showToast("Warning: Monthly budget reached!");
      return;
    }
  }

  showToast(`Current balance: ${money(totals.balance)}`);
});

/* =====================================
   15. CURRENT DATE
===================================== */

setText(
  "currentDate",
  new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric"
  })
);

/* =====================================
   16. AUTHENTICATION (LOGIN / SIGN UP)
===================================== */

let isSignUp = false;

const authForm = $("authForm");
const authScreen = $("authScreen");
const dashboardContent = $("dashboardContent");
const authSwitch = $("authSwitch");
const authSubmit = $("authSubmit");
const authMessage = $("authMessage");
const nameField = $("nameField");
const authTitle = $("authTitle");

if (authSwitch) {
  authSwitch.addEventListener("click", () => {
    isSignUp = !isSignUp;

    if (nameField) nameField.hidden = !isSignUp;
    if (authTitle) {
      authTitle.textContent = isSignUp
        ? "Create FINORA Account"
        : "Welcome to FINORA";
    }
    if (authSubmit) authSubmit.textContent = isSignUp ? "Sign Up" : "Login";
    authSwitch.textContent = isSignUp ? "Login" : "Sign Up";
    if (authMessage) authMessage.textContent = "";
  });
}

if (authForm) {
  authForm.addEventListener("submit", async event => {
    event.preventDefault();

    const email = $("authEmail").value.trim();
    const password = $("authPassword").value;
    const name = $("authName") ? $("authName").value.trim() : "";

    if (!email || !password) {
      if (authMessage) authMessage.textContent = "Enter email and password.";
      return;
    }

    if (authSubmit) authSubmit.disabled = true;
    if (authMessage) authMessage.textContent = "Please wait...";

    try {
      const result = isSignUp
        ? await registerUser(name, email, password)
        : await loginUser(email, password);

      if (authMessage) {
        authMessage.textContent =
          (result && result.message) ||
          (result && result.success ? "Success!" : "Something went wrong.");
      }

      if (result && result.success) {
        authForm.reset();
      }
    } catch (error) {
      console.error("Auth error:", error);
      if (authMessage) {
        authMessage.textContent = "Something went wrong. Try again.";
      }
    } finally {
      if (authSubmit) authSubmit.disabled = false;
    }
  });
}

// Optional logout button (add <button id="logoutBtn"> in HTML)
on("logoutBtn", "click", async () => {
  try {
    await logoutUser();
    showToast("Logged out.");
  } catch (error) {
    console.error("Logout error:", error);
  }
});

// Single place that controls which screen is visible
onAuthStateChanged(auth, user => {
  if (user) {
    currentUserId = user.uid;
    data = loadData();

    if (authScreen) authScreen.hidden = true;
    if (dashboardContent) dashboardContent.hidden = false;

    applyTheme();
    if ($("transactionDate")) $("transactionDate").value = today();
    updateDashboard();
  } else {
    currentUserId = null;
    data = defaultData();

    if (authScreen) authScreen.hidden = false;
    if (dashboardContent) dashboardContent.hidden = true;
  }
});

console.log("FINORA Finance Manager initialized successfully!");

