/**
 * EduCalc Lexical Analyzer (Lexer)
 * Breaks down raw mathematical expression strings into token arrays.
 */

export const TokenType = {
    NUMBER: 'NUMBER',
    OPERATOR: 'OPERATOR',
    FUNCTION: 'FUNCTION',
    VARIABLE: 'VARIABLE',
    LPAREN: 'LPAREN',
    RPAREN: 'RPAREN',
    COMMA: 'COMMA'
};

export class Token {
    constructor(type, value, position) {
        this.type = type;
        this.value = value;
        this.position = position;
    }
}

const FUNCTIONS = new Set(['sin', 'cos', 'tan', 'log', 'ln', 'sqrt', 'fact', 'abs']);
const CONSTANTS = new Set(['pi', 'e']);

export function tokenize(expression) {
    const tokens = [];
    let i = 0;
    
    // Normalize operators from display characters to standard ones
    let normalized = expression
        .replace(/÷/g, '/')
        .replace(/×/g, '*')
        .replace(/−/g, '-')
        .trim();

    while (i < normalized.length) {
        const char = normalized[i];

        // 1. Skip whitespace
        if (/\s/.test(char)) {
            i++;
            continue;
        }

        // 2. Parentheses
        if (char === '(') {
            tokens.push(new Token(TokenType.LPAREN, '(', i));
            i++;
            continue;
        }
        if (char === ')') {
            tokens.push(new Token(TokenType.RPAREN, ')', i));
            i++;
            continue;
        }

        // 3. Comma (for multi-argument functions, if any)
        if (char === ',') {
            tokens.push(new Token(TokenType.COMMA, ',', i));
            i++;
            continue;
        }

        // 4. Operators: +, -, *, /, %, ^, !
        if (['+', '-', '*', '/', '%', '^', '!'].includes(char)) {
            tokens.push(new Token(TokenType.OPERATOR, char, i));
            i++;
            continue;
        }

        // 5. Numbers (including decimals)
        if (/\d/.test(char) || (char === '.' && i + 1 < normalized.length && /\d/.test(normalized[i + 1]))) {
            let value = '';
            let startPos = i;
            while (i < normalized.length && (/\d/.test(normalized[i]) || normalized[i] === '.')) {
                value += normalized[i];
                i++;
            }
            // Validate double decimals (e.g. 5.5.5)
            if ((value.match(/\./g) || []).length > 1) {
                throw new Error(`Syntax Error: Invalid number "${value}" at position ${startPos}`);
            }
            tokens.push(new Token(TokenType.NUMBER, parseFloat(value), startPos));
            continue;
        }

        // 6. Words: Functions, Constants, and Variables
        if (/[a-zA-Z]/.test(char)) {
            let value = '';
            let startPos = i;
            while (i < normalized.length && /[a-zA-Z0-9]/.test(normalized[i])) {
                value += normalized[i];
                i++;
            }

            // Lowercase standard constants/functions
            const lowerValue = value.toLowerCase();
            
            if (FUNCTIONS.has(lowerValue)) {
                tokens.push(new Token(TokenType.FUNCTION, lowerValue, startPos));
            } else if (CONSTANTS.has(lowerValue)) {
                // Constants are treated as numbers with fixed values in the evaluator, 
                // but we can pass them as numbers here for convenience or keep as variables.
                // Let's treat constants as unique variables so evaluator expands them,
                // or tokenise as number directly. Let's tokenize as NUMBER for simplicity.
                const constVal = lowerValue === 'pi' ? Math.PI : Math.E;
                tokens.push(new Token(TokenType.NUMBER, constVal, startPos));
            } else {
                // Otherwise, treat as variable (e.g. x, y, a, b)
                tokens.push(new Token(TokenType.VARIABLE, value, startPos));
            }
            continue;
        }

        // If we reach here, it's an unrecognized character
        throw new Error(`Syntax Error: Unrecognized character "${char}" at position ${i}`);
    }

    return tokens;
}
