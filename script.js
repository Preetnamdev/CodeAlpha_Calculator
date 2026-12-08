const expressionDisplay = document.querySelector("#expression");
const previewDisplay = document.querySelector("#preview");
const displayLabel = document.querySelector("#display-label");
const previewLabel = document.querySelector("#preview-label");
const historyList = document.querySelector("#history-list");
const keypad = document.querySelector(".keypad");

let expression = "";
let hasError = false;
let history = [];

function formatNumber(number) {
    if (!Number.isFinite(number)) {
        throw new Error("Result is outside the supported range.");
    }

    const rounded = Number(number.toPrecision(12));
    return Object.is(rounded, -0) ? "0" : String(rounded);
}

function calculate(source) {
    const tokens = source.match(/\d*\.?\d+|[+\-×÷*/()%]/g);
    if (!tokens || tokens.join("") !== source.replace(/\s+/g, "")) {
        throw new Error("Enter a valid calculation.");
    }

    let position = 0;
    const peek = () => tokens[position];
    const consume = () => tokens[position++];

    function parsePrimary() {
        if (peek() === "+" || peek() === "-") {
            const sign = consume() === "-" ? -1 : 1;
            return sign * parsePrimary();
        }

        if (peek() === "(") {
            consume();
            const value = parseExpression();
            if (consume() !== ")") {
                throw new Error("Check your parentheses.");
            }
            return value;
        }

        const token = consume();
        if (!token || !/^(?:\d*\.?\d+)$/.test(token)) {
            throw new Error("Enter a valid calculation.");
        }
        return Number(token);
    }

    function parsePostfix() {
        let value = parsePrimary();
        while (peek() === "%") {
            consume();
            value /= 100;
        }
        return value;
    }

    function parseTerm() {
        let value = parsePostfix();
        while (peek() === "×" || peek() === "÷" || peek() === "*" || peek() === "/") {
            const operator = consume();
            const next = parsePostfix();
            if ((operator === "÷" || operator === "/") && next === 0) {
                throw new Error("Cannot divide by zero.");
            }
            value = operator === "×" || operator === "*" ? value * next : value / next;
        }
        return value;
    }

    function parseExpression() {
        let value = parseTerm();
        while (peek() === "+" || peek() === "-") {
            const operator = consume();
            const next = parseTerm();
            value = operator === "+" ? value + next : value - next;
        }
        return value;
    }

    const result = parseExpression();
    if (position !== tokens.length) {
        throw new Error("Enter a valid calculation.");
    }
    return result;
}

function render() {
    expressionDisplay.textContent = expression || "0";
    expressionDisplay.classList.remove("is-error");
    displayLabel.textContent = expression ? "CURRENT CALCULATION" : "READY WHEN YOU ARE";
    previewLabel.textContent = "PREVIEW";
    previewDisplay.textContent = "\u00a0";

    if (!expression) return;

    try {
        const result = calculate(expression);
        previewDisplay.textContent = `= ${formatNumber(result)}`;
    } catch (error) {
        if (error.message === "Cannot divide by zero.") {
            previewDisplay.textContent = "Cannot divide by zero";
        }
    }
}

function showError(message) {
    expressionDisplay.textContent = message;
    expressionDisplay.classList.add("is-error");
    displayLabel.textContent = "THAT DIDN'T WORK";
    previewLabel.textContent = " ";
    previewDisplay.textContent = "\u00a0";
}

function appendValue(value) {
    if (hasError) {
        expression = "";
        hasError = false;
    }

    const operators = ["+", "-", "×", "÷"];
    const lastCharacter = expression.slice(-1);

    if (/^\d$/.test(value)) {
        expression += value;
    } else if (value === ".") {
        const currentNumber = expression.split(/[+\-×÷%]/).pop();
        if (!currentNumber.includes(".")) {
            expression += currentNumber ? "." : "0.";
        }
    } else if (value === "%") {
        if (/\d$/.test(expression)) expression += "%";
    } else if (operators.includes(value)) {
        if (!expression && value === "-") {
            expression = "-";
        } else if (/(?:\d|%|\))$/.test(expression)) {
            expression += value;
        } else if (operators.includes(lastCharacter) && !(value === "-" && ["×", "÷"].includes(lastCharacter))) {
            expression = expression.slice(0, -1) + value;
        } else if ((lastCharacter === "×" || lastCharacter === "÷") && value === "-") {
            expression += value;
        }
    }
    render();
}

function deleteLast() {
    if (hasError) {
        expression = "";
        hasError = false;
    } else {
        expression = expression.slice(0, -1);
    }
    render();
}

function calculateResult() {
    if (!expression) return;

    try {
        const result = formatNumber(calculate(expression));
        const completedExpression = expression;
        history.unshift({ calculation: completedExpression, result });
        history = history.slice(0, 20);
        renderHistory();
        expression = result;
        hasError = false;
        render();
        displayLabel.textContent = "CALCULATION COMPLETE";
        previewLabel.textContent = "ANSWER";
        previewDisplay.textContent = result;
    } catch (error) {
        hasError = true;
        showError(error.message);
    }
}

function renderHistory() {
    historyList.replaceChildren();

    if (history.length === 0) {
        const emptyState = document.createElement("div");
        emptyState.className = "history-empty";
        emptyState.innerHTML = '<span class="history-empty-icon" aria-hidden="true">↗</span><p>Your calculations will<br>find a home here.</p>';
        historyList.append(emptyState);
        return;
    }

    history.forEach(({ calculation, result }) => {
        const entry = document.createElement("button");
        entry.className = "history-entry";
        entry.type = "button";
        entry.setAttribute("aria-label", `${calculation} equals ${result}. Use this result`);

        const calculationText = document.createElement("span");
        calculationText.className = "history-calculation";
        calculationText.textContent = calculation;

        const resultText = document.createElement("span");
        resultText.className = "history-result";
        resultText.textContent = result;

        entry.append(calculationText, resultText);
        entry.addEventListener("click", () => {
            expression = result;
            hasError = false;
            render();
        });
        historyList.append(entry);
    });
}

function handleAction(action) {
    if (action === "clear") {
        expression = "";
        hasError = false;
        render();
    } else if (action === "delete") {
        deleteLast();
    } else if (action === "equals") {
        calculateResult();
    }
}

keypad.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;

    const { action, value } = button.dataset;
    if (action) handleAction(action);
    else appendValue(value);

    button.classList.add("is-pressed");
    window.setTimeout(() => button.classList.remove("is-pressed"), 140);
});

document.addEventListener("keydown", (event) => {
    if (/^\d$/.test(event.key) || event.key === ".") {
        appendValue(event.key);
    } else if (event.key === "+" || event.key === "-") {
        appendValue(event.key);
    } else if (event.key === "*") {
        appendValue("×");
    } else if (event.key === "/") {
        event.preventDefault();
        appendValue("÷");
    } else if (event.key === "%") {
        appendValue("%");
    } else if (event.key === "Enter" || event.key === "=") {
        event.preventDefault();
        calculateResult();
    } else if (event.key === "Backspace") {
        deleteLast();
    } else if (event.key === "Escape" || event.key === "Delete") {
        expression = "";
        hasError = false;
        render();
    }
});

document.querySelector("#clear-history").addEventListener("click", () => {
    history = [];
    renderHistory();
});

render();
renderHistory();