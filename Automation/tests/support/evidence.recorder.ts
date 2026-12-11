import { Page, TestInfo } from '@playwright/test';

export class EvidenceRecorder {
    private contador = 0;

    async capturarPaso(page: Page, testInfo: TestInfo, nombrePaso: string) {
        this.contador += 1;
        const numero = String(this.contador).padStart(2, '0');
        const titulo = `Evidencia ${numero} - ${nombrePaso}`;

        try {
            const captura = await page.screenshot({ fullPage: true, timeout: 15_000 })
                .catch(() => page.screenshot({ timeout: 15_000 }));
            await testInfo.attach(titulo, {
                body: captura,
                contentType: 'image/png',
            });
        } catch (error) {
            await testInfo.attach(`${titulo} (sin captura)`, {
                body: `No se pudo capturar la evidencia: ${(error as Error).message}`,
                contentType: 'text/plain',
            });
        }
    }
}
