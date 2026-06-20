/**
 * EduCalc Math Evaluator
 * Recursively traverses the AST and computes the numerical result.
 */

// Helper to compute factorial
function factorial(n) {
    if (n < 0 || !Number.isInteger(n)) {
        throw new Error("Evaluation Error: Factorial is only defined for non-negative integers.");
    }
    if (n === 0 || n === 1) return 1;
    let result = 1;
    for (let i = 2; i <= n; i++) {
        result *= i;
    }
    return result;
}

// Precision helper to eliminate JS floating point inaccuracies (e.g. 0.1 + 0.2)
export function roundToPrecision(value, decimals = 12) {
    if (typeof value !== 'number' || isNaN(value) || !isFinite(value)) return value;
    return parseFloat(value.toFixed(decimals));
}

export function evaluate(node, variables = {}) {
    if (!node) {
        throw new Error("Evaluation Error: Empty AST Node encountered.");
    }

    switch (node.type) {
        case 'NUMBER':
            return node.value;

        case 'VARIABLE': {
            const varName = node.name;
            if (variables[varName] !== undefined) {
                return variables[varName];
            }
            throw new Error(`Evaluation Error: Undefined variable "${varName}".`);
        }

        case 'UNARY_OP': {
            const val = evaluate(node.operand, variables);
            
            switch (node.op) {
                case 'u-':
                    return -val;
                case 'u+':
                    return val;
                case '!':
                    return factorial(val);
                case 'sin':
                    // Convert degrees to radians
                    return Math.sin(val * Math.PI / 180);
                case 'cos':
                    return Math.cos(val * Math.PI / 180);
                case 'tan': {
                    // Check for asymptote values in degrees (90, 270, etc)
                    if (Math.abs(val % 180) === 90) {
                        throw new Error(`Evaluation Error: tan(${val}) is undefined.`);
                    }
                    return Math.tan(val * Math.PI / 180);
                }
                case 'log':
                    if (val <= 0) {
                        throw new Error("Evaluation Error: Logarithm base 10 argument must be positive.");
                    }
                    return Math.log10(val);
                case 'ln':
                    if (val <= 0) {
                        throw new Error("Evaluation Error: Natural logarithm argument must be positive.");
                    }
                    return Math.log(val);
                case 'sqrt':
                    if (val < 0) {
                        throw new Error("Evaluation Error: Square root of a negative number is not defined in real numbers.");
                    }
                    return Math.sqrt(val);
                case 'abs':
                    return Math.abs(val);
                default:
                    throw new Error(`Evaluation Error: Unrecognized function/unary operator "${node.op}".`);
            }
        }

        case 'BIN_OP': {
            const leftVal = evaluate(node.left, variables);
            const rightVal = evaluate(node.right, variables);

            switch (node.op) {
                case '+':
                    return leftVal + rightVal;
                case '-':
                    return leftVal - rightVal;
                case '*':
                    return leftVal * rightVal;
                case '/':
                    if (rightVal === 0) {
                        throw new Error("Evaluation Error: Division by zero.");
                    }
                    return leftVal / rightVal;
                case '%':
                    if (rightVal === 0) {
                        throw new Error("Evaluation Error: Modulo division by zero.");
                    }
                    return leftVal % rightVal;
                case '^':
                    return Math.pow(leftVal, rightVal);
                default:
                    throw new Error(`Evaluation Error: Unrecognized binary operator "${node.op}".`);
            }
        }

        default:
            throw new Error(`Evaluation Error: Unknown AST Node type "${node.type}".`);
    }
}
