/**
 * EduCalc Workspace Orchestrator
 * Main entry point linking navigation, input streams, database storage, and modules.
 */

import { tokenize } from './parser/lexer.js';
import { parse, visualizeAST } from './parser/parser.js';
import { evaluate, roundToPrecision } from './parser/evaluator.js';
import { saveHistory, getHistory, clearHistory, saveVariable, getVariables, clearVariables } from './storage/indexedDB.js';
import { initGraphCanvas, plotEquation, drawGrid } from './ui/canvas.js';
import { initSpeech, toggleSpeechListening } from './ui/speech.js';
import { setupKeyboardShortcuts } from './ui/shortcuts.js';
import { setupMatrixUI } from './modes/matrices.js';

// Application state
let currentMode = 'basic';
let activeVariables = {};
let activeAST = null;

// DOM Elements
const displayInput = document.getElementById('display');
const previewDiv = document.getElementById('expression-preview');
const modeTitle = document.getElementById('current-mode-title');
const navItems = document.querySelectorAll('.nav-menu .nav-item');
const panels = document.querySelectorAll('.keypad-panel');
const sciPad = document.getElementById('scientific-pad');
const stepsBtn = document.getElementById('show-steps-btn');
const stepsViewer = document.getElementById('steps-viewer');
const stepsContent = document.getElementById('steps-content');
const closeStepsBtn = document.getElementById('close-steps');
const errorBanner = document.getElementById('error-banner');
const errorMessage = document.getElementById('error-message');
const worksheetView = document.getElementById('worksheet-view');

// Theme selectors
const themeToggleBtn = document.getElementById('theme-toggle');

// History & Variables selectors
const historyList = document.getElementById('history-list');
const variablesList = document.getElementById('variables-list');

/* ==========================================================================
   INITIALIZATION
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
    // 1. Theme initialization
    const savedTheme = localStorage.getItem('educalc-theme') || 'dark';
    document.documentElement.setAttribute('data-theme', savedTheme);
    updateThemeIcon(savedTheme);

    themeToggleBtn.addEventListener('click', toggleTheme);

    // 2. Set up workspace panels toggling
    navItems.forEach(item => {
        item.addEventListener('click', () => {
            const selectedMode = item.getAttribute('data-mode');
            setMode(selectedMode);
        });
    });

    // 3. Connect keypad buttons (Basic & Scientific)
    setupKeypadButtons();

    // 4. Load Database entries (History & Variables)
    loadDatabaseState();

    // 5. Initialize specialized math modes UI
    setupMatrixUI(handleMatrixResults);
    setupStatisticsUI();
    setupFinancialUI();
    setupUnitConverterUI();
    setupConstantsFormulasUI();

    // 6. Connect dynamic visualizer components
    initGraphCanvas('graph-canvas');
    setupVoiceInput();
    setupKeyboardShortcuts(evaluateCurrentExpression, clearDisplay, toggleKeyboardHelpModal);
    
    // Wire UI components
    document.getElementById('clear-history-btn').addEventListener('click', onClearHistory);
    document.getElementById('clear-vars-btn').addEventListener('click', onClearVariables);
    document.getElementById('clear-graph-btn').addEventListener('click', () => drawGrid());
    document.getElementById('export-history-btn').addEventListener('click', exportHistoryToCSV);
    
    // Steps viewer toggle
    stepsBtn.addEventListener('click', () => stepsViewer.classList.toggle('hidden'));
    closeStepsBtn.addEventListener('click', () => stepsViewer.classList.add('hidden'));

    // Sidebar drawer toggles for small screens
    const sidebarToggle = document.getElementById('sidebar-toggle');
    const sidebarLeft = document.getElementById('sidebar-left');
    sidebarToggle.addEventListener('click', () => sidebarLeft.classList.toggle('open'));

    // Modal close listeners
    document.getElementById('keyboard-help-btn').addEventListener('click', toggleKeyboardHelpModal);
    document.getElementById('close-modal-btn').addEventListener('click', toggleKeyboardHelpModal);
    
    // Live parsing update on key input
    displayInput.addEventListener('input', updateExpressionPreview);
});

/* ==========================================================================
   MODE CONTROL
   ========================================================================== */

