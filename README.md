<!-- AI assisted with Claude -->
# Insight Fact Check

Homework site for CSCI E-96, Session 6 (regression and logistic regression). An AI model writes an executive summary of R regression output. Students mark every claim as supported, wrong (with a corrected sentence) or unsupported, each with a reason, and submit one signed JSON per graded scenario.

Learning goals:
1. Fluent AI summaries of model output contain errors: non-significant effects treated as real, correlation read as cause, log odds read as probability, dropped rows ignored.
2. The analyst checks each claim against the numbers and says why.

Scenarios: retail orders (linear regression) and bank loans (logistic regression), both fit on the cleaned Data Doctor files. Each shows an R data summary, the preprocessing steps and the model output, plus an optional "my own output" box. Settings are in `public/config.js`. The API, access codes and budgets come from [SPA-foundation](https://github.com/kwartler/SPA-foundation).

Deploy: `npx wrangler deploy`
