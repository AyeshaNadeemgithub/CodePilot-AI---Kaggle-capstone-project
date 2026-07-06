const path = require('path');
const fs = require('fs');
const vm = require('vm');

// Define the root for secure file access (sandbox workspace)
const SECURE_WORKSPACE = path.resolve(__dirname, 'secure-workspace');

// Ensure the secure workspace folder exists
if (!fs.existsSync(SECURE_WORKSPACE)) {
  fs.mkdirSync(SECURE_WORKSPACE, { recursive: true });
}

/**
 * Validates that a path is strictly within the SECURE_WORKSPACE directory.
 * Prevents path traversal and directories outside workspace.
 */
function validatePath(filePath) {
  const resolvedPath = path.resolve(SECURE_WORKSPACE, filePath);
  if (!resolvedPath.startsWith(SECURE_WORKSPACE)) {
    throw new Error('Security Violation: Attempted to access path outside the secure workspace.');
  }
  return resolvedPath;
}

/**
 * List of available MCP Tools
 */
const TOOLS = [
  {
    name: 'read_workspace_file',
    description: 'Reads the contents of a file inside the secure workspace safely.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Relative path of the file to read.' }
      },
      required: ['filePath']
    }
  },
  {
    name: 'write_workspace_file',
    description: 'Writes/updates the contents of a file inside the secure workspace safely with security checks.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Relative path of the file to write.' },
        content: { type: 'string', description: 'File contents to write.' }
      },
      required: ['filePath', 'content']
    }
  },
  {
    name: 'lint_file',
    description: 'Validates file syntax and checks for security-sensitive terms or vulnerabilities.',
    inputSchema: {
      type: 'object',
      properties: {
        filePath: { type: 'string', description: 'Relative path of the file to lint.' }
      },
      required: ['filePath']
    }
  },
  {
    name: 'sandbox_execute',
    description: 'Executes JS code inside a sandboxed VM with restricted globals, strict timeouts, and safe context.',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string', description: 'JavaScript code to execute.' }
      },
      required: ['code']
    }
  },
  {
    name: 'list_workspace_files',
    description: 'Lists all files currently in the secure workspace.',
    inputSchema: {
      type: 'object',
      properties: {}
    }
  }
];

/**
 * Executes a tool by name with arguments.
 */