function setMode(mode) {
    currentMode = mode;
    
    // Highlight sidebar
    navItems.forEach(item => {
        if (item.getAttribute('data-mode') === mode) {
            item.classList.add('active');
        } else {
            item.classList.remove('active');
        }
    });

    // Toggle specific keypads view
    panels.forEach(panel => panel.classList.remove('active'));

    // Reset visibility configurations
    sciPad.classList.remove('show');
    errorMessage.textContent = '';
    errorBanner.classList.add('hidden');
    displayInput.disabled = false;

    // Handle header labels and custom panels
    switch (mode) {
        case 'basic':
            modeTitle.textContent = 'Basic Calculator';
            document.getElementById('keypad-basic-scientific').classList.add('active');
            break;
            
        case 'scientific':
            modeTitle.textContent = 'Scientific Calculator';
            document.getElementById('keypad-basic-scientific').classList.add('active');
            sciPad.classList.add('show');
            break;
            
        case 'graphing':
            modeTitle.textContent = '2D Equation Grapher';
            document.getElementById('keypad-basic-scientific').classList.add('active');
            sciPad.classList.add('show');
            displayInput.placeholder = "e.g. y = x^2 - 4*x + 3";
            break;
            
        case 'matrices':
            modeTitle.textContent = 'Linear Algebra Matrix Solver';
            document.getElementById('panel-matrices').classList.add('active');
            displayInput.disabled = true;
            break;
            
        case 'statistics':
            modeTitle.textContent = 'Statistical Analysis Workspace';
            document.getElementById('panel-statistics').classList.add('active');
            displayInput.disabled = true;
            break;
            
        case 'financial':
            modeTitle.textContent = 'Financial Formulas Suite';
            document.getElementById('panel-financial').classList.add('active');
            displayInput.disabled = true;
            break;
            
        case 'units':
            modeTitle.textContent = 'Dynamic Unit Converter';
            document.getElementById('panel-units').classList.add('active');
            displayInput.disabled = true;
            break;
            
        case 'formulas':
            modeTitle.textContent = 'Formulas & Constants Registry';
            document.getElementById('panel-formulas').classList.add('active');
            break;
    }
}

/* ==========================================================================
   THEME SWITCHER
   ========================================================================== */

function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    
    document.documentElement.setAttribute('data-theme', newTheme);
    localStorage.setItem('educalc-theme', newTheme);
    updateThemeIcon(newTheme);
    
    // Draw canvas coordinates with matching theme lines
    drawGrid();
}

function updateThemeIcon(theme) {
    const icon = themeToggleBtn.querySelector('i');
    if (theme === 'dark') {
        icon.className = 'fa-solid fa-sun';
    } else {
        icon.className = 'fa-solid fa-moon';
    }
}

/* ==========================================================================
   DATABASE MANAGEMENT & DATA SYNC
   ========================================================================== */

async function loadDatabaseState() {
    try {
        // Fetch variables
        activeVariables = await getVariables();
        renderVariablesList();

        // Fetch logs history
        const logs = await getHistory();
        renderHistoryList(logs);
    } catch (e) {
        console.error("Database logs loading failed:", e);
    }
}

function renderVariablesList() {
    variablesList.innerHTML = '';
    const keys = Object.keys(activeVariables);
    
    if (keys.length === 0) {
        variablesList.innerHTML = '<div class="no-vars-msg">No custom variables defined. Declare variables in input (e.g., <code>x = 42</code>).</div>';
        return;
    }

    keys.forEach(name => {
        const item = document.createElement('div');
        item.className = 'variable-item';
        item.innerHTML = `
            <span class="var-name">${name}</span>
            <span class="var-val">${activeVariables[name]}</span>
        `;
        variablesList.appendChild(item);
    });
}

