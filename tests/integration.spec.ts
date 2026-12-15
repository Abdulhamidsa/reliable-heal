import { test, expect } from "@playwright/test";
import { healingClick, type ElementFingerprint } from "../src/index.js";

test("package clicks the intended button", async ({ page }) => {
  await page.setContent(`
    <button id="checkout">Checkout</button>
    <p id="status">Cart ready</p>

    <script>
      document.querySelector("#checkout").addEventListener("click", () => {
        document.querySelector("#status").textContent = "Checkout opened";
      });
    </script>
  `);

  await healingClick({
    key: "checkout-button",
    locator: page.getByRole("button", {
      name: "Checkout",
      exact: true,
    }),
  });

  await expect(page.locator("#status")).toHaveText("Checkout opened");
});

test("recovers a renamed checkout button from its stored fingerprint", async ({ page }) => {
  await page.setContent(`
    <button id="checkout">Checkout</button>
    <p id="status">Cart ready</p>
    <script>
      document.querySelector("#checkout").addEventListener("click", () => {
        document.querySelector("#status").textContent = "Checkout opened";
      });
    </script>
  `);

  const checkout = page.getByRole("button", { name: "Checkout", exact: true });
  await healingClick({ key: "renamed-checkout", locator: checkout });
  await page.locator("#checkout").evaluate((button) => {
    button.textContent = "Complete purchase";
  });

  await healingClick({ key: "renamed-checkout", locator: checkout });
  await expect(page.locator("#status")).toHaveText("Checkout opened");
});

test("does not choose between ambiguous candidates", async ({ page }) => {
  await page.setContent(`
    <button id="first">Checkout</button>
    <button id="second">Checkout</button>
    <p id="status">Cart ready</p>
  `);

  const fingerprint: ElementFingerprint = {
    tagName: "button",
    role: "button",
    accessibleName: "Checkout",
    text: "Checkout",
  };

  await expect(
    healingClick({
      key: "ambiguous-checkout",
      locator: page.locator("#checkout"),
      fingerprint,
    }),
  ).rejects.toThrow("no unique candidate met similarity threshold");
  await expect(page.locator("#status")).toHaveText("Cart ready");
});

test("does not heal when the correct target is missing", async ({ page }) => {
  await page.setContent(`
    <button id="cancel">Cancel</button>
    <p id="status">Cart ready</p>
  `);

  await expect(
    healingClick({
      key: "missing-checkout",
      locator: page.getByRole("button", { name: "Checkout", exact: true }),
      fingerprint: {
        tagName: "button",
        role: "button",
        accessibleName: "Checkout",
        text: "Checkout",
        id: "checkout",
      },
    }),
  ).rejects.toThrow("no unique candidate met similarity threshold");
  await expect(page.locator("#status")).toHaveText("Cart ready");
});

test("preserves Playwright errors for a present but disabled target", async ({ page }) => {
  page.setDefaultTimeout(500);
  await page.setContent(`
    <button id="checkout" disabled>Checkout</button>
    <button id="fallback">Complete purchase</button>
  `);

  await expect(
    healingClick({
      key: "disabled-checkout",
      locator: page.getByRole("button", { name: "Checkout", exact: true }),
    }),
  ).rejects.toThrow("Timeout");
});
