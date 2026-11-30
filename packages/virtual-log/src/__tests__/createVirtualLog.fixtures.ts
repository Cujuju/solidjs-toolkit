import { afterEach, beforeEach, vi } from 'vitest';
import { cleanup } from '@solidjs/testing-library';
import { installFakes } from './harness.js';

export function setupVirtualLogTest() {
  beforeEach(installFakes);
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
}
