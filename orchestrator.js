const { callTool } = require('./mcp-server');

const CodeAssistantAgent = require('./agents/code-assistant');
const CodeReviewAgent = require('./agents/code-reviewer');
const BugFixerAgent = require('./agents/bug-fixer');
const DocumentationAgent = require('./agents/documentation-agent');

class ADKOrchestrator {
  constructor() {
    this.assistant = new CodeAssistantAgent();
    this.reviewer = new CodeReviewAgent();
    this.bugFixer = new BugFixerAgent();
    this.docAgent = new DocumentationAgent();
  }

  /**
   * Runs the multi-agent workflow.
   * @param {string} prompt - User requirement prompt
   * @param {object} config - Configuration options (e.g. injectBug: true, bugType: 'syntax')
   * @param {Function} logCallback - Optional callback for real-time log updates
   * @returns {object} Final result containing file details, run history, and sandbox output
   */
  async runWorkflow(prompt, config = {}, logCallback = () => {}) {
    const runId = Math.random().toString(36).substring(7);
    const steps = [];
    
    const addStep = (agentName, phase, status, message, data = {}) => {
      const step = {
        timestamp: new Date().toISOString(),
        agent: agentName,
        phase,
        status,
        message,
        ...data
      };
      steps.push(step);
      logCallback(step);
    };

    addStep('System', 'INITIALIZATION', 'success', 'Initializing multi-agent platform settings and mounting secure workspace.');

    try {
      // ----------------------------------------------------
      // STEP 1: Code Generation (Code Assistant Agent)
      // ----------------------------------------------------
      addStep(this.assistant.name, 'CODE_GENERATION', 'running', 'Analyzing requirements and generating initial code draft.');
      
      const assistantResult = await this.assistant.execute(prompt, config);
      if (!assistantResult.success) {
        throw new Error('Code generation failed.');
      }

      const fileName = assistantResult.fileName;
      let currentCode = assistantResult.code;

      assistantResult.logs.forEach(log => {
        addStep(this.assistant.name, 'CODE_GENERATION', 'info', log);
      });
      addStep(this.assistant.name, 'CODE_GENERATION', 'success', `Initial draft of '${fileName}' generated. Saving file...`);

      // Save initial file using MCP Write Tool
      addStep('System', 'MCP_TOOL_CALL', 'running', `Calling MCP tool 'write_workspace_file' for draft '${fileName}'`);
      let writeResult = await callTool('write_workspace_file', { filePath: fileName, content: currentCode });
      
      if (writeResult.isError) {
        throw new Error(`MCP file write failed: ${writeResult.content[0].text}`);
      }
      addStep('System', 'MCP_TOOL_CALL', 'success', `File saved. Content has been written safely to secure-workspace/${fileName}`);

      // ----------------------------------------------------
      // STEP 2 & 3: Code Review & Bug Fixing Loop (up to 3 iterations)
      // ----------------------------------------------------
      let isApproved = false;
      let iterations = 0;
      const maxIterations = 3;

      while (!isApproved && iterations < maxIterations) {
        iterations++;
        addStep(this.reviewer.name, 'CODE_REVIEW', 'running', `Initiating Code Review Cycle #${iterations}`);

        const reviewResult = await this.reviewer.execute(fileName, currentCode, callTool);
        
        reviewResult.logs.forEach(log => {
          addStep(this.reviewer.name, 'CODE_REVIEW', 'info', log);
        });

        if (reviewResult.approved) {
          isApproved = true;
          addStep(this.reviewer.name, 'CODE_REVIEW', 'success', `Code approved in Cycle #${iterations}. Ready for documentation.`);
        } else {
          addStep(this.reviewer.name, 'CODE_REVIEW', 'failure', `Review failed in Cycle #${iterations}. Handoff to Bug Fix Agent.`, {
            issues: reviewResult.issues
          });

          // Hand off to Bug Fix Agent
          addStep(this.bugFixer.name, 'BUG_FIXING', 'running', `Analyzing issues from reviewer and writing patches.`);
          
          const patchResult = await this.bugFixer.execute(currentCode, reviewResult.issues);
          patchResult.logs.forEach(log => {
            addStep(this.bugFixer.name, 'BUG_FIXING', 'info', log);
          });

          currentCode = patchResult.code;
          addStep(this.bugFixer.name, 'BUG_FIXING', 'success', `Applied fixes successfully. Updating file on workspace.`);

          // Save patched code
          addStep('System', 'MCP_TOOL_CALL', 'running', `Calling MCP tool 'write_workspace_file' for patched version.`);
          writeResult = await callTool('write_workspace_file', { filePath: fileName, content: currentCode });
          if (writeResult.isError) {
            throw new Error(`MCP file write for patched code failed: ${writeResult.content[0].text}`);
          }
          addStep('System', 'MCP_TOOL_CALL', 'success', `File updated with patches.`);
        }
      }

      if (!isApproved) {
        throw new Error('Code failed verification after maximum revision cycles.');
      }

      // ----------------------------------------------------
      // STEP 4: Documentation (Documentation Agent)
      // ----------------------------------------------------
      addStep(this.docAgent.name, 'DOCUMENTATION', 'running', 'Generating comments, file headers, and companion README.md.');
      
      const docResult = await this.docAgent.execute(fileName, currentCode);
      const finalCode = docResult.documentedCode;
      const readmeContent = docResult.readme;

      docResult.logs.forEach(log => {
        addStep(this.docAgent.name, 'DOCUMENTATION', 'info', log);
      });

      // Write documented code
      addStep('System', 'MCP_TOOL_CALL', 'running', `Saving documented code version to '${fileName}'`);
      await callTool('write_workspace_file', { filePath: fileName, content: finalCode });

      // Write README.md
      const readmeName = `README-${fileName.replace('.js', '')}.md`;
      addStep('System', 'MCP_TOOL_CALL', 'running', `Saving companion documentation to '${readmeName}'`);
      await callTool('write_workspace_file', { filePath: readmeName, content: readmeContent });
      
      addStep(this.docAgent.name, 'DOCUMENTATION', 'success', `Documentation set generated and saved.`);

      // ----------------------------------------------------
      // STEP 5: Verification (Execute Code in Sandboxed VM Tool)
      // ----------------------------------------------------
      addStep('System', 'VERIFICATION', 'running', `Executing generated file '${fileName}' in restricted VM sandbox...`);
      
      // Execute the documented code (without header for run compatibility if needed, but header is just comment block so safe)
      const executeResult = await callTool('sandbox_execute', { code: finalCode });
      
      if (executeResult.isError) {
        addStep('System', 'VERIFICATION', 'failure', `Safe execution error: ${executeResult.content[0].text}`);
      } else {
        addStep('System', 'VERIFICATION', 'success', `Safe execution succeeded. Output captured.`);
      }

      const sandboxOutput = executeResult.content[0].text;

      addStep('System', 'COMPLETED', 'success', `Workflow executed fully! Generated: ${fileName}, ${readmeName}`);

      return {
        success: true,
        runId,
        fileName,
        readmeName,
        code: finalCode,
        readme: readmeContent,
        executionOutput: sandboxOutput,
        steps
      };

    } catch (err) {
      addStep('System', 'FAILED', 'failure', `Workflow aborted due to error: ${err.message}`);
      return {
        success: false,
        runId,
        error: err.message,
        steps
      };
    }
  }
}

module.exports = ADKOrchestrator;