function renderHistoryList(historyData) {
    historyList.innerHTML = '';
    if (historyData.length === 0) {
        historyList.innerHTML = '<div class="no-vars-msg">History log is empty. Complete a calculation to see logs here.</div>';
        return;
    }

    historyData.forEach(item => {
        const card = document.createElement('div');
        card.className = 'history-card';
        
        let noteHtml = item.note ? `<div class="hist-note"><i class="fa-solid fa-tag"></i> ${item.note}</div>` : '';
        
        card.innerHTML = `
            <div class="hist-expr">${item.expression}</div>
            <div class="hist-res">${item.result}</div>
            ${noteHtml}
        `;
        
        // Clicking load value back to input display
        card.addEventListener('click', () => {
            if (!displayInput.disabled) {
                // If it's a assignment like x = 5, load variables, else expression
                if (item.expression.includes('=')) {
                    displayInput.value = item.expression.split('=')[0].trim();
                } else {
                    displayInput.value = item.expression;
                }
                displayInput.focus();
                updateExpressionPreview();
            }
        });
        
        historyList.appendChild(card);
    });
}

async function onClearHistory() {
    if (confirm("Are you sure you want to clear all history entries?")) {
        await clearHistory();
        loadDatabaseState();
    }
}

async function onClearVariables() {
    if (confirm("Are you sure you want to delete all custom variables?")) {
        await clearVariables();
        loadDatabaseState();
    }
}

/* ==========================================================================
   INPUTS & PREVIEW CONTROLS
   ========================================================================== */

function setupKeypadButtons() {
    // Basic digits and actions click mappings
    const keys = document.querySelectorAll('.basic-grid button, .sci-operators button');
    keys.forEach(btn => {
        btn.addEventListener('click', () => {
            const val = btn.getAttribute('data-val');
            const action = btn.getAttribute('data-action');

            if (val) {
                insertText(val);
            } else if (action) {
                handleScientificAction(action);
            } else if (btn.id === 'clear') {
                clearDisplay();
            } else if (btn.id === 'backspace') {
                handleBackspace();
            } else if (btn.id === 'plus-minus') {
                handlePlusMinus();
            } else if (btn.id === 'equal') {
                evaluateCurrentExpression();
            }
        });
    });
}

function insertText(text) {
    const start = displayInput.selectionStart;
    const end = displayInput.selectionEnd;
    const currentVal = displayInput.value;

    displayInput.value = currentVal.substring(0, start) + text + currentVal.substring(end);
    displayInput.selectionStart = displayInput.selectionEnd = start + text.length;
    displayInput.focus();
    updateExpressionPreview();
}

function handleBackspace() {
    const start = displayInput.selectionStart;
    const end = displayInput.selectionEnd;
    const currentVal = displayInput.value;

    if (start === end && start > 0) {
        displayInput.value = currentVal.substring(0, start - 1) + currentVal.substring(start);
        displayInput.selectionStart = displayInput.selectionEnd = start - 1;
    } else {
        displayInput.value = currentVal.substring(0, start) + currentVal.substring(end);
        displayInput.selectionStart = displayInput.selectionEnd = start;
    }
    displayInput.focus();
    updateExpressionPreview();
}

function handlePlusMinus() {
    let val = displayInput.value;
    if (val.startsWith('-')) {
        displayInput.value = val.substring(1);
    } else {
        displayInput.value = '-' + val;
    }
    displayInput.focus();
    updateExpressionPreview();
}

function clearDisplay() {
    displayInput.value = '';
    previewDiv.textContent = '';
    stepsBtn.disabled = true;
    stepsViewer.classList.add('hidden');
    errorMessage.textContent = '';
    errorBanner.classList.add('hidden');
    displayInput.focus();
}

