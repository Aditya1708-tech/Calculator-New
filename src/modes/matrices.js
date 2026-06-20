/**
 * EduCalc Matrix & Linear Algebra Solver
 * Handles rendering, cell extraction, and computations (det, inverse, multiply).
 */

export function setupMatrixUI(onMatrixResult) {
    const matrixAGrid = document.getElementById('matrix-a-grid');
    const matrixBGrid = document.getElementById('matrix-b-grid');
    
    const rowsAInput = document.getElementById('matrix-a-rows');
    const colsAInput = document.getElementById('matrix-a-cols');
    const rowsBInput = document.getElementById('matrix-b-rows');
    const colsBInput = document.getElementById('matrix-b-cols');

    // Initialization grids
    renderGrid(matrixAGrid, parseInt(rowsAInput.value), parseInt(colsAInput.value), 'a');
    renderGrid(matrixBGrid, parseInt(rowsBInput.value), parseInt(colsBInput.value), 'b');

    // Grid listeners
    rowsAInput.addEventListener('input', () => renderGrid(matrixAGrid, parseInt(rowsAInput.value), parseInt(colsAInput.value), 'a'));
    colsAInput.addEventListener('input', () => renderGrid(matrixAGrid, parseInt(rowsAInput.value), parseInt(colsAInput.value), 'a'));
    rowsBInput.addEventListener('input', () => renderGrid(matrixBGrid, parseInt(rowsBInput.value), parseInt(colsBInput.value), 'b'));
    colsBInput.addEventListener('input', () => renderGrid(matrixBGrid, parseInt(rowsBInput.value), parseInt(colsBInput.value), 'b'));

    // Command bindings
    document.getElementById('matrix-det-a').addEventListener('click', () => {
        try {
            const A = getMatrixValues('a', parseInt(rowsAInput.value), parseInt(colsAInput.value));
            const det = determinant(A);
            onMatrixResult('Determinant of A', det.toString());
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById('matrix-transpose-a').addEventListener('click', () => {
        try {
            const A = getMatrixValues('a', parseInt(rowsAInput.value), parseInt(colsAInput.value));
            const T = transpose(A);
            onMatrixResult('Transpose of A', formatMatrix(T));
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById('matrix-inverse-a').addEventListener('click', () => {
        try {
            const A = getMatrixValues('a', parseInt(rowsAInput.value), parseInt(colsAInput.value));
            const inv = inverse(A);
            onMatrixResult('Inverse of A', formatMatrix(inv));
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById('matrix-add').addEventListener('click', () => {
        try {
            const A = getMatrixValues('a', parseInt(rowsAInput.value), parseInt(colsAInput.value));
            const B = getMatrixValues('b', parseInt(rowsBInput.value), parseInt(colsBInput.value));
            const sum = add(A, B);
            onMatrixResult('Matrix A + B', formatMatrix(sum));
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById('matrix-subtract').addEventListener('click', () => {
        try {
            const A = getMatrixValues('a', parseInt(rowsAInput.value), parseInt(colsAInput.value));
            const B = getMatrixValues('b', parseInt(rowsBInput.value), parseInt(colsBInput.value));
            const diff = subtract(A, B);
            onMatrixResult('Matrix A - B', formatMatrix(diff));
        } catch (err) {
            alert(err.message);
        }
    });

    document.getElementById('matrix-multiply').addEventListener('click', () => {
        try {
            const A = getMatrixValues('a', parseInt(rowsAInput.value), parseInt(colsAInput.value));
            const B = getMatrixValues('b', parseInt(rowsBInput.value), parseInt(colsBInput.value));
            const prod = multiply(A, B);
            onMatrixResult('Matrix A × B', formatMatrix(prod));
        } catch (err) {
            alert(err.message);
        }
    });
}

// Render inputs dynamically
function renderGrid(container, rows, cols, prefix) {
    // Enforce limits 1x1 to 4x4
    rows = Math.max(1, Math.min(4, rows));
    cols = Math.max(1, Math.min(4, cols));

    container.innerHTML = '';
    container.style.gridTemplateColumns = `repeat(${cols}, 50px)`;
    
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const cell = document.createElement('input');
            cell.type = 'number';
            cell.className = 'matrix-cell';
            cell.id = `${prefix}-${r}-${c}`;
            cell.value = '0';
            container.appendChild(cell);
        }
    }
}

// Extract float numbers from cells
function getMatrixValues(prefix, rows, cols) {
    const matrix = [];
    for (let r = 0; r < rows; r++) {
        const row = [];
        for (let c = 0; c < cols; c++) {
            const val = parseFloat(document.getElementById(`${prefix}-${r}-${c}`).value);
            if (isNaN(val)) {
                throw new Error("Calculation Error: Matrix cells must contain numbers.");
            }
            row.push(val);
        }
        matrix.push(row);
    }
    return matrix;
}

// Print matrices formatting
function formatMatrix(M) {
    return M.map(row => '[' + row.map(v => parseFloat(v.toFixed(3))).join(', ') + ']').join('\n');
}

/* ==========================================================================
   MATRICES ALGEBRA IMPLEMENTATIONS
   ========================================================================== */

function transpose(M) {
    return M[0].map((_, colIndex) => M.map(row => row[colIndex]));
}

function determinant(M) {
    const rows = M.length;
    const cols = M[0].length;
    if (rows !== cols) {
        throw new Error("Matrix Error: Determinant requires a square matrix (e.g. 2x2, 3x3).");
    }

    if (rows === 1) return M[0][0];
    if (rows === 2) return M[0][0] * M[1][1] - M[0][1] * M[1][0];

    let det = 0;
    for (let c = 0; c < cols; c++) {
        det += Math.pow(-1, c) * M[0][c] * determinant(getSubmatrix(M, 0, c));
    }
    return det;
}

function getSubmatrix(M, rowToRemove, colToRemove) {
    return M
        .filter((_, r) => r !== rowToRemove)
        .map(row => row.filter((_, c) => c !== colToRemove));
}

function inverse(M) {
    const det = determinant(M);
    if (det === 0) {
        throw new Error("Matrix Error: Matrix is singular (determinant is 0). Inverse does not exist.");
    }
    
    const size = M.length;
    if (size === 1) {
        return [[1 / M[0][0]]];
    }
    
    // Co-factors matrix adjugate division
    const adj = [];
    for (let r = 0; r < size; r++) {
        const adjRow = [];
        for (let c = 0; c < size; c++) {
            // Minor matrix determinant
            const minorDet = determinant(getSubmatrix(M, r, c));
            // Co-factor sign
            const val = Math.pow(-1, r + c) * minorDet;
            adjRow.push(val);
        }
        adj.push(adjRow);
    }
    
    // Transpose of Co-factors is Adjugate matrix
    const adjTransposed = transpose(adj);
    
    // Multiply adjugate by 1/det
    return adjTransposed.map(row => row.map(val => val / det));
}

function add(A, B) {
    if (A.length !== B.length || A[0].length !== B[0].length) {
        throw new Error("Matrix Error: Matrix dimensions must be identical for addition.");
    }
    return A.map((row, r) => row.map((val, c) => val + B[r][c]));
}

function subtract(A, B) {
    if (A.length !== B.length || A[0].length !== B[0].length) {
        throw new Error("Matrix Error: Matrix dimensions must be identical for subtraction.");
    }
    return A.map((row, r) => row.map((val, c) => val - B[r][c]));
}

function multiply(A, B) {
    const rowsA = A.length;
    const colsA = A[0].length;
    const rowsB = B.length;
    const colsB = B[0].length;

    if (colsA !== rowsB) {
        throw new Error(`Matrix Error: Dimension mismatch for multiplication. Cols of A (${colsA}) must equal Rows of B (${rowsB}).`);
    }

    const result = Array(rowsA).fill(0).map(() => Array(colsB).fill(0));
    
    for (let r = 0; r < rowsA; r++) {
        for (let c = 0; c < colsB; c++) {
            let sum = 0;
            for (let k = 0; k < colsA; k++) {
                sum += A[r][k] * B[k][c];
            }
            result[r][c] = sum;
        }
    }
    return result;
}
