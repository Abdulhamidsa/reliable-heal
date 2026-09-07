import { test, expect } from "@playwright/test";
import { healingClick } from "../src/index.js";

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