function handleScientificAction(action) {
    // For scientific operations like "sin", insert "sin(" for user convenience
    insertText(`${action}(`);
}

// Live math parse preview
function updateExpressionPreview() {
    const query = displayInput.value.trim();
    if (!query) {
        previewDiv.textContent = '';
        stepsBtn.disabled = true;
        errorMessage.textContent = '';
        errorBanner.classList.add('hidden');
        return;
    }

    // Skip variable equations validation in raw preview
    if (query.includes('=')) {
        previewDiv.textContent = 'Variable Assignment';
        stepsBtn.disabled = true;
        return;
    }

    try {
        const tokens = tokenize(query);
        const ast = parse(tokens);
        
        // Generate AST structure representation for steps viewer
        stepsContent.textContent = visualizeAST(ast);
        stepsBtn.disabled = false;
        errorBanner.classList.add('hidden');

        // Render equations live on graphing canvas if mode is selected
        if (currentMode === 'graphing') {
            plotEquation(query, activeVariables);
        }

        // Live solve
        const val = evaluate(ast, activeVariables);
        previewDiv.textContent = `= ${roundToPrecision(val)}`;
    } catch (err) {
        // Silently capture errors during active typing in preview
        previewDiv.textContent = '...';
        stepsBtn.disabled = true;
    }
}

/* ==========================================================================
   FORMULA PARSING & MATHEMATICS EXECUTION
   ========================================================================== */

async function evaluateCurrentExpression() {
    const inputStr = displayInput.value.trim();
    if (!inputStr) return;

    try {
        errorMessage.textContent = '';
        errorBanner.classList.add('hidden');

        // 1. Variable Assignment handling: (e.g. "x = 42 + sin(30)")
        if (inputStr.includes('=')) {
            const parts = inputStr.split('=');
            if (parts.length !== 2) throw new Error("Syntax Error: Invalid variable declaration.");
            
            const varName = parts[0].trim();
            const exprStr = parts[1].trim();

            if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(varName)) {
                throw new Error("Syntax Error: Variable names must start with a letter and contain only alphanumeric symbols.");
            }

            const tokens = tokenize(exprStr);
            const ast = parse(tokens);
            const val = evaluate(ast, activeVariables);
            const finalVal = roundToPrecision(val);

            // Save variables to state & indexedDB
            activeVariables[varName] = finalVal;
            await saveVariable(varName, finalVal);
            
            // Append result to notebook view
            appendWorksheetRow(inputStr, `Assigned ${varName} = ${finalVal}`);
            
            // Add variable assignment to history
            await saveHistory(inputStr, finalVal.toString(), `Variable Assignment: ${varName}`);
            
            clearDisplay();
            loadDatabaseState();
            return;
        }

        // 2. Standard math expression evaluation
        const tokens = tokenize(inputStr);
        const ast = parse(tokens);
        const result = evaluate(ast, activeVariables);
        const finalResult = roundToPrecision(result);

        // Update database history
        await saveHistory(inputStr, finalResult.toString(), currentMode === 'graphing' ? 'Graph Plot Point' : '');
        
        // Print row to live worksheet scroll view
        appendWorksheetRow(inputStr, finalResult.toString());

        // Focus and load back output inside display
        displayInput.value = finalResult.toString();
        displayInput.select();
        
        loadDatabaseState();
    } catch (err) {
        errorMessage.textContent = err.message;
        errorBanner.classList.remove('hidden');
    }
}

function appendWorksheetRow(expr, res) {
    const row = document.createElement('div');
    row.className = 'worksheet-row';
    row.innerHTML = `
        <div class="row-expr">> ${expr}</div>
        <div class="row-result">${res}</div>
    `;

    // Remove welcome card if visible
    const welcome = worksheetView.querySelector('.worksheet-welcome');
    if (welcome) {
        worksheetView.innerHTML = '';
    }

    worksheetView.appendChild(row);
    worksheetView.scrollTop = worksheetView.scrollHeight;
}

