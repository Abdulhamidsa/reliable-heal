import type { Locator } from "@playwright/test";

export interface ClickOptions {
  key: string;
  locator: Locator;
}

export async function healingClick({ key, locator }: ClickOptions): Promise<void> {
  console.info(`[reliable-heal] Running action: ${key}`);

  await locator.click();
}
