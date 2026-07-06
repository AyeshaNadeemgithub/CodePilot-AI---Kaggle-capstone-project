/**
 * Code Assistant Agent
 * Responsibility: Generates initial draft implementations based on user prompt.
 */
class CodeAssistantAgent {
  constructor() {
    this.name = 'Code Assistant Agent';
  }

  /**
   * Generates code based on user prompt.
   * @param {string} prompt - User request
   * @param {object} config - Configuration options (e.g. injectBug)
   * @returns {object} { code, filePath, status, logs }
   */
  async execute(prompt, config = {}) {
    const logs = [];
    logs.push(`Analyzing user request: "${prompt}"`);
    
    // Choose appropriate file name and template code based on prompt keywords
    let fileName = 'solution.js';
    let code = '';
    const cleanPrompt = prompt.toLowerCase();

    if (cleanPrompt.includes('calc') || cleanPrompt.includes('math')) {
      fileName = 'calculator.js';
      code = `// Modern Calculator Module
class Calculator {
  add(a, b) { return a + b; }
  subtract(a, b) { return a - b; }
  multiply(a, b) { return a * b; }
  divide(a, b) {
    if (b === 0) throw new Error("Division by zero");
    return a / b;
  }
}
const calc = new Calculator();
console.log("Adding 5 + 3:", calc.add(5, 3));
console.log("Dividing 10 / 2:", calc.divide(10, 2));
`;
    } else if (cleanPrompt.includes('auth') || cleanPrompt.includes('jwt') || cleanPrompt.includes('login')) {
      fileName = 'authService.js';
      code = `// Secure Authentication Service
const users = new Map();

function register(username, password) {
  if (users.has(username)) {
    return { success: false, message: 'User already exists' };
  }
  users.set(username, { password, role: 'user' });
  return { success: true, message: 'User registered' };
}

function login(username, password) {
  const user = users.get(username);
  if (!user || user.password !== password) {
    return { success: false, message: 'Invalid credentials' };
  }
  return { success: true, token: 'session_' + Math.random().toString(36).substring(2) };
}

// Test Authentication Flow
console.log(register('admin', 'securePass123'));
console.log(login('admin', 'securePass123'));
`;
    } else if (cleanPrompt.includes('sort') || cleanPrompt.includes('search')) {
      fileName = 'sorting.js';
      code = `// QuickSort Algorithm Implementation
function quickSort(arr) {
  if (arr.length <= 1) return arr;
  const pivot = arr[arr.length - 1];
  const left = [];
  const right = [];
  
  for (let i = 0; i < arr.length - 1; i++) {
    if (arr[i] < pivot) left.push(arr[i]);
    else right.push(arr[i]);
  }
  
  return [...quickSort(left), pivot, ...quickSort(right)];
}

const numbers = [5, 3, 8, 4, 1, 9, 2, 7];
console.log("Original List:", numbers);
console.log("Sorted List:  ", quickSort(numbers));
`;
    } else {
      // Default: dynamic template returning standard boilerplate
      fileName = 'customApp.js';
      code = `// CodePilot Generated Solution
function processData() {
  console.log("Data processing successfully initiated.");
  const payload = { timestamp: Date.now(), status: "active" };
  console.log("Processing payload:", payload);
  return payload;
}
processData();
`;
    }

    logs.push(`Selected output template: ${fileName}`);

    // If injectBug is true, we purposely mess up the code to test the Code Reviewer and Bug Fixer
    if (config.injectBug) {
      logs.push(`[SIMULATION] Injecting standard bug/security-issue for workflow testing.`);
      if (config.bugType === 'security') {
        // Inject require('child_process') which is blocked by the MCP linter/sandbox
        code = `const cp = require('child_process');\n` + code;
      } else {
        // Inject a syntax error (e.g. unclosed parenthesis)
        code = code.replace('console.log(', 'console.log((');
      }
      logs.push(`Injected a Bug of type: ${config.bugType || 'syntax'}`);
    }

    logs.push(`Initial draft generated successfully.`);
    return {
      success: true,
      fileName,
      code,
      logs
    };
  }
}

module.exports = CodeAssistantAgent;
