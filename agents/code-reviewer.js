/**
 * Code Review Agent
 * Responsibility: Evaluates generated code for safety, quality, and correctness.
 */
class CodeReviewAgent {
  constructor() {
    this.name = 'Code Review Agent';
  }

  /**
   * Reviews a code file by calling MCP tools.
   * @param {string} filePath - Relative file path in workspace.
   * @param {string} code - The code contents to review.
   * @param {object} mcpServer - Instance of MCP Server (or helper call function).
   * @returns {object} { approved, issues, logs }
   */
  async execute(filePath, code, mcpCall) {
    const logs = [];
    logs.push(`Starting code review for file: ${filePath}`);

    let approved = true;
    const issues = [];

    // 1. Call MCP Server lint_file tool
    try {
      logs.push(`Invoking MCP Server 'lint_file' tool...`);
      const response = await mcpCall('lint_file', { filePath });
      
      if (response && response.result && !response.result.isError) {
        const lintResult = JSON.parse(response.result.content[0].text);
        if (!lintResult.valid) {
          approved = false;
          lintResult.issues.forEach(issue => {
            issues.push({
              type: 'syntax',
              message: `Syntax Error: ${issue.message} at ${issue.line}`,
              severity: 'error'
            });
            logs.push(`[CRITICAL] Syntax Error identified: ${issue.message}`);
          });
        }
      }
    } catch (err) {
      logs.push(`[ERROR] MCP Linter invocation failed: ${err.message}`);
      approved = false;
      issues.push({ type: 'system', message: `Linter invocation failed: ${err.message}`, severity: 'error' });
    }

    // 2. Additional Security Check for blocked scripts
    logs.push(`Performing secondary safety scan for forbidden imports/evals...`);
    if (code.includes("require('child_process')") || code.includes('child_process')) {
      approved = false;
      issues.push({
        type: 'security',
        message: "Forbidden import: usage of 'child_process' violates safe-execution policies.",
        severity: 'error'
      });
      logs.push(`[SECURITY BLOCK] Detected forbidden import: child_process`);
    }
    
    if (code.includes('eval(')) {
      issues.push({
        type: 'security',
        message: "Dangerous function 'eval()' detected. Please refactor using safer alternatives.",
        severity: 'warning'
      });
      logs.push(`[WARNING] Dangerous construct 'eval()' found.`);
    }

    // 3. Quality & style rules (Simulated semantic reviews)
    if (!code.includes('try') && !code.includes('catch') && code.includes('divide')) {
      issues.push({
        type: 'quality',
        message: 'Function divide does not have local try/catch protection.',
        severity: 'warning'
      });
      logs.push(`[QUALITY] Advisory: Consider adding localized error boundaries.`);
    }

    if (approved) {
      logs.push(`Code review passed! No blocking issues found.`);
    } else {
      logs.push(`Code review failed. Found ${issues.filter(i => i.severity === 'error').length} blocking issues.`);
    }

    return {
      approved,
      issues,
      logs
    };
  }
}

module.exports = CodeReviewAgent;
