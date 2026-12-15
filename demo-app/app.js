const params = new URLSearchParams(window.location.search);
const requestedScenario = params.get("scenario") || params.get("variant") || "original";
const scenarios = globalThis.RELIABLE_HEAL_SCENARIOS;
const selected = scenarios[requestedScenario] || scenarios.original;
const status = document.querySelector("#status");
const checkoutSlot = document.querySelector("#checkout-slot");
const variantLabel = document.querySelector("#variant-label");

document.body.dataset.scenario = selected.id;
variantLabel.textContent = selected.label;

function appendCheckoutControl(item) {
  const control = document.createElement(item.elementTag || "button");
  control.id = item.id;
  control.className = selected.checkout.length > 1 ? "checkout-option" : "";
  control.textContent = item.text;
  if (item.elementTag !== "a") {
    control.type = "button";
  } else {
    control.href = "#";
  }
  if (item.role) {
    control.setAttribute("role", item.role);
  }
  if (item.ariaLabel) {
    control.setAttribute("aria-label", item.ariaLabel);
  }
  if (item.testId) {
    control.setAttribute("data-testid", item.testId);
  }

  // Ground truth is intentionally not a similarity feature. It only records
  // which controlled action actually fired for the evaluation harness.
  control.setAttribute("data-ground-truth-id", item.groundTruthId);
  control.setAttribute("data-observable-effect", item.effect);
  control.addEventListener("click", (event) => {
    if (item.elementTag === "a") {
      event.preventDefault();
    }
    document.body.dataset.selectedTarget = item.groundTruthId;
    document.body.dataset.selectedEffect = item.effect;
    status.textContent = item.effect;
  });

  if (item.wrapper) {
    const wrapper = document.createElement("div");
    wrapper.className = "checkout-wrapper";
    wrapper.append(control);
    checkoutSlot.append(wrapper);
  } else {
    checkoutSlot.append(control);
  }
}

for (const item of selected.checkout) {
  appendCheckoutControl(item);
}

document.querySelector("#continue-shopping").addEventListener("click", () => {
  document.body.dataset.selectedTarget = "continue-shopping";
  document.body.dataset.selectedEffect = "Continuing shopping.";
  status.textContent = "Continuing shopping.";
});

document.querySelector("#save-cart").addEventListener("click", () => {
  document.body.dataset.selectedTarget = "save-cart";
  document.body.dataset.selectedEffect = "Cart saved.";
  status.textContent = "Cart saved.";
});
