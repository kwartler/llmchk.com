// AI assisted with Claude
// Site settings. apiBase is the course Worker URL from SPA-foundation.
window.FACT_CONFIG = {
  apiBase: "https://dmb-course-api.ted-labs.workers.dev",
  appId: "insight-fact-check",
  assignmentId: "s6-insight-fact-check",
  appVersion: "1.2.0",
  model: "openai/gpt-6-luna",          // the one model every student uses
  modelLabel: "OpenAI GPT-6 Luna",    // shown on the page
  // Graded scenarios use fixed R output (one JSON each). "own" lets students paste their own (optional).
  scenarios: [
    { id: "retail", label: "Retail orders: linear regression", file: "data/retail_lm.txt", dataFile: "data/retail_data.txt", stepsFile: "data/retail_steps.txt",
      ask: "The VP of Merchandising asks: what drives the size of an order, and where should we focus? Treat p < 0.05 as statistically significant." },
    { id: "hotel", label: "Hotel bookings: logistic regression", file: "data/hotel_glm.txt", dataFile: "data/hotel_data.txt", stepsFile: "data/hotel_steps.txt",
      ask: "The Revenue Manager asks: what predicts whether a booking is cancelled, and what should we change in our booking policy? Treat p < 0.05 as statistically significant." },
    { id: "own", label: "My own R output (optional)", file: "",
      ask: "Write the business question your model answers. Treat p < 0.05 as statistically significant." }
  ]
};
