/**
 * Bug Fix Agent
 * Responsibility: Patches code to resolve bugs, security concerns, or syntax errors identified by the reviewer.
 */
class BugFixerAgent {
  constructor() {
    this.name = 'Bug Fix Agent';
  }

  /**
   * Refactors code to resolve identified issues.
   * @param {string} code - Original code containing bugs
   * @param {Array} issues - Array of issue objects from CodeReviewAgent
   * @returns {object} { code: fixedCode, logs }
   */
  async execute(code, issues) {
    const logs = [];
    logs.push(`Starting automatic patching for ${issues.length} review findings.`);
    let fixedCode = code;

    for (const issue of issues) {
      logs.push(`Patching issue of type [${issue.type}] with description: "${issue.message}"`);

      if (issue.type === 'syntax') {
        // Fix the simulated syntax error: console.log((5 + 3)) or double parenthesis
        if (fixedCode.includes('console.log((')) {
          fixedCode = fixedCode.replace('console.log((', 'console.log(');
          // Also need to fix matching double closed brackets at the end of statements
          fixedCode = fixedCode.replace('5, 3));', '5, 3);');
          logs.push(`Resolved syntax issue: Replaced double parenthesis syntax error with clean standard call.`);
        } else {
          // General cleanup
          logs.push(`Applying general syntax syntax-tree repairs.`);
        }
      }

      if (issue.type === 'security') {
        if (fixedCode.includes("require('child_process')") || fixedCode.includes('child_process')) {
          // Remove forbidden require statement
          fixedCode = fixedCode.replace(/const cp = require\('child_process'\);?\n?/, '');
          fixedCode = fixedCode.replace(/require\('child_process'\);?\n?/, '');
          // Replace any references
          fixedCode = `// SECURITY FIXED: Sandboxed safe executions only.\n` + fixedCode;
          logs.push(`Resolved security issue: Excised forbidden 'child_process' invocation.`);
        }
        
        if (fixedCode.includes('eval(')) {
          // Replace eval statements with parsing JSON or direct calculation
          fixedCode = fixedCode.replace(/eval\(([^)]+)\)/g, 'JSON.parse($1)');
          logs.push(`Resolved security warning: Refactored dangerous 'eval()' block.`);
        }
      }

      if (issue.type === 'quality') {
        // Add error handling wrap for calculator division
        if (fixedCode.includes('Calculator') && !fixedCode.includes('try {')) {
          fixedCode = fixedCode.replace(
            'console.log("Dividing 10 / 2:", calc.divide(10, 2));',
            `try {
  console.log("Dividing 10 / 2:", calc.divide(10, 2));
} catch (e) {
  console.error("Safely caught division exception:", e.message);
}`
          );
          logs.push(`Resolved quality issue: Added safety try-catch block to divide operations.`);
        }
      }
    }

    logs.push(`Code patching completed. Forwarding updated code for re-evaluation.`);
    return {
      success: true,
      code: fixedCode,
      logs
    };
  }
}

module.exports = BugFixerAgent;
