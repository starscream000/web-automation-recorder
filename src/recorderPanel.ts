import * as vscode from 'vscode';
import { PlaywrightRecorder } from './playwrightRecorder';

export class RecorderPanel {
    private panel: vscode.WebviewPanel | undefined;
    private recorder: PlaywrightRecorder | undefined;

    constructor(private readonly extensionUri: vscode.Uri) { }

    setRecorder(recorder: PlaywrightRecorder) {
        this.recorder = recorder;
    }

    show() {
        if (this.panel) {
            this.panel.reveal();
            return;
        }

        this.panel = vscode.window.createWebviewPanel(
            'playwrightRecorder',
            'Playwright Recorder',
            vscode.ViewColumn.Two,
            {
                enableScripts: true
            }
        );

        this.panel.webview.html = this.getWebviewContent();

        this.panel.onDidDispose(() => {
            this.panel = undefined;
        });
    }

    private getWebviewContent(): string {
        return `<!DOCTYPE html>
        <html>
        <head>
            <style>
                body { padding: 20px; font-family: Arial, sans-serif; }
                .controls { margin-bottom: 20px; }
                button { 
                    padding: 10px 20px; 
                    margin: 5px; 
                    font-size: 14px;
                    cursor: pointer;
                }
                .status { 
                    padding: 10px; 
                    background: #f0f0f0; 
                    border-radius: 5px;
                    margin-top: 10px;
                }
                .recording { color: red; font-weight: bold; }
            </style>
        </head>
        <body>
            <h2>Playwright Recorder</h2>
            <div class="controls">
                <div class="status" id="status">Ready to record</div>
            </div>
            <p>Use the command palette to control recording:</p>
            <ul>
                <li>Playwright: Start Recording</li>
                <li>Playwright: Stop Recording</li>
                <li>Playwright: Generate Script</li>
            </ul>
        </body>
        </html>`;
    }
}