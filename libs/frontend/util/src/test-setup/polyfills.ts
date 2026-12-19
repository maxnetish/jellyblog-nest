/* eslint-disable @typescript-eslint/no-empty-function -- заглушки браузерных API для jsdom */
import { ReadableStream, TransformStream, WritableStream } from 'node:stream/web';

// jsdom не отдаёт web streams, которые нужны s3-lite-client.
const streams = { ReadableStream, TransformStream, WritableStream };

for (const [name, value] of Object.entries(streams)) {
  if (typeof globalThis[name as keyof typeof streams] === 'undefined') {
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  }
}

// jsdom не реализует Blob.text(), которым читается файл при импорте постов.
if (typeof Blob !== 'undefined' && typeof Blob.prototype.text !== 'function') {
  Object.defineProperty(Blob.prototype, 'text', {
    configurable: true,
    writable: true,
    value(this: Blob) {
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(this);
      });
    },
  });
}

// Полифилы браузерных API, которых нет в jsdom/happy-dom, но которые нужны Taiga UI.
if (typeof window !== 'undefined') {
  if (!window.matchMedia) {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      configurable: true,
      value: (query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
        dispatchEvent: () => false,
      }),
    });
  }

  if (!window.IntersectionObserver) {
    class IntersectionObserverMock {
      observe(): void {}
      disconnect(): void {}
      unobserve(): void {}
    }
    Object.defineProperty(window, 'IntersectionObserver', {
      writable: true,
      configurable: true,
      value: IntersectionObserverMock,
    });
  }

  if (!window.ResizeObserver) {
    class ResizeObserverMock {
      observe(): void {}
      disconnect(): void {}
      unobserve(): void {}
    }
    Object.defineProperty(window, 'ResizeObserver', {
      writable: true,
      configurable: true,
      value: ResizeObserverMock,
    });
  }
}
