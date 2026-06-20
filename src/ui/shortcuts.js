/**
 * EduCalc Keyboard Shortcuts Handler
 * Connects physical keyboard buttons to workspace functions.
 */

export function setupKeyboardShortcuts(onCalculate, onClear, onModalToggle) {
    const displayInput = document.getElementById('display');
    const modal = document.getElementById('keyboard-modal');

    document.addEventListener('keydown', (event) => {
        const activeElement = document.activeElement;
        const isInputFocused = activeElement === displayInput;

        // 1. Enter Key evaluates
        if (event.key === 'Enter') {
            event.preventDefault();
            onCalculate();
            return;
        }

        // 2. Escape Key clears worksheet
        if (event.key === 'Escape') {
            event.preventDefault();
            onClear();
            return;
        }

        // 3. Question Mark '?' toggles shortcut reference modal (when not typing in input)
        if (event.key === '?' && !isInputFocused) {
            event.preventDefault();
            onModalToggle();
            return;
        }

        // 4. Focus input if key is typed (when not focused already, and modal is closed)
        const isControlKey = event.ctrlKey || event.altKey || event.metaKey;
        const isModalOpen = !modal.classList.contains('hidden');
        
        if (!isInputFocused && !isControlKey && !isModalOpen && event.key.length === 1) {
            // Check if alphanumeric or operator
            if (/[a-zA-Z0-9.\+\-\*\/%^()=]/.test(event.key)) {
                displayInput.focus();
                // Let the browser append the character naturally after focusing
            }
        }
    });
}
