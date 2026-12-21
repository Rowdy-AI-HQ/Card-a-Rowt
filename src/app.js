// Card-a-Rowt — the Rowdy app.
// Owner: Jayden Imel <palmyflask@outlook.com>
(function () {
  "use strict";

  var API_HEALTH_URL = "https://apiv2.areturns13.workers.dev/health";

  function setStatus(text) {
    var el = document.getElementById("status");
    if (el) el.textContent = text;
  }

  async function checkHealth() {
    setStatus("Checking APIv2…");
    try {
      var response = await fetch(API_HEALTH_URL, { headers: { accept: "application/json" } });
      var data = await response.json().catch(function () { return {}; });
      setStatus(response.ok ? "APIv2 is healthy: " + JSON.stringify(data) : "APIv2 returned HTTP " + response.status);
    } catch (error) {
      setStatus("Could not reach APIv2: " + error.message);
    }
  }

  var button = document.getElementById("check");
  if (button) button.addEventListener("click", checkHealth);
})();
