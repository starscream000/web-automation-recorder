import * as vscode from 'vscode';
import { PlaywrightRecorder } from './playwrightRecorder';

export class SidebarProvider implements vscode.WebviewViewProvider {
    private _view?: vscode.WebviewView;
    private recorder?: PlaywrightRecorder;
    private isRecording = false;
    private actionCount = 0;

    constructor(private readonly _extensionUri: vscode.Uri) { }

    public resolveWebviewView(
        webviewView: vscode.WebviewView,
        context: vscode.WebviewViewResolveContext,
        _token: vscode.CancellationToken,
    ) {
        this._view = webviewView;

        webviewView.webview.options = {
            enableScripts: true,
            localResourceRoots: [this._extensionUri]
        };

        webviewView.webview.html = this._getHtmlForWebview(webviewView.webview);

        // Handle messages from the webview
        webviewView.webview.onDidReceiveMessage(async (data) => {
            switch (data.type) {
                case 'startRecording':
                    vscode.commands.executeCommand('playwright-recorder.startRecording');
                    break;
                case 'stopRecording':
                    vscode.commands.executeCommand('playwright-recorder.stopRecording');
                    break;
                case 'generateScript':
                    vscode.commands.executeCommand('playwright-recorder.generateScript');
                    break;
                case 'clearActions':
                    vscode.commands.executeCommand('playwright-recorder.clearActions');
                    break;
            }
        });
    }

    public setRecorder(recorder: PlaywrightRecorder) {
        this.recorder = recorder;
    }

    public updateStatus(isRecording: boolean, actionCount: number) {
        this.isRecording = isRecording;
        this.actionCount = actionCount;

        if (this._view) {
            this._view.webview.postMessage({
                type: 'updateStatus',
                isRecording: isRecording,
                actionCount: actionCount
            });
        }
    }

