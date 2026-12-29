declare global {
  interface Window {
    EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
  }
}

/** Whether the browser supports the EyeDropper API (Chromium 95+) */
export const supportsEyeDropper = typeof window !== 'undefined' && !!window.EyeDropper;

export async function pickScreenColor() {
  if (typeof window !== 'undefined' && window.EyeDropper) return (await new window.EyeDropper().open()).sRGBHex;
}