/* ==========================================================================
   VOICE MICROPHONE INPUT
   ========================================================================== */

function setupVoiceInput() {
    const micBtn = document.getElementById('voice-calc-btn');
    
    const success = initSpeech(
        (mathStr, originalTranscript) => {
            // Result Callback
            displayInput.value = mathStr;
            displayInput.focus();
            updateExpressionPreview();
            
            // Log voice command in worksheet
            appendWorksheetRow(`Voice: "${originalTranscript}"`, mathStr);
        },
        (isListening) => {
            // State Callback
            if (isListening) {
                micBtn.classList.add('recording');
                micBtn.title = "Listening... Speak equation.";
            } else {
                micBtn.classList.remove('recording');
                micBtn.title = "Voice Input (Speech-to-Math)";
            }
        }
    );

    if (success) {
        micBtn.addEventListener('click', toggleSpeechListening);
    } else {
        micBtn.style.display = 'none'; // Hide microphone if Web Speech is not supported
    }
}

/* ==========================================================================
   SPECIALIZED MODES LOGIC
   ========================================================================== */

// 1. Matrices
function handleMatrixResults(operation, formattedResult) {
    appendWorksheetRow(operation, `<pre style="font-family: var(--font-mono); text-align: left; font-size: 0.85rem;">${formattedResult}</pre>`);
}

// 2. Statistics Suite
function setupStatisticsUI() {
    const calculateBtn = document.getElementById('stats-calc');
    const clearBtn = document.getElementById('stats-clear');
    const inputArea = document.getElementById('stats-input');
    const resultsPanel = document.getElementById('stats-results-panel');

    calculateBtn.addEventListener('click', () => {
        const valStr = inputArea.value.trim();
        if (!valStr) {
            alert("Please input values first.");
            return;
        }

        // Tokenize comma strings
        const numArr = valStr.split(',')
            .map(v => parseFloat(v.trim()))
            .filter(v => !isNaN(v));

        if (numArr.length === 0) {
            alert("No valid numerical inputs found in dataset.");
            return;
        }

        // Computations
        const count = numArr.length;
        const min = Math.min(...numArr);
        const max = Math.max(...numArr);
        
        // Mean
        const mean = numArr.reduce((sum, v) => sum + v, 0) / count;
        
        // Median
        const sorted = [...numArr].sort((a, b) => a - b);
        const mid = Math.floor(count / 2);
        const median = count % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

        // Mode
        const frequencies = {};
        let maxFreq = 0;
        let modes = [];
        numArr.forEach(v => {
            frequencies[v] = (frequencies[v] || 0) + 1;
            if (frequencies[v] > maxFreq) {
                maxFreq = frequencies[v];
            }
        });
        
        for (const num in frequencies) {
            if (frequencies[num] === maxFreq && maxFreq > 1) {
                modes.push(num);
            }
        }
        const modeStr = modes.length > 0 ? modes.join(', ') : 'No unique mode';

        // Variance
        const variance = numArr.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / count;
        
        // Std Dev
        const stdDev = Math.sqrt(variance);

        // Update UI Results
        document.getElementById('stat-mean').textContent = roundToPrecision(mean, 4);
        document.getElementById('stat-median').textContent = roundToPrecision(median, 4);
        document.getElementById('stat-mode').textContent = modeStr;
        document.getElementById('stat-stddev').textContent = roundToPrecision(stdDev, 4);
        document.getElementById('stat-variance').textContent = roundToPrecision(variance, 4);
        document.getElementById('stat-minmax').textContent = `${min} / ${max}`;
        document.getElementById('stat-count').textContent = count;

        resultsPanel.classList.remove('hidden');

        // Log results in Worksheet view
        appendWorksheetRow(`Stats Analysis (N=${count})`, `Mean: ${roundToPrecision(mean, 4)}, StdDev: ${roundToPrecision(stdDev, 4)}`);
    });

    clearBtn.addEventListener('click', () => {
        inputArea.value = '';
        resultsPanel.classList.add('hidden');
    });
}

