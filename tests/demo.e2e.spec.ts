import { test, expect } from "@playwright/test";
import { healingClick } from "../src/index.js";

test("heals checkout after the demo's structural UI change", async ({ page }) => {
  await page.goto("/?variant=original");
  const checkout = page.getByRole("button", { name: "Checkout", exact: true });

  await healingClick({ key: "demo-structural-checkout", locator: checkout });
  await expect(page.locator("#status")).toHaveText("Checkout opened.");

  await page.goto("/?variant=structural");
  await healingClick({ key: "demo-structural-checkout", locator: checkout });
  await expect(page.locator("#status")).toHaveText("Checkout opened.");
});

test("safely rejects the demo's ambiguous checkout change", async ({ page }) => {
  await page.goto("/?variant=original");
  const checkout = page.getByRole("button", { name: "Checkout", exact: true });
  await healingClick({ key: "demo-ambiguous-checkout", locator: checkout });

  await page.goto("/?variant=ambiguous");
  await expect(
    healingClick({ key: "demo-ambiguous-checkout", locator: checkout }),
  ).rejects.toThrow("no unique candidate met similarity threshold");
  await expect(page.locator("#status")).toHaveText("Cart ready for checkout.");
  await expect(page.locator(".checkout-option")).toHaveCount(2);
});

test("demo cart actions work in the original UI", async ({ page }) => {
  await page.goto("/?variant=original");

  await page.getByRole("button", { name: "Continue Shopping", exact: true }).click();
  await expect(page.locator("#status")).toHaveText("Continuing shopping.");

  await page.getByRole("button", { name: "Save Cart", exact: true }).click();
  await expect(page.locator("#status")).toHaveText("Cart saved.");
});