async function callTool(name, args) {
  switch (name) {
    case 'read_workspace_file': {
      const safePath = validatePath(args.filePath);
      if (!fs.existsSync(safePath)) {
        return { isError: true, content: [{ type: 'text', text: `File not found: ${args.filePath}` }] };
      }
      const data = fs.readFileSync(safePath, 'utf8');
      return { isError: false, content: [{ type: 'text', text: data }] };
    }

    case 'write_workspace_file': {
      const safePath = validatePath(args.filePath);
      
      // Perform security check on file content to check for obvious malware
      if (args.content.includes('child_process') || args.content.includes('spawn(') || args.content.includes('exec(')) {
        return { 
          isError: true, 
          content: [{ type: 'text', text: 'Security Block: File contains blocked calls (child_process, spawn, exec). Code must run inside the VM.' }] 
        };
      }

      // Ensure subdirectory exists inside secure-workspace
      const dir = path.dirname(safePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }

      fs.writeFileSync(safePath, args.content, 'utf8');
      return { isError: false, content: [{ type: 'text', text: `Successfully wrote file: ${args.filePath}` }] };
    }

    case 'lint_file': {
      const safePath = validatePath(args.filePath);
      if (!fs.existsSync(safePath)) {
        return { isError: true, content: [{ type: 'text', text: `File not found: ${args.filePath}` }] };
      }
      const code = fs.readFileSync(safePath, 'utf8');
      const issues = [];

      // Basic linter syntax check using vm compiler
      try {
        new vm.Script(code);
      } catch (err) {
        issues.push({ line: err.stack.split('\n')[0], message: err.message, severity: 'error' });
      }

      // Security checking
      if (code.includes('eval(')) {
        issues.push({ line: 'N/A', message: 'Avoid using eval() due to security risks.', severity: 'warning' });
      }
      if (code.includes('require(')) {
        issues.push({ line: 'N/A', message: 'External module requires inside files will be blocked in sandbox execution.', severity: 'warning' });
      }

      return { 
        isError: false, 
        content: [{ type: 'text', text: JSON.stringify({ valid: issues.length === 0, issues }) }] 
      };
    }

    case 'sandbox_execute': {
      const { code } = args;

      // Restrict code size
      if (code.length > 50000) {
        return { isError: true, content: [{ type: 'text', text: 'Security Block: Code exceeds maximum length of 50KB.' }] };
      }

      // Quick AST/Regex checks for runtime protection
      const blocklist = ['process', 'require', 'module', 'exports', 'global', 'constructor', 'prototype', 'setInterval', 'setTimeout', 'Function'];
      for (const keyword of blocklist) {
        // Checking for words, avoiding matching substrings (e.g. process inside a comment is fine, but as a variable is checked)
        const regex = new RegExp(`\\b${keyword}\\b`);
        if (regex.test(code)) {
          return {
            isError: true,
            content: [{ type: 'text', text: `Security Violation: Use of blocked keyword '${keyword}' is prohibited.` }]
          };
        }
      }

      // Run code inside Node.js vm Sandbox
      const logs = [];
      const sandbox = {
        console: {
          log: (...args) => logs.push(args.map(a => typeof a === 'object' ? JSON.stringify(a) : a).join(' ')),
          error: (...args) => logs.push(`[ERROR] ` + args.join(' ')),
          warn: (...args) => logs.push(`[WARN] ` + args.join(' '))
        },
        Math,
        JSON,
        Date,
        Array,
        Object,
        String,
        Number,
        Boolean,
        RegExp,
        Map,
        Set
      };

      try {
        const context = vm.createContext(sandbox);
        const script = new vm.Script(code);
        
        // Execute with a strict 200ms timeout
        script.runInContext(context, { timeout: 200 });

        const output = logs.length > 0 ? logs.join('\n') : '(Execution finished with no output)';
        return {
          isError: false,
          content: [{ type: 'text', text: output }]
        };
      } catch (err) {
        return {
          isError: true,
          content: [{ type: 'text', text: `Runtime Exception: ${err.message}` }]
        };
      }
    }

    case 'list_workspace_files': {
      const getFilesRecursively = (dir, fileList = []) => {
        const files = fs.readdirSync(dir);
        for (const file of files) {
          const name = path.join(dir, file);
          if (fs.statSync(name).isDirectory()) {
            getFilesRecursively(name, fileList);
          } else {
            fileList.push(path.relative(SECURE_WORKSPACE, name));
          }
        }
        return fileList;
      };
      
      const files = getFilesRecursively(SECURE_WORKSPACE);
      return {
        isError: false,
        content: [{ type: 'text', text: JSON.stringify(files) }]
      };
    }

    default:
      throw new Error(`Tool not found: ${name}`);
  }
}

/**
 * Handle incoming MCP JSON-RPC requests
 */
async function handleMcpRequest(reqBody) {
  const { jsonrpc, method, params, id } = reqBody;

  if (jsonrpc !== '2.0') {
    return { jsonrpc: '2.0', error: { code: -32600, message: 'Invalid request' }, id };
  }

  try {
    if (method === 'tools/list') {
      return {
        jsonrpc: '2.0',
        result: { tools: TOOLS },
        id
      };
    } else if (method === 'tools/call') {
      const { name, arguments: args } = params;
      const result = await callTool(name, args);
      return {
        jsonrpc: '2.0',
        result,
        id
      };
    } else {
      return {
        jsonrpc: '2.0',
        error: { code: -32601, message: `Method not found: ${method}` },
        id
      };
    }
  } catch (err) {
    return {
      jsonrpc: '2.0',
      error: { code: -32603, message: err.message },
      id
    };
  }
}

module.exports = {
  handleMcpRequest,
  TOOLS,
  callTool,
  SECURE_WORKSPACE
};
