import * as vscode from 'vscode';
import { PlaywrightRecorder } from './playwrightRecorder';
import { SidebarProvider } from './sidebarProvider';

let recorder: PlaywrightRecorder | undefined;
let sidebarProvider: SidebarProvider;

export function activate(context: vscode.ExtensionContext) {
    console.log('Playwright Recorder extension activated');

    // Register sidebar provider
    sidebarProvider = new SidebarProvider(context.extensionUri);

    context.subscriptions.push(
        vscode.window.registerWebviewViewProvider(
            'playwrightRecorderView',
            sidebarProvider
        )
    );

    // Start Recording Command
    let startRecordingCmd = vscode.commands.registerCommand(
        'playwright-recorder.startRecording',
        async () => {
            try {
                if (recorder && recorder.isRecording()) {
                    vscode.window.showWarningMessage('Recording already in progress');
                    return;
                }

                recorder = new PlaywrightRecorder();
                sidebarProvider.setRecorder(recorder);

                vscode.window.showInformationMessage('Starting Playwright recording...');
                await recorder.startRecording();

                sidebarProvider.updateStatus(true, 0);
                vscode.window.showInformationMessage('Recording started! Browser launched.');

                // Poll for action updates
                const interval = setInterval(() => {
                    if (recorder && recorder.isRecording()) {
                        sidebarProvider.updateStatus(true, recorder.getActions().length);
                    } else {
                        clearInterval(interval);
                    }
                }, 1000);

            } catch (error) {
                vscode.window.showErrorMessage(`Failed to start recording: ${error}`);
            }
        }
    );

    // Stop Recording Command
    let stopRecordingCmd = vscode.commands.registerCommand(
        'playwright-recorder.stopRecording',
        async () => {
            if (!recorder || !recorder.isRecording()) {
                vscode.window.showWarningMessage('No recording in progress');
                return;
            }

            try {
                const actionCount = recorder.getActions().length;
                await recorder.stopRecording();
                sidebarProvider.updateStatus(false, actionCount);
                vscode.window.showInformationMessage(`Recording stopped. ${actionCount} actions captured.`);
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to stop recording: ${error}`);
            }
        }
    );

    // Generate Script Command
    let generateScriptCmd = vscode.commands.registerCommand(
        'playwright-recorder.generateScript',
        async () => {
            if (!recorder) {
                vscode.window.showWarningMessage('No recording available');
                return;
            }

            try {
                const script = recorder.generateScript();
                const doc = await vscode.workspace.openTextDocument({
                    content: script,
                    language: 'typescript'
                });

                await vscode.window.showTextDocument(doc);
                vscode.window.showInformationMessage('Playwright script generated!');
            } catch (error) {
                vscode.window.showErrorMessage(`Failed to generate script: ${error}`);
            }
        }
    );

    // Clear Actions Command
    let clearActionsCmd = vscode.commands.registerCommand(
        'playwright-recorder.clearActions',
        async () => {
            if (recorder) {
                recorder.clearActions();
                sidebarProvider.updateStatus(false, 0);
                vscode.window.showInformationMessage('Recording cleared');
            }
        }
    );

    context.subscriptions.push(
        startRecordingCmd,
        stopRecordingCmd,
        generateScriptCmd,
        clearActionsCmd
    );
}

export function deactivate() {
    if (recorder) {
        recorder.cleanup();
    }
}