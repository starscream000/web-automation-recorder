import { chromium, Browser, BrowserContext, Page } from 'playwright';
import { ScriptGenerator } from './scriptGenerator';

interface RecordedAction {
    type: 'goto' | 'click' | 'fill' | 'select' | 'check' | 'uncheck' | 'press' | 'hover';
    selector?: string;
    value?: string;
    url?: string;
    timestamp: number;
}

export class PlaywrightRecorder {
    private browser: Browser | undefined;
    private context: BrowserContext | undefined;
    private page: Page | undefined;
    private actions: RecordedAction[] = [];
    private recording: boolean = false;
    private scriptGenerator: ScriptGenerator;

    constructor() {
        this.scriptGenerator = new ScriptGenerator();
    }

    clearActions(): void {
        this.actions = [];
    }

    async startRecording(): Promise<void> {
        if (this.recording) {
            throw new Error('Already recording');
        }

        // Launch browser with specific args for better recording
        this.browser = await chromium.launch({
            headless: false,
            args: ['--start-maximized']
        });

        this.context = await this.browser.newContext({
            viewport: null,
            recordVideo: undefined // Can enable for video recording
        });

        this.page = await this.context.newPage();
        this.recording = true;

        // Set up event listeners for recording
        await this.setupRecording();

        // Navigate to blank page initially
        await this.page.goto('about:blank');
    }

    private async setupRecording(): Promise<void> {
        if (!this.page) return;

        // Record navigation
        this.page.on('framenavigated', async (frame) => {
            if (frame === this.page?.mainFrame()) {
                this.actions.push({
                    type: 'goto',
                    url: frame.url(),
                    timestamp: Date.now()
                });
            }
        });

        // Inject recording script into page
        await this.page.exposeFunction('recordAction', (action: RecordedAction) => {
            this.actions.push({
                ...action,
                timestamp: Date.now()
            });
        });

        // Inject client-side recording script
        await this.page.addInitScript(() => {
            // @ts-ignore - recordAction is exposed
            const recordAction = window.recordAction;

            // Helper to generate selector
            function getSelector(element: Element): string {
                if (element.id) {
                    return `#${element.id}`;
                }

                if (element.className && typeof element.className === 'string') {
                    const classes = element.className.split(' ').filter(c => c);
                    if (classes.length > 0) {
                        return `${element.tagName.toLowerCase()}.${classes.join('.')}`;
                    }
                }

                // Use text content for better selector
                const text = element.textContent?.trim();
                if (text && text.length < 30) {
                    return `text=${text}`;
                }

                // Fallback to nth-child selector
                let path = element.tagName.toLowerCase();
                let parent = element.parentElement;

                while (parent) {
                    const index = Array.from(parent.children).indexOf(element) + 1;
                    path = `${parent.tagName.toLowerCase()} > :nth-child(${index})`;

                    if (parent.id) {
                        path = `#${parent.id} > ${path}`;
                        break;
                    }
                    parent = parent.parentElement;
                }

                return path;
            }

            // Record clicks
            document.addEventListener('click', (e) => {
                const target = e.target as Element;
                if (target) {
                    recordAction({
                        type: 'click',
                        selector: getSelector(target)
                    });
                }
            }, true);

            // Record input changes
            document.addEventListener('input', (e) => {
                const target = e.target as HTMLInputElement;
                if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) {
                    recordAction({
                        type: 'fill',
                        selector: getSelector(target),
                        value: target.value
                    });
                }
            }, true);

            // Record select changes
            document.addEventListener('change', (e) => {
                const target = e.target as HTMLSelectElement;
                if (target && target.tagName === 'SELECT') {
                    recordAction({
                        type: 'select',
                        selector: getSelector(target),
                        value: target.value
                    });
                }
            }, true);

            // Record checkbox/radio
            document.addEventListener('change', (e) => {
                const target = e.target as HTMLInputElement;
                if (target && target.type === 'checkbox') {
                    recordAction({
                        type: target.checked ? 'check' : 'uncheck',
                        selector: getSelector(target)
                    });
                }
            }, true);
        });
    }

    async stopRecording(): Promise<void> {
        if (!this.recording) {
            throw new Error('Not recording');
        }

        this.recording = false;

        if (this.page) {
            await this.page.close();
        }
        if (this.context) {
            await this.context.close();
        }
        if (this.browser) {
            await this.browser.close();
        }

        this.page = undefined;
        this.context = undefined;
        this.browser = undefined;
    }

    generateScript(): string {
        return this.scriptGenerator.generate(this.actions);
    }

    getActions(): RecordedAction[] {
        return this.actions;
    }

    isRecording(): boolean {
        return this.recording;
    }

    async cleanup(): Promise<void> {
        if (this.recording) {
            await this.stopRecording();
        }
    }
}