// 3. Financial Computations
function setupFinancialUI() {
    const tabs = document.querySelectorAll('.finance-tab');
    const computeBtn = document.getElementById('finance-calculate');
    const resultsPanel = document.getElementById('finance-results-panel');
    const val1 = document.getElementById('fin-val-1');
    const val2 = document.getElementById('fin-val-2');
    const val3 = document.getElementById('fin-val-3');
    
    let activeTab = 'emi';

    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            activeTab = tab.getAttribute('data-tab');
            resultsPanel.classList.add('hidden');

            // Swap labels dynamically
            if (activeTab === 'emi') {
                document.getElementById('lbl-fin-1').textContent = 'Principal Amount ($)';
                document.getElementById('lbl-fin-2').textContent = 'Annual Interest Rate (%)';
                document.getElementById('lbl-fin-3').textContent = 'Tenure (Years)';
                val1.value = 100000;
                val2.value = 8.5;
                val3.value = 5;
            } else if (activeTab === 'ci') {
                document.getElementById('lbl-fin-1').textContent = 'Principal Invested ($)';
                document.getElementById('lbl-fin-2').textContent = 'Annual Return Rate (%)';
                document.getElementById('lbl-fin-3').textContent = 'Duration (Years)';
                val1.value = 50000;
                val2.value = 10;
                val3.value = 10;
            } else if (activeTab === 'sip') {
                document.getElementById('lbl-fin-1').textContent = 'Monthly Deposit ($)';
                document.getElementById('lbl-fin-2').textContent = 'Expected Growth Rate (%)';
                document.getElementById('lbl-fin-3').textContent = 'Time Period (Years)';
                val1.value = 5000;
                val2.value = 12;
                val3.value = 15;
            }
        });
    });

    computeBtn.addEventListener('click', () => {
        const p = parseFloat(val1.value);
        const r = parseFloat(val2.value);
        const n = parseFloat(val3.value);

        if (isNaN(p) || isNaN(r) || isNaN(n)) {
            alert("Please input valid rates and amounts.");
            return;
        }

        let mainRes = 0;
        let subRes = 0;

        if (activeTab === 'emi') {
            // EMI Formula: [P x r x (1+r)^N]/[(1+r)^N-1]
            const monthlyRate = (r / 12) / 100;
            const months = n * 12;
            const emi = (p * monthlyRate * Math.pow(1 + monthlyRate, months)) / (Math.pow(1 + monthlyRate, months) - 1);
            const totalRepay = emi * months;
            const interest = totalRepay - p;

            document.getElementById('fin-res-title').textContent = 'Monthly EMI';
            document.getElementById('fin-res-value').textContent = `$${roundToPrecision(emi, 2)}`;
            document.getElementById('fin-res-sub-title').textContent = 'Total Interest Payable';
            document.getElementById('fin-res-sub-value').textContent = `$${roundToPrecision(interest, 2)}`;
            
            appendWorksheetRow(`EMI calculation ($${p} @ ${r}% for ${n} yrs)`, `EMI: $${roundToPrecision(emi, 2)} / month`);
        } 
        else if (activeTab === 'ci') {
            // CI Formula: A = P(1 + r/100)^t
            const amount = p * Math.pow(1 + (r / 100), n);
            const interestEarned = amount - p;

            document.getElementById('fin-res-title').textContent = 'Total Maturity Amount';
            document.getElementById('fin-res-value').textContent = `$${roundToPrecision(amount, 2)}`;
            document.getElementById('fin-res-sub-title').textContent = 'Interest Earned';
            document.getElementById('fin-res-sub-value').textContent = `$${roundToPrecision(interestEarned, 2)}`;

            appendWorksheetRow(`Compound Interest ($${p} @ ${r}% for ${n} yrs)`, `Maturity: $${roundToPrecision(amount, 2)}`);
        } 
        else if (activeTab === 'sip') {
            // SIP Formula: M = P × [ ( (1 + i)^n - 1 ) / i ] × (1 + i)
            const monthlyGrowth = (r / 12) / 100;
            const monthsCount = n * 12;
            const maturityValue = p * ((Math.pow(1 + monthlyGrowth, monthsCount) - 1) / monthlyGrowth) * (1 + monthlyGrowth);
            const investedAmount = p * monthsCount;
            const earnings = maturityValue - investedAmount;

            document.getElementById('fin-res-title').textContent = 'Future Maturity Value';
            document.getElementById('fin-res-value').textContent = `$${roundToPrecision(maturityValue, 2)}`;
            document.getElementById('fin-res-sub-title').textContent = 'Total Wealth Gained';
            document.getElementById('fin-res-sub-value').textContent = `$${roundToPrecision(earnings, 2)}`;

            appendWorksheetRow(`SIP Investment ($${p}/mo @ ${r}% for ${n} yrs)`, `Wealth: $${roundToPrecision(maturityValue, 2)}`);
        }

        resultsPanel.classList.remove('hidden');
    });
}

