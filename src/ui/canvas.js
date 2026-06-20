/**
 * EduCalc 2D Graph Visualizer Engine
 * Plots single-variable algebraic functions (e.g., y = x^2 - 4) on HTML5 Canvas.
 */

import { tokenize } from '../parser/lexer.js';
import { parse } from '../parser/parser.js';
import { evaluate } from '../parser/evaluator.js';

let canvas = null;
let ctx = null;

// Scale parameters
const xMin = -10;
const xMax = 10;
const yMin = -10;
const yMax = 10;

export function initGraphCanvas(canvasElementId) {
    canvas = document.getElementById(canvasElementId);
    if (!canvas) return;
    
    ctx = canvas.getContext('2d');
    
    // Scale canvas for high-DPI displays
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * window.devicePixelRatio;
    canvas.height = rect.height * window.devicePixelRatio;
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
    
    drawGrid();
}

// Clear canvas and draw coordinates grid
export function drawGrid() {
    if (!ctx || !canvas) return;

    const width = canvas.width / window.devicePixelRatio;
    const height = canvas.height / window.devicePixelRatio;

    ctx.clearRect(0, 0, width, height);
    
    // Colors based on page theme (detected dynamically)
    const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
    const gridColor = isDark ? 'rgba(255, 255, 255, 0.05)' : 'rgba(0, 0, 0, 0.05)';
    const axisColor = isDark ? 'rgba(255, 255, 255, 0.3)' : 'rgba(0, 0, 0, 0.3)';
    const textColor = isDark ? 'rgba(255, 255, 255, 0.4)' : 'rgba(0, 0, 0, 0.4)';

    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;

    // Draw vertical grid lines and ticks
    for (let x = xMin; x <= xMax; x++) {
        const px = toPixelX(x, width);
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
        ctx.stroke();

        // Draw x-axis labels
        if (x !== 0) {
            ctx.fillStyle = textColor;
            ctx.font = '9px monospace';
            ctx.fillText(x.toString(), px - 4, toPixelY(0, height) + 12);
        }
    }

    // Draw horizontal grid lines and ticks
    for (let y = yMin; y <= yMax; y++) {
        const py = toPixelY(y, height);
        ctx.beginPath();
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
        ctx.stroke();

        // Draw y-axis labels
        if (y !== 0) {
            ctx.fillStyle = textColor;
            ctx.font = '9px monospace';
            ctx.fillText(y.toString(), toPixelX(0, width) - 14, py + 3);
        }
    }

    // Draw primary axes
    ctx.strokeStyle = axisColor;
    ctx.lineWidth = 1.5;

    // X-Axis
    const yAxisZero = toPixelY(0, height);
    ctx.beginPath();
    ctx.moveTo(0, yAxisZero);
    ctx.lineTo(width, yAxisZero);
    ctx.stroke();

    // Y-Axis
    const xAxisZero = toPixelX(0, width);
    ctx.beginPath();
    ctx.moveTo(xAxisZero, 0);
    ctx.lineTo(xAxisZero, height);
    ctx.stroke();
    
    // Label origin
    ctx.fillStyle = textColor;
    ctx.font = '9px monospace';
    ctx.fillText('0', xAxisZero - 10, yAxisZero + 12);
}

// Convert math coordinate to canvas pixel coordinate
function toPixelX(x, width) {
    return ((x - xMin) / (xMax - xMin)) * width;
}

function toPixelY(y, height) {
    return height - (((y - yMin) / (yMax - yMin)) * height);
}

// Convert canvas pixel back to math coordinate
function toMathX(px, width) {
    return xMin + (px / width) * (xMax - xMin);
}

// Plot a mathematical expression (e.g. "x^2 - 2*x")
export function plotEquation(equationStr, baseVariables = {}) {
    if (!ctx || !canvas) return false;

    // Redraw grid first
    drawGrid();

    const width = canvas.width / window.devicePixelRatio;
    const height = canvas.height / window.devicePixelRatio;

    // Clean equation from "y =" prefixes
    let cleanEq = equationStr.replace(/^y\s*=\s*/i, '').trim();
    if (!cleanEq) return false;

    let ast;
    try {
        const tokens = tokenize(cleanEq);
        ast = parse(tokens);
    } catch (e) {
        console.warn('Plot parsing failed:', e.message);
        return false; // Silently fail since equation is in progress
    }

    // Draw curve
    ctx.strokeStyle = '#14b8a6'; // Cyan curve
    ctx.lineWidth = 2.5;
    ctx.beginPath();

    let started = false;
    const variables = { ...baseVariables };

    // Scan across pixel width to plot lines
    for (let px = 0; px <= width; px += 2) {
        const xVal = toMathX(px, width);
        variables['x'] = xVal; // Inject x dynamic value

        try {
            const yVal = evaluate(ast, variables);
            
            if (typeof yVal === 'number' && !isNaN(yVal) && isFinite(yVal)) {
                const py = toPixelY(yVal, height);
                
                // Do not draw lines off-screen vertically to prevent rendering artifacts
                if (py >= -50 && py <= height + 50) {
                    if (!started) {
                        ctx.moveTo(px, py);
                        started = true;
                    } else {
                        ctx.lineTo(px, py);
                    }
                } else {
                    started = false; // Break line path if it goes too far off-screen
                }
            } else {
                started = false; // Break line path for invalid numbers
            }
        } catch (err) {
            // Evaluator errors (e.g. log(-ve) or div/0) simply skip drawing that point
            started = false;
        }
    }
    ctx.stroke();
    return true;
}
