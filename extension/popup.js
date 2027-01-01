const launchButton = document.getElementById("launch");
const message = document.getElementById("message");

launchButton.addEventListener("click", async () => {
  launchButton.disabled = true;
  message.textContent = "Opening NOVA Float…";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.id || !/^https?:/.test(tab.url || "")) {
      throw new Error("Open a regular website first. Browser-internal pages are restricted.");
    }
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    message.textContent = "NOVA Float is ready on this page.";
    window.close();
  } catch (error) {
    message.textContent = error?.message || "Could not open NOVA Float on this page.";
    launchButton.disabled = false;
  }
});