// 4. Units Converter
function setupUnitConverterUI() {
    const categorySelect = document.getElementById('unit-category');
    const fromInput = document.getElementById('unit-from-val');
    const toInput = document.getElementById('unit-to-val');
    const fromType = document.getElementById('unit-from-type');
    const toType = document.getElementById('unit-to-type');

    // Unit conversion metrics relative to standard base units
    const conversionRatios = {
        length: {
            m: 1,
            km: 1000,
            cm: 0.01,
            mm: 0.001,
            inch: 0.0254,
            feet: 0.3048,
            yard: 0.9144,
            mile: 1609.34
        },
        mass: {
            kg: 1,
            g: 0.001,
            mg: 0.000001,
            lb: 0.453592,
            oz: 0.0283495
        },
        temp: {
            // Temperature requires unique offsets, handled manually below
            c: 'c',
            f: 'f',
            k: 'k'
        },
        area: {
            'sq m': 1,
            'sq km': 1000000,
            acre: 4046.86,
            hectare: 10000
        },
        data: {
            B: 1,
            KB: 1024,
            MB: 1048576,
            GB: 1073741824,
            TB: 1099511627776
        }
    };

    function populateUnitTypes() {
        const cat = categorySelect.value;
        const units = Object.keys(conversionRatios[cat]);
        
        fromType.innerHTML = '';
        toType.innerHTML = '';

        units.forEach(unit => {
            const opt1 = document.createElement('option');
            opt1.value = unit;
            opt1.textContent = unit;
            const opt2 = opt1.cloneNode(true);
            
            fromType.appendChild(opt1);
            toType.appendChild(opt2);
        });

        // Set default offsets to check variations
        if (units.length > 1) {
            toType.selectedIndex = 1;
        }
        runConversion();
    }

    function runConversion() {
        const cat = categorySelect.value;
        const val = parseFloat(fromInput.value);
        if (isNaN(val)) {
            toInput.value = '';
            return;
        }

        const fromUnit = fromType.value;
        const toUnit = toType.value;

        // Custom Temperature logic
        if (cat === 'temp') {
            let celsiusVal = 0;
            if (fromUnit === 'c') celsiusVal = val;
            else if (fromUnit === 'f') celsiusVal = (val - 32) * 5/9;
            else if (fromUnit === 'k') celsiusVal = val - 273.15;

            let finalVal = 0;
            if (toUnit === 'c') finalVal = celsiusVal;
            else if (toUnit === 'f') finalVal = (celsiusVal * 9/5) + 32;
            else if (toUnit === 'k') finalVal = celsiusVal + 273.15;

            toInput.value = roundToPrecision(finalVal, 4);
            return;
        }

        // Standard multiplicative conversions
        const fromRatio = conversionRatios[cat][fromUnit];
        const toRatio = conversionRatios[cat][toUnit];

        // Translate to standard base scale
        const baseValue = val * fromRatio;
        const converted = baseValue / toRatio;

        toInput.value = roundToPrecision(converted, 6);
    }

    categorySelect.addEventListener('change', populateUnitTypes);
    fromInput.addEventListener('input', runConversion);
    fromType.addEventListener('change', runConversion);
    toType.addEventListener('change', runConversion);

    // Run first baseline population
    populateUnitTypes();
}