    private _getHtmlForWebview(webview: vscode.Webview) {
        return `<!DOCTYPE html>
        <html lang="en">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Playwright Recorder</title>
            <style>
                * {
                    box-sizing: border-box;
                    margin: 0;
                    padding: 0;
                }
                
                body {
                    padding: 16px;
                    font-family: var(--vscode-font-family);
                    font-size: var(--vscode-font-size);
                    color: var(--vscode-foreground);
                }

                .section {
                    margin-bottom: 20px;
                }

                h3 {
                    margin-bottom: 12px;
                    font-size: 14px;
                    font-weight: 600;
                    color: var(--vscode-foreground);
                }

                .status-card {
                    padding: 12px;
                    background: var(--vscode-editor-background);
                    border: 1px solid var(--vscode-panel-border);
                    border-radius: 4px;
                    margin-bottom: 12px;
                }

                .status-indicator {
                    display: flex;
                    align-items: center;
                    gap: 8px;
                    margin-bottom: 8px;
                }

                .status-dot {
                    width: 10px;
                    height: 10px;
                    border-radius: 50%;
                    background: var(--vscode-testing-iconFailed);
                }

                .status-dot.recording {
                    background: var(--vscode-testing-iconPassed);
                    animation: pulse 2s infinite;
                }

                @keyframes pulse {
                    0%, 100% { opacity: 1; }
                    50% { opacity: 0.5; }
                }

                .status-text {
                    font-weight: 600;
                    font-size: 13px;
                }

                .action-count {
                    font-size: 12px;
                    color: var(--vscode-descriptionForeground);
                }

                .button-group {
                    display: flex;
                    flex-direction: column;
                    gap: 8px;
                }

                button {
                    padding: 8px 12px;
                    background: var(--vscode-button-background);
                    color: var(--vscode-button-foreground);
                    border: none;
                    border-radius: 4px;
                    cursor: pointer;
                    font-size: 13px;
                    font-family: var(--vscode-font-family);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    gap: 6px;
                    transition: background 0.2s;
                }

                button:hover {
                    background: var(--vscode-button-hoverBackground);
                }

                button:disabled {
                    opacity: 0.5;
                    cursor: not-allowed;
                }

                button.secondary {
                    background: var(--vscode-button-secondaryBackground);
                    color: var(--vscode-button-secondaryForeground);
                }

                button.secondary:hover {
                    background: var(--vscode-button-secondaryHoverBackground);
                }

                button.danger {
                    background: var(--vscode-errorForeground);
                    color: white;
                }

                .icon {
                    width: 16px;
                    height: 16px;
                }

                .info-box {
                    padding: 10px;
                    background: var(--vscode-textBlockQuote-background);
                    border-left: 3px solid var(--vscode-textLink-foreground);
                    font-size: 12px;
                    color: var(--vscode-descriptionForeground);
                    margin-top: 12px;
                    line-height: 1.5;
                }

                .divider {
                    height: 1px;
                    background: var(--vscode-panel-border);
                    margin: 16px 0;
                }
            </style>
        </head>
        <body>
            <div class="section">
                <h3>Status</h3>
                <div class="status-card">
                    <div class="status-indicator">
                        <div class="status-dot" id="statusDot"></div>
                        <span class="status-text" id="statusText">Ready</span>
                    </div>
                    <div class="action-count" id="actionCount">0 actions recorded</div>
                </div>
            </div>

            <div class="section">
                <h3>Controls</h3>
                <div class="button-group">
                    <button id="startBtn">
                        <svg class="icon" viewBox="0 0 16 16" fill="currentColor">
                            <circle cx="8" cy="8" r="6"/>
                        </svg>
                        Start Recording
                    </button>
                    <button id="stopBtn" disabled>
                        <svg class="icon" viewBox="0 0 16 16" fill="currentColor">
                            <rect x="4" y="4" width="8" height="8"/>
                        </svg>
                        Stop Recording
                    </button>
                </div>
            </div>

            <div class="divider"></div>

            <div class="section">
                <h3>Actions</h3>
                <div class="button-group">
                    <button id="generateBtn" class="secondary" disabled>
                        <svg class="icon" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M3 3h10v1H3zM3 6h10v1H3zM3 9h10v1H3zM3 12h7v1H3z"/>
                        </svg>
                        Generate Script
                    </button>
                    <button id="clearBtn" class="secondary" disabled>
                        <svg class="icon" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M8 1.5A6.5 6.5 0 1 0 14.5 8 6.5 6.5 0 0 0 8 1.5zM11 10.293l-.707.707L8 8.707 5.707 11l-.707-.707L7.293 8 5 5.707l.707-.707L8 7.293 10.293 5l.707.707L8.707 8z"/>
                        </svg>
                        Clear Recording
                    </button>
                </div>
            </div>

            <div class="info-box">
                💡 Click "Start Recording" to launch a browser and begin recording your interactions. All clicks, form inputs, and navigation will be captured.
            </div>

            <script>
                const vscode = acquireVsCodeApi();
                
                const startBtn = document.getElementById('startBtn');
                const stopBtn = document.getElementById('stopBtn');
                const generateBtn = document.getElementById('generateBtn');
                const clearBtn = document.getElementById('clearBtn');
                const statusDot = document.getElementById('statusDot');
                const statusText = document.getElementById('statusText');
                const actionCount = document.getElementById('actionCount');

                startBtn.addEventListener('click', () => {
                    vscode.postMessage({ type: 'startRecording' });
                });

                stopBtn.addEventListener('click', () => {
                    vscode.postMessage({ type: 'stopRecording' });
                });

                generateBtn.addEventListener('click', () => {
                    vscode.postMessage({ type: 'generateScript' });
                });

                clearBtn.addEventListener('click', () => {
                    vscode.postMessage({ type: 'clearActions' });
                });

                // Listen for messages from the extension
                window.addEventListener('message', event => {
                    const message = event.data;
                    
                    if (message.type === 'updateStatus') {
                        const isRecording = message.isRecording;
                        const count = message.actionCount;

                        if (isRecording) {
                            statusDot.classList.add('recording');
                            statusText.textContent = 'Recording...';
                            startBtn.disabled = true;
                            stopBtn.disabled = false;
                        } else {
                            statusDot.classList.remove('recording');
                            statusText.textContent = count > 0 ? 'Recording complete' : 'Ready';
                            startBtn.disabled = false;
                            stopBtn.disabled = true;
                        }

                        actionCount.textContent = \`\${count} action\${count !== 1 ? 's' : ''} recorded\`;
                        generateBtn.disabled = count === 0;
                        clearBtn.disabled = count === 0;
                    }
                });
            </script>
        </body>
        </html>`;
    }
}