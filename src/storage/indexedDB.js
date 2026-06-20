/**
 * EduCalc IndexedDB Storage Engine
 * Manages offline-first client-side data persistence for workspace history and custom variables.
 */

const DB_NAME = 'EduCalcDB';
const DB_VERSION = 1;

let dbInstance = null;

// Initialize the database connection
export function initDB() {
    return new Promise((resolve, reject) => {
        if (dbInstance) {
            return resolve(dbInstance);
        }

        const request = indexedDB.open(DB_NAME, DB_VERSION);

        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            
            // 1. Store history items
            if (!db.objectStoreNames.contains('history')) {
                db.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
            }
            
            // 2. Store custom user variables
            if (!db.objectStoreNames.contains('variables')) {
                db.createObjectStore('variables', { keyPath: 'name' });
            }
        };

        request.onsuccess = (event) => {
            dbInstance = event.target.result;
            resolve(dbInstance);
        };

        request.onerror = (event) => {
            console.error('IndexedDB failed to open:', event.target.error);
            reject(new Error('IndexedDB initialization failed.'));
        };
    });
}

// Helper to run transactions in a promise-based pattern
function runTransaction(storeName, mode, callback) {
    return initDB().then((db) => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction(storeName, mode);
            const store = transaction.objectStore(storeName);
            
            let result = null;
            transaction.oncomplete = () => resolve(result);
            transaction.onerror = (event) => reject(event.target.error);
            
            // Invoke the action
            result = callback(store);
        });
    });
}

/* ==========================================================================
   HISTORY LOG TRANSACTIONS
   ========================================================================== */

export function saveHistory(expression, result, note = '') {
    return runTransaction('history', 'readwrite', (store) => {
        const item = {
            expression,
            result,
            note,
            timestamp: new Date().toISOString()
        };
        store.add(item);
    });
}

export function getHistory() {
    return initDB().then((db) => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction('history', 'readonly');
            const store = transaction.objectStore('history');
            const request = store.getAll();
            
            request.onsuccess = () => {
                // Sort history from latest to oldest
                const sorted = request.result.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));
                resolve(sorted);
            };
            request.onerror = () => reject(request.error);
        });
    });
}

export function clearHistory() {
    return runTransaction('history', 'readwrite', (store) => {
        store.clear();
    });
}

/* ==========================================================================
   VARIABLES TRANSACTIONS
   ========================================================================== */

export function saveVariable(name, value) {
    return runTransaction('variables', 'readwrite', (store) => {
        const item = {
            name,
            value: parseFloat(value),
            timestamp: new Date().toISOString()
        };
        store.put(item); // "put" automatically updates if variable already exists
    });
}

export function getVariables() {
    return initDB().then((db) => {
        return new Promise((resolve, reject) => {
            const transaction = db.transaction('variables', 'readonly');
            const store = transaction.objectStore('variables');
            const request = store.getAll();
            
            request.onsuccess = () => {
                const varMap = {};
                request.result.forEach(item => {
                    varMap[item.name] = item.value;
                });
                resolve(varMap);
            };
            request.onerror = () => reject(request.error);
        });
    });
}

export function deleteVariable(name) {
    return runTransaction('variables', 'readwrite', (store) => {
        store.delete(name);
    });
}

export function clearVariables() {
    return runTransaction('variables', 'readwrite', (store) => {
        store.clear();
    });
}
