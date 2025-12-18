interface RecordedAction {
    type: 'goto' | 'click' | 'fill' | 'select' | 'check' | 'uncheck' | 'press' | 'hover';
    selector?: string;
    value?: string;
    url?: string;
    timestamp: number;
}

export class ScriptGenerator {
    generate(actions: RecordedAction[]): string {
        const lines: string[] = [
            "import { test, expect } from '@playwright/test';",
            "",
            "test('recorded test', async ({ page }) => {",
        ];

        // Group sequential fill actions on same selector
        const optimizedActions = this.optimizeActions(actions);

        for (const action of optimizedActions) {
            const line = this.generateActionCode(action);
            if (line) {
                lines.push(`  ${line}`);
            }
        }

        lines.push("});");
        return lines.join('\n');
    }

    private optimizeActions(actions: RecordedAction[]): RecordedAction[] {
        const optimized: RecordedAction[] = [];

        for (let i = 0; i < actions.length; i++) {
            const action = actions[i];

            // For fill actions, only keep the last one for each selector
            if (action.type === 'fill') {
                const nextFillIndex = actions.findIndex(
                    (a, idx) => idx > i && a.type === 'fill' && a.selector === action.selector
                );

                if (nextFillIndex === -1) {
                    optimized.push(action);
                }
            } else {
                optimized.push(action);
            }
        }

        return optimized;
    }

    private generateActionCode(action: RecordedAction): string {
        switch (action.type) {
            case 'goto':
                return `await page.goto('${action.url}');`;

            case 'click':
                return `await page.locator('${this.escapeSelector(action.selector!)}').click();`;

            case 'fill':
                return `await page.locator('${this.escapeSelector(action.selector!)}').fill('${this.escapeValue(action.value!)}');`;

            case 'select':
                return `await page.locator('${this.escapeSelector(action.selector!)}').selectOption('${this.escapeValue(action.value!)}');`;

            case 'check':
                return `await page.locator('${this.escapeSelector(action.selector!)}').check();`;

            case 'uncheck':
                return `await page.locator('${this.escapeSelector(action.selector!)}').uncheck();`;

            case 'hover':
                return `await page.locator('${this.escapeSelector(action.selector!)}').hover();`;

            default:
                return '';
        }
    }

    private escapeSelector(selector: string): string {
        return selector.replace(/'/g, "\\'");
    }

    private escapeValue(value: string): string {
        return value.replace(/'/g, "\\'").replace(/\n/g, '\\n');
    }
}