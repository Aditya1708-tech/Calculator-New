/**
 * EduCalc Syntax Analyzer (Parser)
 * Implements the Shunting-Yard Algorithm to generate an Abstract Syntax Tree (AST).
 */

import { TokenType } from './lexer.js';

export class ASTNode {
    constructor(type) {
        this.type = type;
    }
}

export class NumberNode extends ASTNode {
    constructor(value) {
        super('NUMBER');
        this.value = value;
    }
}

export class VariableNode extends ASTNode {
    constructor(name) {
        super('VARIABLE');
        this.name = name;
    }
}

export class BinOpNode extends ASTNode {
    constructor(left, op, right) {
        super('BIN_OP');
        this.left = left;
        this.op = op;
        this.right = right;
    }
}

export class UnaryOpNode extends ASTNode {
    constructor(op, operand) {
        super('UNARY_OP');
        this.op = op;
        this.operand = operand;
    }
}

// Operator Precedence and Associativity definitions
const OPERATORS = {
    '+': { precedence: 1, associativity: 'left' },
    '-': { precedence: 1, associativity: 'left' },
    '*': { precedence: 2, associativity: 'left' },
    '/': { precedence: 2, associativity: 'left' },
    '%': { precedence: 2, associativity: 'left' },
    '^': { precedence: 3, associativity: 'right' },
    'u-': { precedence: 4, associativity: 'right' }, // Unary negative
    'u+': { precedence: 4, associativity: 'right' }, // Unary positive
    '!': { precedence: 5, associativity: 'left' }    // Postfix Factorial
};

export function parse(tokens) {
    const outputStack = [];
    const operatorStack = [];
    
    let expectValue = true; // Flag to identify if a unary operator is possible

    for (let i = 0; i < tokens.length; i++) {
        const token = tokens[i];

        if (token.type === TokenType.NUMBER) {
            outputStack.push(new NumberNode(token.value));
            expectValue = false;
        } 
        else if (token.type === TokenType.VARIABLE) {
            outputStack.push(new VariableNode(token.value));
            expectValue = false;
        } 
        else if (token.type === TokenType.FUNCTION) {
            operatorStack.push(token);
            expectValue = true;
        } 
        else if (token.type === TokenType.LPAREN) {
            operatorStack.push(token);
            expectValue = true;
        } 
        else if (token.type === TokenType.RPAREN) {
            // Pop until left parenthesis is encountered
            while (operatorStack.length > 0 && operatorStack[operatorStack.length - 1].type !== TokenType.LPAREN) {
                applyOperator(operatorStack.pop(), outputStack);
            }
            if (operatorStack.length === 0) {
                throw new Error("Syntax Error: Mismatched parentheses (unmatched closing bracket).");
            }
            operatorStack.pop(); // Pop the '('
            
            // If the top operator is a function, pop and execute it
            if (operatorStack.length > 0 && operatorStack[operatorStack.length - 1].type === TokenType.FUNCTION) {
                applyOperator(operatorStack.pop(), outputStack);
            }
            expectValue = false;
        } 
        else if (token.type === TokenType.OPERATOR) {
            let op = token.value;
            
            // Detect unary operator (+ or -)
            if (expectValue) {
                if (op === '-') {
                    op = 'u-';
                } else if (op === '+') {
                    op = 'u+';
                } else if (op !== '(') {
                    throw new Error(`Syntax Error: Unexpected operator "${op}" at position ${token.position}`);
                }
            }

            // Normal operator precedence logic
            const opInfo = OPERATORS[op];
            
            if (op === '!') {
                // Postfix factorial: high precedence, left-associative, immediate evaluation path
                applyOperator({ type: TokenType.OPERATOR, value: '!' }, outputStack);
            } else {
                while (operatorStack.length > 0) {
                    const topOpToken = operatorStack[operatorStack.length - 1];
                    
                    // Parenthesis stops the pop
                    if (topOpToken.type === TokenType.LPAREN) break;
                    
                    const topOp = topOpToken.value;
                    const topOpInfo = OPERATORS[topOp] || { precedence: 5 }; // Functions have high precedence (5)

                    if (
                        (opInfo.associativity === 'left' && opInfo.precedence <= topOpInfo.precedence) ||
                        (opInfo.associativity === 'right' && opInfo.precedence < topOpInfo.precedence)
                    ) {
                        applyOperator(operatorStack.pop(), outputStack);
                    } else {
                        break;
                    }
                }
                operatorStack.push({ type: TokenType.OPERATOR, value: op });
            }
            expectValue = true;
        }
    }

    // Pop remaining operators from the stack
    while (operatorStack.length > 0) {
        const opToken = operatorStack.pop();
        if (opToken.type === TokenType.LPAREN) {
            throw new Error("Syntax Error: Mismatched parentheses (missing closing bracket).");
        }
        applyOperator(opToken, outputStack);
    }

    if (outputStack.length !== 1) {
        throw new Error("Syntax Error: Invalid expression formulation.");
    }

    return outputStack[0];
}

function applyOperator(opToken, outputStack) {
    const op = opToken.value;

    if (opToken.type === TokenType.FUNCTION) {
        // Functions are unary operators on our stack
        if (outputStack.length < 1) {
            throw new Error(`Syntax Error: Missing argument for function "${op}".`);
        }
        const operand = outputStack.pop();
        outputStack.push(new UnaryOpNode(op, operand));
        return;
    }

    if (op === 'u-' || op === 'u+') {
        if (outputStack.length < 1) {
            throw new Error(`Syntax Error: Missing argument for unary operator.`);
        }
        const operand = outputStack.pop();
        outputStack.push(new UnaryOpNode(op, operand));
    } 
    else if (op === '!') {
        if (outputStack.length < 1) {
            throw new Error(`Syntax Error: Missing argument for factorial operation.`);
        }
        const operand = outputStack.pop();
        outputStack.push(new UnaryOpNode(op, operand));
    } 
    else {
        // Binary operators
        if (outputStack.length < 2) {
            throw new Error(`Syntax Error: Missing operands for binary operator "${op}".`);
        }
        const right = outputStack.pop();
        const left = outputStack.pop();
        outputStack.push(new BinOpNode(left, op, right));
    }
}

// Diagnostic helper: Outputs a visual tree representation of the AST
export function visualizeAST(node, depth = 0) {
    const indent = '  '.repeat(depth);
    if (!node) return 'null';
    
    if (node.type === 'NUMBER') {
        return `${indent}└── Number: ${node.value}\n`;
    }
    if (node.type === 'VARIABLE') {
        return `${indent}└── Var: ${node.name}\n`;
    }
    if (node.type === 'UNARY_OP') {
        let str = `${indent}└── Unary: ${node.op}\n`;
        str += visualizeAST(node.operand, depth + 1);
        return str;
    }
    if (node.type === 'BIN_OP') {
        let str = `${indent}└── BinOp: ${node.op}\n`;
        str += visualizeAST(node.left, depth + 1);
        str += visualizeAST(node.right, depth + 1);
        return str;
    }
    return `${indent}└── Unknown Node\n`;
}
