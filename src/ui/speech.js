/**
 * EduCalc Voice Command Engine
 * Integrates Web Speech Recognition API to parse verbal formulas.
 */

let recognition = null;
let isRecording = false;

export function initSpeech(onResult, onStateChange) {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
        console.warn("Web Speech API is not supported in this browser.");
        return false;
    }

    recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
        isRecording = true;
        onStateChange(true);
    };

    recognition.onend = () => {
        isRecording = false;
        onStateChange(false);
    };

    recognition.onerror = (event) => {
        console.error("Speech recognition error:", event.error);
        isRecording = false;
        onStateChange(false);
    };

    recognition.onresult = (event) => {
        const transcript = event.results[0][0].transcript;
        const mathematicalExpression = parseSpeechToMath(transcript);
        onResult(mathematicalExpression, transcript);
    };

    return true;
}

export function toggleSpeechListening() {
    if (!recognition) return;
    
    if (isRecording) {
        recognition.stop();
    } else {
        recognition.start();
    }
}

// Convert verbal commands to mathematical symbols
function parseSpeechToMath(speechText) {
    let text = speechText.toLowerCase().trim();
    
    // Replace verbal calculations with standard symbols
    const mathReplacements = [
        { regex: /plus/g, sym: '+' },
        { regex: /minus|subtract/g, sym: '-' },
        { regex: /times|multiplied by|multiply by/g, sym: '*' },
        { regex: /divided by|divide by/g, sym: '/' },
        { regex: /to the power of|raised to/g, sym: '^' },
        { regex: /percent/g, sym: '%' },
        { regex: /square root of/g, sym: 'sqrt(' },
        { regex: /sine of|sin of/g, sym: 'sin(' },
        { regex: /cosine of|cos of/g, sym: 'cos(' },
        { regex: /tangent of|tan of/g, sym: 'tan(' },
        { regex: /open bracket/g, sym: '(' },
        { regex: /close bracket/g, sym: ')' },
        { regex: /equal to|equals/g, sym: '=' }
    ];

    mathReplacements.forEach(item => {
        text = text.replace(item.regex, item.sym);
    });

    // Replace basic word numbers if they weren't transcribed as digits
    const wordNumbers = {
        'zero': '0', 'one': '1', 'two': '2', 'three': '3', 'four': '4',
        'five': '5', 'six': '6', 'seven': '7', 'eight': '8', 'nine': '9',
        'ten': '10', 'point': '.', 'dot': '.'
    };

    Object.keys(wordNumbers).forEach(word => {
        const regex = new RegExp(`\\b${word}\\b`, 'g');
        text = text.replace(regex, wordNumbers[word]);
    });

    // Cleanup spaces around operators
    text = text
        .replace(/\s*\+\s*/g, ' + ')
        .replace(/\s*-\s*/g, ' - ')
        .replace(/\s*\*\s*/g, ' * ')
        .replace(/\s*\/\s*/g, ' / ')
        .replace(/\s*\^\s*/g, ' ^ ');

    return text;
}