// 5. Formulas and Constants
function setupConstantsFormulasUI() {
    const constContainer = document.getElementById('constant-buttons-list');
    const formulaContainer = document.getElementById('academic-formulas-list');

    const constants = [
        { name: 'c (Light Speed)', value: '299792458', symbol: 'c', desc: 'm/s' },
        { name: 'h (Planck)', value: '6.626e-34', symbol: 'h', desc: 'J·s' },
        { name: 'N_A (Avogadro)', value: '6.022e23', symbol: 'N_A', desc: 'mol⁻¹' },
        { name: 'G (Gravity)', value: '6.674e-11', symbol: 'G', desc: 'm³/kg·s²' },
        { name: 'R (Gas Constant)', value: '8.314', symbol: 'R', desc: 'J/mol·K' },
        { name: 'g (Earth Grav)', value: '9.80665', symbol: 'g', desc: 'm/s²' }
    ];

    const formulas = [
        { title: 'Circle Area', formula: 'pi * r^2' },
        { title: 'Einstein Energy', formula: 'm * c^2' },
        { title: 'Kinetic Energy', formula: '0.5 * m * v^2' },
        { title: 'Quadratic Equation', formula: '(-b + sqrt(b^2 - 4*a*c)) / (2*a)' },
        { title: 'Ohm\'s Law', formula: 'I * R' }
    ];

    constants.forEach(c => {
        const btn = document.createElement('button');
        btn.className = 'btn-const';
        btn.innerHTML = `
            <span>${c.symbol}</span>
            <span>${c.desc}</span>
        `;
        btn.title = `${c.name} = ${c.value}`;
        btn.addEventListener('click', () => {
            if (!displayInput.disabled) {
                insertText(c.value);
            }
        });
        constContainer.appendChild(btn);
    });

    formulas.forEach(f => {
        const item = document.createElement('div');
        item.className = 'formula-item';
        item.innerHTML = `
            <span>${f.title}</span>
            <code>${f.formula}</code>
        `;
        item.addEventListener('click', () => {
            if (!displayInput.disabled) {
                // If it is a complex formula like Quadratic, copy to input
                displayInput.value = f.formula;
                displayInput.focus();
                updateExpressionPreview();
            }
        });
        formulaContainer.appendChild(item);
    });
}

/* ==========================================================================
   EXPORT DATA & HELPER UTILITIES
   ========================================================================== */

function exportHistoryToCSV() {
    getHistory().then(historyLogs => {
        if (historyLogs.length === 0) {
            alert("No history logs to export.");
            return;
        }

        let csvContent = "data:text/csv;charset=utf-8,ID,Timestamp,Expression,Result,Notes\n";
        
        historyLogs.forEach((item, index) => {
            const cleanExpr = item.expression.replace(/"/g, '""');
            const cleanRes = item.result.replace(/"/g, '""');
            const cleanNote = item.note.replace(/"/g, '""');
            
            csvContent += `${index + 1},"${item.timestamp}","${cleanExpr}","${cleanRes}","${cleanNote}"\n`;
        });

        const encodedUri = encodeURI(csvContent);
        const link = document.createElement("a");
        link.setAttribute("href", encodedUri);
        link.setAttribute("download", "educalc_workspace_history.csv");
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    });
}

function toggleKeyboardHelpModal() {
    const modal = document.getElementById('keyboard-modal');
    modal.classList.toggle('hidden');
}
