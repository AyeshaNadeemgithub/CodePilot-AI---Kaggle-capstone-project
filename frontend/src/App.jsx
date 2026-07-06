import React, { useState, useEffect, useRef } from 'react';

export default function App() {
  const [prompt, setPrompt] = useState('Create a basic calculator class');
  const [injectBug, setInjectBug] = useState(false);
  const [bugType, setBugType] = useState('syntax');
  const [isRunning, setIsRunning] = useState(false);
  
  const [steps, setSteps] = useState([]);
  const [files, setFiles] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [fileContent, setFileContent] = useState('');
  const [sandboxOutput, setSandboxOutput] = useState('');
  const [history, setHistory] = useState([]);
  const [activeAgent, setActiveAgent] = useState('Idle');
  
  const [activeTab, setActiveTab] = useState('editor'); // editor | sandbox | mcp | history
  const [customSandboxCode, setCustomSandboxCode] = useState(`// Custom JS Code to test in Sandbox VM
const numbers = [2, 4, 6, 8];
const squared = numbers.map(x => x * x);
console.log("Input:", numbers);
console.log("Output squared values:", squared);
`);
  const [toast, setToast] = useState(null);

  const socketRef = useRef(null);
  const terminalEndRef = useRef(null);

  // Show status toasts
  const triggerToast = (msg, type = 'info') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Fetch workspaces files list
  const fetchFiles = async () => {
    try {
      const res = await fetch('/api/files');
      if (res.ok) {
        const data = await res.json();
        setFiles(data);
        if (data.length > 0 && !selectedFile) {
          selectFile(data[0]);
        }
      }
    } catch (err) {
      console.error('Error fetching workspace files:', err);
    }
  };

  // Select file to view
  const selectFile = async (filename) => {
    try {
      setSelectedFile(filename);
      const res = await fetch(`/api/files/${encodeURIComponent(filename)}`);
      if (res.ok) {
        const data = await res.json();
        setFileContent(data.content);
        setActiveTab('editor');
      }
    } catch (err) {
      triggerToast('Error loading file contents', 'error');
    }
  };

  // Fetch run history
  const fetchHistory = async () => {
    try {
      const res = await fetch('/api/history');
      if (res.ok) {
        const data = await res.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Error fetching history:', err);
    }
  };

  // Initialize WebSockets and polling on load
  useEffect(() => {
    fetchFiles();
    fetchHistory();
    
    // Auto-scroll logs to bottom
    if (terminalEndRef.current) {
      terminalEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [steps]);

  // Connect & launch agent workflow
  const startWorkflow = () => {
    if (isRunning) return;
    
    setIsRunning(true);
    setSteps([]);
    setSandboxOutput('');
    setActiveAgent('System');
    
    const host = window.location.host;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${host}/ws`;
    
    const ws = new WebSocket(wsUrl);
    socketRef.current = ws;

    ws.onopen = () => {
      ws.send(JSON.stringify({
        type: 'run-workflow',
        prompt,
        config: {
          injectBug,
          bugType
        }
      }));
    };

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data);
      
      if (data.type === 'step') {
        setSteps(prev => [...prev, data.step]);
        setActiveAgent(data.step.agent);
      } else if (data.type === 'completed') {
        setIsRunning(false);
        setActiveAgent('Completed');
        triggerToast('Agent workflow executed successfully!', 'success');
        fetchFiles();
        fetchHistory();
        
        if (data.result && data.result.fileName) {
          selectFile(data.result.fileName);
        }
        if (data.result && data.result.executionOutput) {
          setSandboxOutput(data.result.executionOutput);
        }
        ws.close();
      } else if (data.type === 'error') {
        setIsRunning(false);
        setActiveAgent('Failed');
        triggerToast(`Workflow error: ${data.message}`, 'error');
        ws.close();
      }
    };

    ws.onerror = (err) => {
      setIsRunning(false);
      setActiveAgent('Offline');
      triggerToast('WebSocket connection failure.', 'error');
    };
  };

  // Execute selected file in sandbox
  const runFileInSandbox = async (filename) => {
    if (!filename) return;
    triggerToast(`Running '${filename}' in sandbox...`, 'info');
    try {
      const fileRes = await fetch(`/api/files/${encodeURIComponent(filename)}`);
      if (!fileRes.ok) throw new Error('Could not read file');
      const fileData = await fileRes.json();
      
      const res = await fetch('/api/sandbox/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: fileData.content })
      });
      const data = await res.json();
      setSandboxOutput(data.output);
      setActiveTab('sandbox');
      if (data.success) {
        triggerToast('Sandbox execution succeeded!', 'success');
      } else {
        triggerToast('Sandbox execution threw runtime error.', 'error');
      }
    } catch (err) {
      triggerToast(`Sandbox execution failed: ${err.message}`, 'error');
    }
  };

  // Execute custom sandbox code
  const runCustomSandbox = async () => {
    triggerToast('Executing custom script inside secure sandbox...', 'info');
    try {
      const res = await fetch('/api/sandbox/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: customSandboxCode })
      });
      const data = await res.json();
      setSandboxOutput(data.output);
      if (data.success) {
        triggerToast('Custom code execution succeeded!', 'success');
      } else {
        triggerToast('Code execution failed check/runtime rules.', 'error');
      }
    } catch (err) {
      triggerToast(`Sandbox error: ${err.message}`, 'error');
    }
  };

  // Agent descriptions for graphic display
  const AGENT_LIST = [
    { name: 'Code Assistant Agent', label: 'Code Gen', icon: '🤖', color: '#6366f1' },
    { name: 'Code Review Agent', label: 'Reviewer', icon: '🔍', color: '#a855f7' },
    { name: 'Bug Fix Agent', label: 'Bug Fixer', icon: '🛠️', color: '#f43f5e' },
    { name: 'Documentation Agent', label: 'Doc Writer', icon: '📄', color: '#06b6d4' }
  ];

  return (
    <div className="app-container">
      {/* Toast Alert Banner */}
      {toast && (
        <div style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          zIndex: 9999,
          padding: '12px 20px',
          borderRadius: '8px',
          fontSize: '14px',
          fontWeight: 600,
          background: toast.type === 'success' ? '#10b981' : toast.type === 'error' ? '#f43f5e' : '#6366f1',
          color: '#ffffff',
          boxShadow: '0 10px 15px -3px rgba(0,0,0,0.5)',
          transition: 'all 0.3s'
        }}>
          {toast.msg}
        </div>
      )}

      {/* 1. HEADER CONTAINER */}
      <header className="app-header">
        <div className="app-logo">
          <svg style={{ width: '28px', height: '28px', fill: 'url(#grad)' }} viewBox="0 0 24 24">
            <defs>
              <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#a855f7" />
                <stop offset="100%" stopColor="#6366f1" />
              </linearGradient>
            </defs>
            <path d="M12,2A10,10 0 0,0 2,12A10,10 0 0,0 12,22A10,10 0 0,0 22,12A10,10 0 0,0 12,2M12,4A8,8 0 0,1 20,12C20,14.76 18.59,17.18 16.5,18.56L15,16.06C16.88,15.15 18,13.26 18,11A6,6 0 0,0 12,5A6,6 0 0,0 6,11C6,13.26 7.12,15.15 9,16.06L7.5,18.56C5.41,17.18 4,14.76 4,12A8,8 0 0,1 12,4M12,7.5A3.5,3.5 0 0,0 8.5,11C8.5,12.56 9.5,13.88 11,14.38V18.5H13V14.38C14.5,13.88 15.5,12.56 15.5,11A3.5,3.5 0 0,0 12,7.5M12,9A2,2 0 0,1 14,11A2,2 0 0,1 12,13A2,2 0 0,1 10,11A2,2 0 0,1 12,9Z" />
          </svg>
          <span>CodePilot AI</span>
        </div>
        <div style={{ display: 'flex', gap: '20px', fontSize: '13px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="status-dot success"></span>
            <span style={{ color: 'var(--text-muted)' }}>Core Server: <strong style={{ color: '#fff' }}>Online</strong></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="status-dot success"></span>
            <span style={{ color: 'var(--text-muted)' }}>MCP: <strong style={{ color: '#fff' }}>Connected</strong></span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span className="status-dot success"></span>
            <span style={{ color: 'var(--text-muted)' }}>VM Sandbox: <strong style={{ color: '#fff' }}>Protected</strong></span>
          </div>
        </div>
        <div style={{ fontSize: '13px', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '20px', border: '1px solid rgba(255,255,255,0.1)' }}>
          Active Agent: <strong style={{ color: 'var(--primary)' }}>{activeAgent}</strong>
        </div>
      </header>

      {/* 2. THREE-PANEL DASHBOARD GRID */}
      <main className="dashboard-grid">
        
        {/* ===================== LEFT PANEL ===================== */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          
          {/* Card: Controller */}
          <div className="glass-panel" style={{ padding: '20px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 700, marginBottom: '14px', color: '#fff', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>Launch Agent Job</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              <div>
                <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Goal / System Prompt</label>
                <textarea 
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  disabled={isRunning}
                  style={{
                    width: '100%',
                    height: '80px',
                    padding: '10px',
                    borderRadius: '8px',
                    background: 'rgba(0, 0, 0, 0.4)',
                    border: '1px solid rgba(255,255,255,0.1)',
                    color: '#fff',
                    fontFamily: 'var(--font-sans)',
                    fontSize: '13px',
                    resize: 'none'
                  }}
                  placeholder="e.g. Create a secure login utility..."
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.02)', padding: '8px', borderRadius: '6px', border: '1px solid rgba(255,255,255,0.05)' }}>
                <input 
                  type="checkbox"
                  id="bugToggle"
                  checked={injectBug}
                  onChange={(e) => setInjectBug(e.target.checked)}
                  disabled={isRunning}
                  style={{ cursor: 'pointer' }}
                />
                <label htmlFor="bugToggle" style={{ fontSize: '13px', cursor: 'pointer', fontWeight: 500 }}>
                  Simulate Code Review Loop
                </label>
              </div>

              {injectBug && (
                <div>
                  <label style={{ fontSize: '12px', color: 'var(--text-muted)', display: 'block', marginBottom: '6px' }}>Simulation Bug Type</label>
                  <select 
                    value={bugType}
                    onChange={(e) => setBugType(e.target.value)}
                    disabled={isRunning}
                    style={{
                      width: '100%',
                      padding: '8px',
                      borderRadius: '6px',
                      background: 'rgba(0,0,0,0.4)',
                      border: '1px solid rgba(255,255,255,0.1)',
                      color: '#fff',
                      fontSize: '13px'
                    }}
                  >
                    <option value="syntax">Syntax Bug (Broken brackets)</option>
                    <option value="security">Security Violation (child_process call)</option>
                  </select>
                </div>
              )}

              <button
                onClick={startWorkflow}
                disabled={isRunning || !prompt.trim()}
                style={{
                  width: '100%',
                  padding: '12px',
                  borderRadius: '8px',
                  background: isRunning ? 'var(--text-dim)' : 'linear-gradient(135deg, var(--secondary) 0%, var(--primary) 100%)',
                  color: '#fff',
                  border: 'none',
                  fontWeight: 700,
                  fontSize: '14px',
                  cursor: isRunning ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 15px rgba(99, 102, 241, 0.3)',
                  transition: 'opacity 0.2s'
                }}
              >
                {isRunning ? 'Orchestrating agents...' : 'Run Agent System'}
              </button>
            </div>
          </div>

          {/* Card: Agent Network Graph */}
          <div className="glass-panel" style={{ padding: '20px', flexGrow: 1, display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '14px', color: '#fff', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '8px' }}>ADK Agent Stack</h3>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', justifyContent: 'center', flexGrow: 1 }}>
              {AGENT_LIST.map((agent, index) => {
                const isActive = activeAgent === agent.name;
                return (
                  <div key={agent.name} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
                    <div 
                      className={`glass-panel ${isActive ? 'pulse-active active-border' : ''}`}
                      style={{
                        width: '100%',
                        padding: '10px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        borderRadius: '8px',
                        borderLeft: `4px solid ${agent.color}`,
                        background: isActive ? 'rgba(99,102,241,0.1)' : 'rgba(255,255,255,0.02)'
                      }}
                    >
                      <span style={{ fontSize: '20px' }}>{agent.icon}</span>
                      <div style={{ flexGrow: 1 }}>
                        <div style={{ fontSize: '12px', fontWeight: 700, color: '#fff' }}>{agent.label}</div>
                        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{agent.name}</div>
                      </div>
                      <div className={`status-dot ${isActive ? 'running' : 'idle'}`}></div>
                    </div>
                    {index < AGENT_LIST.length - 1 && (
                      <div style={{ height: '12px', width: '2px', background: 'rgba(255,255,255,0.1)' }}></div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </section>

        {/* ===================== MIDDLE PANEL ===================== */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', overflow: 'hidden' }}>
          
          {/* Real-time Agent Log Terminal */}
          <div className="glass-panel" style={{ padding: '20px', flexGrow: 2, display: 'flex', flexDirection: 'column', height: '60%', overflow: 'hidden' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h3 style={{ fontSize: '16px', fontWeight: 700, color: '#fff' }}>ADK Log Stream</h3>
              <span style={{ fontSize: '11px', background: 'rgba(99,102,241,0.15)', color: 'var(--primary)', padding: '3px 8px', borderRadius: '4px', border: '1px solid rgba(99,102,241,0.3)' }}>WebSocket: Real-time</span>
            </div>

            <div className="terminal-window">
              {steps.length === 0 ? (
                <div style={{ color: 'var(--text-dim)', textAlign: 'center', padding: '40px 0' }}>
                  No active logs. Click "Run Agent System" on the left panel to watch agents cooperate.
                </div>
              ) : (
                steps.map((step, idx) => {
                  let badgeColor = 'var(--text-dim)';
                  if (step.agent.includes('Assistant')) badgeColor = '#6366f1';
                  else if (step.agent.includes('Review')) badgeColor = '#a855f7';
                  else if (step.agent.includes('Bug')) badgeColor = '#f43f5e';
                  else if (step.agent.includes('Doc')) badgeColor = '#06b6d4';
                  else if (step.agent === 'System') badgeColor = '#10b981';

                  return (
                    <div key={idx} style={{ marginBottom: '8px', borderBottom: '1px solid rgba(255,255,255,0.02)', paddingBottom: '6px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-dim)', marginBottom: '3px' }}>
                        <span>
                          <strong style={{ color: badgeColor }}>[{step.agent}]</strong> • <span style={{ textTransform: 'capitalize' }}>{step.phase}</span>
                        </span>
                        <span>{new Date(step.timestamp).toLocaleTimeString()}</span>
                      </div>
                      <div style={{
                        color: step.status === 'failure' ? 'var(--accent-rose)' : step.status === 'success' ? 'var(--accent-emerald)' : 'var(--text-main)',
                        marginLeft: '8px',
                        whiteSpace: 'pre-wrap'
                      }}>
                        {step.message}
                      </div>

                      {/* Display issues detail if reviewer fails */}
                      {step.issues && step.issues.length > 0 && (
                        <div style={{ margin: '6px 8px', padding: '6px', borderRadius: '6px', background: 'rgba(244,63,94,0.1)', border: '1px solid rgba(244,63,94,0.2)', fontSize: '11px' }}>
                          <div style={{ fontWeight: 700, color: 'var(--accent-rose)', marginBottom: '4px' }}>Reviewer Findings:</div>
                          {step.issues.map((issue, i_idx) => (
                            <div key={i_idx} style={{ color: '#f8fafc' }}>
                              ❌ <strong style={{ textTransform: 'capitalize' }}>{issue.type}:</strong> {issue.message}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={terminalEndRef} />
            </div>
          </div>

          {/* Sandbox Execution Terminal */}
          <div className="glass-panel" style={{ padding: '20px', flexGrow: 1, display: 'flex', flexDirection: 'column', height: '40%', overflow: 'hidden' }}>
            <h3 style={{ fontSize: '15px', fontWeight: 700, marginBottom: '12px', color: '#fff' }}>Secure VM Sandbox Console</h3>
            <div style={{
              fontFamily: 'var(--font-mono)',
              fontSize: '13px',
              background: '#04050d',
              border: '1px solid rgba(255,255,255,0.05)',
              borderRadius: '6px',
              padding: '12px',
              flexGrow: 1,
              overflowY: 'auto',
              color: 'var(--accent-cyan)',
              whiteSpace: 'pre-wrap'
            }}>
              {sandboxOutput || '(No console logs. Run scripts inside the VM to see execution logs.)'}
            </div>
          </div>

        </section>

        {/* ===================== RIGHT PANEL ===================== */}
        <section style={{ display: 'flex', flexDirection: 'column', gap: '16px', height: '100%', overflow: 'hidden' }}>
          
          {/* Card: Workspaces Files */}
          <div className="glass-panel" style={{ padding: '16px', height: '150px', display: 'flex', flexDirection: 'column' }}>
            <h3 style={{ fontSize: '14px', fontWeight: 700, marginBottom: '8px', color: '#fff' }}>Workspace Files</h3>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', overflowY: 'auto', flexGrow: 1, padding: '4px' }}>
              {files.length === 0 ? (
                <div style={{ color: 'var(--text-dim)', fontSize: '12px' }}>Workspace is empty. Run a job.</div>
              ) : (
                files.map((file) => {
                  const isSelected = selectedFile === file;
                  return (
                    <button
                      key={file}
                      onClick={() => selectFile(file)}
                      style={{
                        padding: '6px 10px',
                        borderRadius: '6px',
                        fontSize: '11px',
                        fontFamily: 'var(--font-mono)',
                        border: isSelected ? '1px solid var(--primary)' : '1px solid rgba(255,255,255,0.05)',
                        background: isSelected ? 'var(--primary-glow)' : 'rgba(255,255,255,0.02)',
                        color: isSelected ? '#fff' : 'var(--text-muted)',
                        cursor: 'pointer',
                        transition: 'all 0.2s'
                      }}
                    >
                      {file.endsWith('.md') ? '📄' : '⚙️'} {file}
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Navigation tabs for code, sandbox custom script, MCP description */}
          <div style={{ display: 'flex', gap: '4px' }}>
            {['editor', 'sandbox', 'mcp', 'history'].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                style={{
                  flex: 1,
                  padding: '8px',
                  borderRadius: '6px 6px 0 0',
                  fontSize: '12px',
                  fontWeight: 600,
                  textTransform: 'capitalize',
                  border: 'none',
                  cursor: 'pointer',
                  background: activeTab === tab ? 'var(--bg-card)' : 'transparent',
                  color: activeTab === tab ? '#fff' : 'var(--text-muted)',
                  borderBottom: activeTab === tab ? '2px solid var(--primary)' : 'none'
                }}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* View Container */}
          <div className="glass-panel" style={{ flexGrow: 1, padding: '16px', display: 'flex', flexDirection: 'column', height: 'calc(100% - 220px)', overflow: 'hidden' }}>
            
            {activeTab === 'editor' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <div style={{ fontSize: '12px', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    {selectedFile ? `secure-workspace/${selectedFile}` : 'No file selected'}
                  </div>
                  {selectedFile && !selectedFile.endsWith('.md') && (
                    <button
                      onClick={() => runFileInSandbox(selectedFile)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        background: 'var(--accent-cyan)',
                        color: '#000',
                        fontSize: '11px',
                        border: 'none',
                        fontWeight: 700,
                        cursor: 'pointer'
                      }}
                    >
                      Run Code Sandbox
                    </button>
                  )}
                </div>

                <textarea
                  readOnly
                  value={selectedFile ? fileContent : '// Select a workspace file to preview its contents.'}
                  style={{
                    width: '100%',
                    flexGrow: 1,
                    background: '#030409',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: '6px',
                    padding: '12px',
                    color: '#e2e8f0',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '12px',
                    resize: 'none',
                    lineHeight: '1.5'
                  }}
                />
              </div>
            )}

            {activeTab === 'sandbox' && (
              <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden', gap: '8px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>Secure JavaScript Execution Playground</span>
                  <button
                    onClick={runCustomSandbox}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '4px',
                      background: 'var(--primary)',
                      color: '#fff',
                      fontSize: '11px',
                      border: 'none',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    Run Custom Code
                  </button>
                </div>
                <textarea
                  value={customSandboxCode}
                  onChange={(e) => setCustomSandboxCode(e.target.value)}
                  style={{
                    width: '100%',
                    flexGrow: 1,
                    background: '#030409',
                    border: '1px solid rgba(255,255,255,0.05)',
                    borderRadius: '6px',
                    padding: '12px',
                    color: 'var(--accent-emerald)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: '12px',
                    resize: 'none',
                    lineHeight: '1.5'
                  }}
                />
              </div>
            )}

            {activeTab === 'mcp' && (
              <div style={{ overflowY: 'auto', height: '100%' }}>
                <h4 style={{ fontSize: '13px', color: '#fff', marginBottom: '8px' }}>Active MCP Tools Inventory</h4>
                <p style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '12px' }}>
                  These security tools are exposed directly by the local MCP server:
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {[
                    { name: 'read_workspace_file', desc: 'Securely reads a file. Traversal protected.', type: 'System Tool' },
                    { name: 'write_workspace_file', desc: 'Saves file. Checks syntax and blocks malware.', type: 'Security Tool' },
                    { name: 'lint_file', desc: 'Checks JS compile correctness & validates risk keywords.', type: 'Reviewer Tool' },
                    { name: 'sandbox_execute', desc: 'Runs script inside closed Node.js VM container.', type: 'Sandbox Tool' },
                    { name: 'list_workspace_files', desc: 'Lists files in the secure workspace.', type: 'Explorer Tool' }
                  ].map((tool) => (
                    <div key={tool.name} style={{ background: 'rgba(255,255,255,0.02)', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '6px', padding: '10px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                        <code style={{ fontSize: '12px', color: 'var(--accent-cyan)', fontWeight: 700 }}>{tool.name}</code>
                        <span style={{ fontSize: '9px', background: 'rgba(99,102,241,0.1)', color: 'var(--primary)', padding: '2px 6px', borderRadius: '20px' }}>
                          {tool.type}
                        </span>
                      </div>
                      <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>{tool.desc}</div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'history' && (
              <div style={{ overflowY: 'auto', height: '100%' }}>
                <h4 style={{ fontSize: '13px', color: '#fff', marginBottom: '10px' }}>Recent Runs</h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {history.length === 0 ? (
                    <div style={{ color: 'var(--text-dim)', fontSize: '12px', textAlign: 'center', padding: '20px 0' }}>No history records yet.</div>
                  ) : (
                    history.map((h, index) => (
                      <div 
                        key={index}
                        onClick={() => {
                          if (h.fileName) selectFile(h.fileName);
                          setSteps(h.steps || []);
                          setSandboxOutput(h.executionOutput || '');
                          triggerToast('Loaded history run steps to viewer.', 'success');
                        }}
                        style={{
                          background: 'rgba(255,255,255,0.02)',
                          border: '1px solid rgba(255,255,255,0.05)',
                          borderRadius: '6px',
                          padding: '10px',
                          cursor: 'pointer',
                          transition: 'all 0.2s'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>
                          <span>Run {h.runId}</span>
                          <span>{new Date(h.timestamp).toLocaleTimeString()}</span>
                        </div>
                        <div style={{ fontSize: '12px', color: '#fff', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          Prompt: "{h.prompt}"
                        </div>
                        <div style={{ fontSize: '11px', color: h.success ? 'var(--accent-emerald)' : 'var(--accent-rose)', marginTop: '4px', fontWeight: 700 }}>
                          {h.success ? '✓ Succeeded' : '✗ Failed'}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

          </div>

        </section>

      </main>
    </div>
  );
}
